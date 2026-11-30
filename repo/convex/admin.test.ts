/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const paginationOpts = { numItems: 20, cursor: null };

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (fields: Partial<Doc<"users">>) =>
    t.run((ctx) => ctx.db.insert("users", fields));
  const adminId = await addUser({ role: "admin" });
  const brandId = await addUser({ role: "brand", username: "shop" });
  const creatorId = await addUser({ role: "creator", username: "rima" });
  const briefId = await t.run(async (ctx) => {
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 999,
      socialAccounts: [],
      approvedByAdmin: false,
    });
    await ctx.db.insert("sampleVideos", {
      creatorId,
      key: "secret-key",
      contentType: "video/mp4",
      sizeBytes: 1,
      durationSeconds: 1,
      status: "ready",
      createdAt: Date.now(),
    });
    return await ctx.db.insert("briefs", {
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
  });
  // A paid order with its escrow hold and an uploaded video.
  const addOrder = (status: Doc<"orders">["status"]) =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 999,
        platformFee: 200,
        status,
        revisionsUsed: 0,
      });
      await ctx.db.insert("ledgerEntries", {
        orderId,
        type: "hold",
        amount: 999,
        createdAt: Date.now(),
      });
      await ctx.db.insert("deliveries", {
        orderId,
        originalKey: "secret-key",
        previewKey: "secret-key",
        version: 1,
        contentType: "video/mp4",
        sizeBytes: 1,
        durationSeconds: 1,
        status: "ready",
        createdAt: Date.now(),
      });
      return orderId;
    });

  return {
    t,
    addUser,
    addOrder,
    brandId,
    creatorId,
    admin: t.withIdentity({ subject: adminId }),
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("admin lists", () => {
  test("are an empty finished page to anyone but an admin", async () => {
    const { t, addOrder, brand, creator } = await setup();
    await addOrder("disputed");
    const empty = { page: [], isDone: true, continueCursor: "" };

    for (const caller of [brand, creator, t]) {
      for (const list of [api.admin.listOrders, api.admin.listUsers]) {
        expect(await caller.query(list, { paginationOpts })).toEqual(empty);
      }
    }
  });
});

describe("listOrders", () => {
  test("filters by status and shows the money still held", async () => {
    const { admin, addOrder } = await setup();
    await addOrder("draft_submitted");
    const disputed = await addOrder("disputed");

    const { page } = await admin.query(api.admin.listOrders, {
      status: "disputed",
      paginationOpts,
    });

    expect(page).toEqual([
      {
        _id: disputed,
        status: "disputed",
        orderType: "post_on_page",
        price: 999,
        held: 999,
        createdAt: expect.any(Number),
        title: "Face wash review",
        // No brand profile, so the username stands in.
        businessName: "shop",
        displayName: "Rima",
      },
    ]);
    expect(JSON.stringify(page)).not.toContain("secret-key");
  });

  test("lists every order newest first, a page at a time", async () => {
    const { t, admin, addOrder, brandId } = await setup();
    const older = await addOrder("draft_submitted");
    const newer = await addOrder("disputed");
    await t.run((ctx) =>
      ctx.db.patch("users", brandId, { username: undefined }),
    );

    const first = await admin.query(api.admin.listOrders, {
      paginationOpts: { numItems: 1, cursor: null },
    });
    const second = await admin.query(api.admin.listOrders, {
      paginationOpts: { numItems: 1, cursor: first.continueCursor },
    });

    expect(first).toMatchObject({
      isDone: false,
      page: [{ _id: newer, businessName: "No profile" }],
    });
    expect(second.page).toMatchObject([{ _id: older }]);
  });
});

describe("listUsers", () => {
  test("lists only creators, with approval from the profile", async () => {
    const { admin, addUser, creatorId } = await setup();
    const bare = await addUser({ role: "creator" });

    const { page } = await admin.query(api.admin.listUsers, {
      role: "creator",
      paginationOpts,
    });

    expect(page).toEqual([
      {
        _id: bare,
        role: "creator",
        createdAt: expect.any(Number),
        profile: null,
      },
      {
        _id: creatorId,
        username: "rima",
        role: "creator",
        createdAt: expect.any(Number),
        profile: { displayName: "Rima", pricePerVideo: 999, approved: false },
      },
    ]);
  });

  test("finds users with no role, and leaks no storage key", async () => {
    const { t, admin, addUser, brandId } = await setup();
    const none = await addUser({ email: "new@example.com" });
    await t.run((ctx) =>
      ctx.db.insert("brandProfiles", {
        userId: brandId,
        businessName: "Glow",
        facebookPageUrl: "https://facebook.com/glow",
        category: "beauty",
      }),
    );

    const unset = await admin.query(api.admin.listUsers, {
      role: "none",
      paginationOpts,
    });
    const all = await admin.query(api.admin.listUsers, { paginationOpts });

    expect(unset.page).toEqual([
      {
        _id: none,
        email: "new@example.com",
        createdAt: expect.any(Number),
        profile: null,
      },
    ]);
    expect(all.page).toMatchObject([
      { _id: none },
      { role: "creator" },
      { _id: brandId, profile: { businessName: "Glow" } },
      { role: "admin", profile: null },
    ]);
    expect(JSON.stringify(all.page)).not.toContain("secret-key");
  });
});
