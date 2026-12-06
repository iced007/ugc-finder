/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { afterEach, describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { addEntry, type LedgerType } from "./lib/ledger";
import { type OrderActor, type OrderStatus, transition } from "./orderMachine";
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
      await addEntry(ctx, orderId, "hold", 999);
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

  const record = (orderId: Id<"orders">, type: LedgerType, amount: number) =>
    t.run((ctx) => addEntry(ctx, orderId, type, amount));
  const move = (orderId: Id<"orders">, to: OrderStatus, actor: OrderActor) =>
    t.run((ctx) => transition(ctx, orderId, to, actor));

  return {
    t,
    addUser,
    addOrder,
    record,
    move,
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
      for (const list of [
        api.admin.listOrders,
        api.admin.listUsers,
        api.admin.listLedger,
        api.admin.listEvents,
      ]) {
        expect(await caller.query(list, { paginationOpts })).toEqual(empty);
      }
      expect(await caller.query(api.admin.ledgerSummary, {})).toBeNull();
    }
  });
});

describe("ledger", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("totals a posted order and a declined one", async () => {
    const { admin, addOrder, record } = await setup();
    const posted = await addOrder("live_period");
    await record(posted, "release", 399);
    await record(posted, "fee", 100);
    await record(await addOrder("declined"), "refund", 999);

    expect(await admin.query(api.admin.ledgerSummary, {})).toEqual({
      paidIn: 1998,
      released: 399,
      fees: 100,
      refunded: 999,
      heldNow: 500,
      orders: 2,
    });
  });

  test("counts old entries only in ranges that reach them", async () => {
    // Faked before setup: a clock faked after the first write is not seen.
    const now = Date.now();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now - 10 * 24 * 60 * 60 * 1000);
    const { admin, addOrder } = await setup();
    await addOrder("in_progress");
    vi.setSystemTime(now);
    await addOrder("in_progress");
    const summary = (days?: number) =>
      admin.query(api.admin.ledgerSummary, { days });

    const both = { paidIn: 1998, orders: 2, heldNow: 1998 };
    expect(await summary()).toMatchObject(both);
    expect(await summary(30)).toMatchObject(both);
    expect(await summary(7)).toMatchObject({
      paidIn: 999,
      orders: 1,
      heldNow: 1998,
    });
    await expect(summary(5)).rejects.toThrow("Unknown range.");
  });

  test("lists one type of entry, newest first", async () => {
    const { admin, addOrder, record } = await setup();
    const older = await addOrder("live_period");
    await record(older, "fee", 100);
    const newer = await addOrder("completed");
    await record(newer, "fee", 200);

    const { page } = await admin.query(api.admin.listLedger, {
      type: "fee",
      paginationOpts,
    });
    const all = await admin.query(api.admin.listLedger, { paginationOpts });

    expect(page).toEqual(
      [
        { orderId: newer, amount: 200, status: "completed" },
        { orderId: older, amount: 100, status: "live_period" },
      ].map((row) => ({
        ...row,
        _id: expect.any(String),
        type: "fee",
        createdAt: expect.any(Number),
        title: "Face wash review",
      })),
    );
    expect(all.page).toHaveLength(4);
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

describe("listEvents", () => {
  // Two orders moved by the creator, the brand and the system.
  async function moved() {
    const context = await setup();
    const { addOrder, move } = context;
    const first = await addOrder("in_progress");
    const second = await addOrder("delivered");
    await move(first, "draft_submitted", "creator");
    await move(second, "approved", "brand");
    await move(second, "paid_out", "system");
    await move(first, "draft_approved", "brand");
    const list = async (
      args: Omit<
        FunctionArgs<typeof api.admin.listEvents>,
        "paginationOpts"
      > = {},
    ) =>
      (
        await context.admin.query(api.admin.listEvents, {
          ...args,
          paginationOpts,
        })
      ).page;

    return { ...context, first, second, list };
  }

  test("lists every change newest first", async () => {
    const { first, second, list } = await moved();

    const page = await list();

    expect(page).toMatchObject([
      { orderId: first, to: "draft_approved", actor: "brand" },
      { orderId: second, to: "paid_out", actor: "system" },
      { orderId: second, to: "approved", actor: "brand" },
      { orderId: first, to: "draft_submitted", actor: "creator" },
    ]);
    expect(page[3]).toEqual({
      _id: expect.any(String),
      createdAt: expect.any(Number),
      orderId: first,
      from: "in_progress",
      to: "draft_submitted",
      actor: "creator",
      title: "Face wash review",
      // No brand profile, so the username stands in.
      businessName: "shop",
      displayName: "Rima",
    });
  });

  test("filters by actor, by order and by both", async () => {
    const { first, list } = await moved();

    expect(await list({ actor: "system" })).toMatchObject([
      { actor: "system" },
    ]);
    expect(await list({ orderId: first })).toMatchObject([
      { orderId: first, actor: "brand" },
      { orderId: first, actor: "creator" },
    ]);
    expect(await list({ orderId: first, actor: "brand" })).toMatchObject([
      { orderId: first, actor: "brand" },
    ]);
  });

  test("is an empty page for a malformed order ID", async () => {
    const { admin } = await moved();

    expect(
      await admin.query(api.admin.listEvents, {
        orderId: "not-an-id",
        paginationOpts,
      }),
    ).toEqual({ page: [], isDone: true, continueCursor: "" });
  });
});

describe("listOrderNotes", () => {
  test("lists both sides' notes for one order, newest first", async () => {
    const { addOrder, admin, brand, creator } = await setup();
    const orderId = await addOrder("in_progress");
    const otherId = await addOrder("in_progress");
    await brand.mutation(api.messages.send, { orderId, body: "Any update?" });
    await creator.mutation(api.messages.send, { orderId, body: "Tomorrow." });
    await brand.mutation(api.messages.send, { orderId: otherId, body: "Hi" });

    const notes = await admin.query(api.admin.listOrderNotes, { orderId });

    expect(notes).toEqual([
      {
        _id: expect.any(String),
        createdAt: expect.any(Number),
        body: "Tomorrow.",
        side: "creator",
        senderName: "Rima",
      },
      {
        _id: expect.any(String),
        createdAt: expect.any(Number),
        body: "Any update?",
        side: "brand",
        // No brand profile, so the username stands in.
        senderName: "shop",
      },
    ]);
  });

  test("is null to anyone but an admin", async () => {
    const { t, addOrder, brand, creator } = await setup();
    const orderId = await addOrder("in_progress");

    for (const caller of [t, brand, creator]) {
      expect(
        await caller.query(api.admin.listOrderNotes, { orderId }),
      ).toBeNull();
    }
  });

  test("is empty for a malformed order ID", async () => {
    const { admin } = await setup();

    expect(
      await admin.query(api.admin.listOrderNotes, { orderId: "not-an-id" }),
    ).toEqual([]);
  });
});

describe("searching by brand or creator", () => {
  async function named() {
    const context = await setup();
    const { t, brandId } = context;
    await t.run((ctx) =>
      ctx.db.insert("brandProfiles", {
        userId: brandId,
        businessName: "Rongdhonu Beauty",
        facebookPageUrl: "https://facebook.com/rongdhonu",
        category: "beauty",
      }),
    );
    return context;
  }

  test("finds creators and brands by name", async () => {
    const { admin, brandId, creatorId } = await named();
    const search = (name: string) =>
      admin.query(api.admin.searchPeople, { name });

    expect(await search(" rima ")).toEqual([
      { side: "creator", userId: creatorId, name: "Rima" },
    ]);
    expect(await search("rongdhonu")).toEqual([
      { side: "brand", userId: brandId, name: "Rongdhonu Beauty" },
    ]);
    expect(await search("nobody")).toEqual([]);
    expect(await search("  ")).toEqual([]);
  });

  test("is null to anyone but an admin", async () => {
    const { t, brand, creator } = await named();

    for (const caller of [t, brand, creator]) {
      expect(
        await caller.query(api.admin.searchPeople, { name: "rima" }),
      ).toBeNull();
    }
  });

  test("lists only that person's orders", async () => {
    const { t, addOrder, addUser, admin, brandId, creatorId } = await named();
    const orderId = await addOrder("in_progress");
    const otherCreatorId = await addUser({ role: "creator" });
    const otherId = await addOrder("delivered");
    await t.run((ctx) =>
      ctx.db.patch("orders", otherId, { creatorId: otherCreatorId }),
    );
    const idsOf = async (side: "brand" | "creator", userId: Id<"users">) =>
      (
        await admin.query(api.admin.listOrders, {
          party: { side, userId },
          paginationOpts,
        })
      ).page.map((order) => order._id);

    expect(await idsOf("creator", creatorId)).toEqual([orderId]);
    expect(await idsOf("brand", brandId)).toEqual([otherId, orderId]);
  });
});
