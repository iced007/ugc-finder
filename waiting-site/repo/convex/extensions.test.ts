/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);
const HOUR_MS = 60 * 60 * 1000;

async function setup(
  status: Doc<"orders">["status"],
  fields: Partial<Doc<"orders">> = {},
) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const brandId = await ctx.db.insert("users", { role: "brand" });
    const creatorId = await ctx.db.insert("users", { role: "creator" });
    const otherBrandId = await ctx.db.insert("users", { role: "brand" });
    const otherCreatorId = await ctx.db.insert("users", { role: "creator" });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now(),
      productType: "none",
    });
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      price: 1000,
      platformFee: 200,
      status,
      revisionsUsed: 0,
      ...fields,
    });
    await ctx.db.insert("ledgerEntries", {
      orderId,
      type: "hold",
      amount: 1000,
      createdAt: Date.now() - 2000,
    });
    await ctx.db.insert("orderEvents", {
      orderId,
      from: "paid_in_escrow",
      to: status,
      actor: "creator",
      createdAt: Date.now() - 1000,
    });
    return { brandId, creatorId, otherBrandId, otherCreatorId, orderId };
  });
  const as = (subject: string) => t.withIdentity({ subject });

  return {
    t,
    ...ids,
    brand: as(ids.brandId),
    creator: as(ids.creatorId),
    otherBrand: as(ids.otherBrandId),
    otherCreator: as(ids.otherCreatorId),
    order: () => t.run((ctx) => ctx.db.get("orders", ids.orderId)),
    notifications: () =>
      t.run((ctx) => ctx.db.query("notifications").collect()),
  };
}

describe("extensions", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("a creator request notifies the brand; a second open one is rejected", async () => {
    const { brand, creator, brandId, orderId, notifications } = await setup(
      "in_progress",
      { deliveryDeadline: Date.now() + HOUR_MS },
    );

    await creator.mutation(api.extensions.request, {
      orderId,
      hours: 24,
      note: "  The product came late.  ",
    });

    expect(
      await brand.query(api.extensions.getOpen, { orderId }),
    ).toMatchObject({ hours: 24, note: "The product came late." });
    expect(await notifications()).toMatchObject([
      { userId: brandId, kind: "extension_requested", orderId },
    ]);
    await expect(
      creator.mutation(api.extensions.request, { orderId, hours: 12 }),
    ).rejects.toThrow("already asked for more time");
  });

  test("granting 24 hours on the draft moves the deadline and the old expiry does nothing", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const oldDeadline = Date.now() + HOUR_MS;
    const { t, brand, creator, creatorId, orderId, order, notifications } =
      await setup("in_progress", { deliveryDeadline: oldDeadline });
    await creator.mutation(api.extensions.request, { orderId, hours: 24 });

    await brand.mutation(api.extensions.grant, { orderId, hours: 24 });

    expect((await order())?.deliveryDeadline).toBe(oldDeadline + 24 * HOUR_MS);
    expect((await order())?.extensionRequest).toBeUndefined();
    expect(await brand.query(api.extensions.getOpen, { orderId })).toBeNull();
    expect((await notifications()).at(-1)).toMatchObject({
      userId: creatorId,
      kind: "extension_answered",
      outcome: "approved",
    });

    vi.setSystemTime(oldDeadline + 1);
    await t.mutation(internal.orderTimers.expireDelivery, { orderId });
    expect((await order())?.status).toBe("in_progress");
  });

  test("granting on an overdue revision clears the warning and sets a new due time", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const now = Date.now();
    const { brand, orderId, order } = await setup("revision_requested", {
      stepDueAt: now - HOUR_MS,
      stepOverdue: true,
    });

    await brand.mutation(api.extensions.grant, { orderId, hours: 12 });

    const updated = await order();
    expect(updated?.stepOverdue).toBeUndefined();
    // The due time had passed, so it counts from now.
    expect(updated?.stepDueAt).toBeGreaterThanOrEqual(now + 12 * HOUR_MS);
    expect(updated?.stepDueAt).toBeLessThan(now + 12 * HOUR_MS + 100);
  });

  test("declining clears the request and tells the creator", async () => {
    const { brand, creator, creatorId, orderId, order, notifications } =
      await setup("revision_requested", { stepDueAt: Date.now() + HOUR_MS });
    await creator.mutation(api.extensions.request, { orderId, hours: 48 });

    await brand.mutation(api.extensions.decline, { orderId });

    expect((await order())?.extensionRequest).toBeUndefined();
    expect((await notifications()).at(-1)).toMatchObject({
      userId: creatorId,
      kind: "extension_answered",
      outcome: "declined",
    });
    await expect(
      brand.mutation(api.extensions.decline, { orderId }),
    ).rejects.toThrow("no request to answer");
  });

  test("rejects other hours, the post step, and other people", async () => {
    const draft = await setup("in_progress", {
      deliveryDeadline: Date.now() + HOUR_MS,
    });
    const { orderId } = draft;

    await expect(
      draft.brand.mutation(api.extensions.grant, { orderId, hours: 5 }),
    ).rejects.toThrow("listed amounts");
    await expect(
      draft.creator.mutation(api.extensions.request, { orderId, hours: 5 }),
    ).rejects.toThrow("listed amounts");
    await expect(
      draft.otherBrand.mutation(api.extensions.grant, { orderId, hours: 24 }),
    ).rejects.toThrow("Order not found.");
    await expect(
      draft.otherCreator.mutation(api.extensions.request, {
        orderId,
        hours: 24,
      }),
    ).rejects.toThrow("Order not found.");
    await expect(
      draft.creator.mutation(api.extensions.grant, { orderId, hours: 24 }),
    ).rejects.toThrow();
    expect(
      await draft.otherBrand.query(api.extensions.getOpen, { orderId }),
    ).toBeNull();

    const post = await setup("draft_approved", {
      stepDueAt: Date.now() + HOUR_MS,
    });
    await expect(
      post.brand.mutation(api.extensions.grant, {
        orderId: post.orderId,
        hours: 24,
      }),
    ).rejects.toThrow("only on the draft or changes");
    await expect(
      post.creator.mutation(api.extensions.request, {
        orderId: post.orderId,
        hours: 24,
      }),
    ).rejects.toThrow("only on the draft or changes");
  });
});
