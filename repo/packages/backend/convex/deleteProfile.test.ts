/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { deleteSignIn } from "./lib/accounts";
import schema from "./schema";
import { asUser } from "./test/identity";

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
    creator: await asUser(t, ids.creatorId),
    brand: await asUser(t, ids.brandId),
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
      (await asUser(s.t, adminId)).mutation(api.users.deleteMine, {}),
    ).rejects.toThrow("You do not have permission to do that.");
    await expect(s.t.mutation(api.users.deleteMine, {})).rejects.toThrow(
      "You must be signed in to do that.",
    );
  });
});

describe("deleteSignIn", () => {
  test("deletes the Clerk user of a linked account", async () => {
    const accounts =
      await vi.importActual<typeof import("./lib/accounts")>("./lib/accounts");
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("CLERK_SECRET_KEY", "test-secret");
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { clerkId: "user_123" }),
    );

    await t.run((ctx) => accounts.deleteSignIn(ctx, userId));
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.clerk.com/v1/users/user_123",
      { method: "DELETE", headers: { Authorization: "Bearer test-secret" } },
    );
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
