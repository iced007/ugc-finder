/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { deleteSignIn } from "./lib/accounts";
import schema from "./schema";

// The auth components are not loaded by convex-test, so both are mocked.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));
vi.mock("./lib/accounts", async (original) => ({
  ...(await original<typeof import("./lib/accounts")>()),
  deleteSignIn: vi.fn(),
}));
// Samples are removed from R2 by a scheduled action.
const { deleteObject } = vi.hoisted(() => ({ deleteObject: vi.fn() }));
vi.mock("./lib/r2", () => ({ deleteObject }));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup(status: Doc<"orders">["status"]) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const creatorId = await ctx.db.insert("users", { role: "creator" });
    const brandId = await ctx.db.insert("users", { role: "brand" });
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Creator",
      bio: "Bio",
      categories: [],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
    });
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Brand",
      facebookPageUrl: "https://facebook.com/b",
      category: "food",
    });
    await ctx.db.insert("sampleVideos", {
      creatorId,
      key: "samples/a.mp4",
      contentType: "video/mp4",
      sizeBytes: 1,
      durationSeconds: 1,
      status: "ready",
      createdAt: 0,
    });
    const brief = {
      brandId,
      title: "T",
      product: "P",
      goals: "G",
      tone: "T",
      requirements: "R",
      referenceLinks: [],
      deadline: 1,
      productType: "none" as const,
    };
    const briefId = await ctx.db.insert("briefs", brief);
    const unusedBriefId = await ctx.db.insert("briefs", brief);
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      price: 1000,
      platformFee: 200,
      status,
      revisionsUsed: 0,
    });
    await ctx.db.insert("orderEvents", {
      orderId,
      from: "draft",
      to: status,
      actor: "brand",
      createdAt: 0,
    });
    return { creatorId, brandId, briefId, unusedBriefId, orderId };
  });
  const count = (
    table: "creatorProfiles" | "brandProfiles" | "sampleVideos" | "orderEvents",
  ) => t.run(async (ctx) => (await ctx.db.query(table).collect()).length);
  return {
    t,
    ...ids,
    count,
    creator: t.withIdentity({ subject: ids.creatorId }),
    brand: t.withIdentity({ subject: ids.brandId }),
  };
}

describe("deleteMine", () => {
  test("a creator loses everything but the finished order", async () => {
    vi.useFakeTimers();
    const s = await setup("completed");
    await s.creator.mutation(api.users.deleteMine, {});
    await s.t.finishAllScheduledFunctions(vi.runAllTimers);
    vi.useRealTimers();

    expect(await s.t.run((ctx) => ctx.db.get(s.creatorId))).toBeNull();
    expect(await s.t.run((ctx) => ctx.db.get(s.orderId))).not.toBeNull();
    expect(await s.count("creatorProfiles")).toBe(0);
    expect(await s.count("sampleVideos")).toBe(0);
    expect(await s.count("brandProfiles")).toBe(1);
    expect(deleteObject).toHaveBeenCalledWith("samples/a.mp4");
    expect(deleteSignIn).toHaveBeenLastCalledWith(
      expect.anything(),
      s.creatorId,
    );
    expect(
      await s.brand.query(api.orders.listForBrief, { briefId: s.briefId }),
    ).toMatchObject([{ displayName: "Deleted account" }]);
  });

  test("a brand keeps only the briefs of finished orders", async () => {
    const s = await setup("completed");
    await s.brand.mutation(api.users.deleteMine, {});

    expect(await s.t.run((ctx) => ctx.db.get(s.brandId))).toBeNull();
    expect(await s.t.run((ctx) => ctx.db.get(s.briefId))).not.toBeNull();
    expect(await s.t.run((ctx) => ctx.db.get(s.unusedBriefId))).toBeNull();
    expect(await s.count("brandProfiles")).toBe(0);
    expect(await s.count("sampleVideos")).toBe(1);
    expect(await s.creator.query(api.orders.listForCreator, {})).toMatchObject([
      { businessName: "Deleted account" },
    ]);
  });

  test.each(["creator", "brand"] as const)(
    "a %s's unpaid order is deleted",
    async (role) => {
      const s = await setup("awaiting_payment");
      await s[role].mutation(api.users.deleteMine, {});

      expect(await s.t.run((ctx) => ctx.db.get(s.orderId))).toBeNull();
      expect(await s.count("orderEvents")).toBe(0);
    },
  );

  test.each(["paid_in_escrow", "live_period", "disputed"] as const)(
    "both sides are blocked while an order is %s",
    async (status) => {
      const s = await setup(status);

      for (const side of [s.creator, s.brand]) {
        await expect(side.mutation(api.users.deleteMine, {})).rejects.toThrow(
          "You have a paid order in progress.",
        );
      }
      expect(await s.t.run((ctx) => ctx.db.get(s.creatorId))).not.toBeNull();
      expect(await s.count("sampleVideos")).toBe(1);
    },
  );

  test("admins and signed-out callers are rejected", async () => {
    const s = await setup("completed");
    const adminId = await s.t.run((ctx) =>
      ctx.db.insert("users", { role: "admin" }),
    );

    await expect(
      s.t.withIdentity({ subject: adminId }).mutation(api.users.deleteMine, {}),
    ).rejects.toThrow("You do not have permission to do that.");
    await expect(s.t.mutation(api.users.deleteMine, {})).rejects.toThrow(
      "You must be signed in to do that.",
    );
  });
});
