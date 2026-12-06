/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { transition } from "./orderMachine";
import schema from "./schema";
import { publicTrackRecord } from "./lib/trackRecord";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

type Status = Doc<"orders">["status"];
type Move = [Status, Status];

const DELIVERED: Move[] = [
  ["in_progress", "draft_submitted"],
  ["draft_submitted", "draft_approved"],
];
const MISSED: Move[] = [["in_progress", "expired"]];

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const { briefId, profileId } = await t.run(async (ctx) => {
    const profileId = await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Mim",
      bio: "Beauty videos.",
      categories: ["beauty"],
      pricePerVideo: 999,
      socialAccounts: [],
      approvedByAdmin: true,
    });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * 24 * 60 * 60 * 1000,
      productType: "none",
    });
    return { briefId, profileId };
  });

  /** An order at price 999 (fee 200) with these events and ledger hold. */
  const addOrder = (
    status: Status,
    moves: Move[] = [],
    revisionsUsed = 0,
    held = false,
  ) =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 999,
        platformFee: 200,
        status,
        revisionsUsed,
      });
      for (const [from, to] of moves) {
        await ctx.db.insert("orderEvents", {
          orderId,
          from,
          to,
          actor: "creator",
          createdAt: Date.now(),
        });
      }
      if (held) {
        await ctx.db.insert("ledgerEntries", {
          orderId,
          type: "hold",
          amount: 999,
          createdAt: Date.now(),
        });
      }
      return orderId;
    });

  const record = () =>
    t.run(
      async (ctx) =>
        (await ctx.db.get("creatorProfiles", profileId))?.trackRecord,
    );
  const backfill = () => t.mutation(internal.ratings.backfill, {});
  const move = (orderId: Id<"orders">, to: Status, actor: "system" | "brand") =>
    t.run((ctx) => transition(ctx, orderId, to, actor));

  return {
    t,
    briefId,
    addUser,
    addOrder,
    record,
    backfill,
    move,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("track record", () => {
  test("on-time and revision rates from delivered and missed orders", async () => {
    const { addOrder, record, backfill, move } = await setup();
    await addOrder("completed", DELIVERED, 1);
    await addOrder("completed", DELIVERED);
    await addOrder("paid_out", [["in_progress", "delivered"]]);
    await addOrder("expired", MISSED);
    await backfill();

    const expected = {
      finished: 3,
      delivered: 3,
      missed: 1,
      revised: 1,
      ratingCount: 0,
      ratingSum: 0,
    };
    expect(await record()).toStrictEqual(expected);
    expect(publicTrackRecord(await record())).toStrictEqual({
      finished: 3,
      ratingCount: 0,
      averageRating: null,
      onTimePercent: 75,
      revisionPercent: 33,
    });

    // Expired before acceptance: closes through the machine, changes nothing.
    const unaccepted = await addOrder("paid_in_escrow", [], 0, true);
    await move(unaccepted, "expired", "system");
    expect(await record()).toStrictEqual(expected);
  });

  test("rates stay null below the minimum", async () => {
    const { addOrder, record, backfill } = await setup();
    await addOrder("completed", DELIVERED);
    await addOrder("expired", MISSED);
    await backfill();

    expect(publicTrackRecord(await record())).toMatchObject({
      onTimePercent: null,
      revisionPercent: null,
    });
    expect(publicTrackRecord(undefined)).toStrictEqual({
      finished: 0,
      ratingCount: 0,
      averageRating: null,
      onTimePercent: null,
      revisionPercent: null,
    });
  });

  test("open orders are not counted", async () => {
    const { addOrder, record, backfill } = await setup();
    await addOrder("draft_submitted", [["in_progress", "draft_submitted"]]);
    await backfill();

    expect(await record()).toMatchObject({ delivered: 0, finished: 0 });
  });

  test("a closing move rebuilds the record", async () => {
    const { addOrder, record, move } = await setup();
    const orderId = await addOrder(
      "approved",
      [
        ["in_progress", "delivered"],
        ["delivered", "approved"],
      ],
      0,
      true,
    );
    await move(orderId, "paid_out", "system");

    expect(await record()).toMatchObject({ finished: 1, delivered: 1 });
  });

  test("backfill twice gives the same record", async () => {
    const { addOrder, record, backfill, brand } = await setup();
    const rated = await addOrder("completed", DELIVERED, 1);
    await addOrder("expired", MISSED);
    await brand.mutation(api.ratings.rate, { orderId: rated, stars: 4 });

    await backfill();
    const first = await record();
    await backfill();

    expect(await record()).toStrictEqual(first);
    expect(first).toMatchObject({ ratingCount: 1, ratingSum: 4 });
  });
});

describe("ratings", () => {
  test("a 4 and a 5 average 4.5", async () => {
    const { addOrder, record, brand } = await setup();
    const one = await addOrder("completed", DELIVERED);
    const two = await addOrder("paid_out", [["in_progress", "delivered"]]);
    await brand.mutation(api.ratings.rate, {
      orderId: one,
      stars: 4,
      comment: "  Great work  ",
    });
    await brand.mutation(api.ratings.rate, { orderId: two, stars: 5 });

    expect(publicTrackRecord(await record()).averageRating).toBe(4.5);
    expect(
      await brand.query(api.ratings.getForOrder, { orderId: one }),
    ).toMatchObject({
      canRate: false,
      rating: { stars: 4, comment: "Great work" },
    });
  });

  test("rejects bad ratings and the wrong callers", async () => {
    const { t, addUser, addOrder, brand, creator } = await setup();
    const done = await addOrder("completed", DELIVERED);
    const open = await addOrder("live_period", DELIVERED);
    const other = t.withIdentity({ subject: await addUser("brand") });

    for (const stars of [0, 6, 4.5]) {
      await expect(
        brand.mutation(api.ratings.rate, { orderId: done, stars }),
      ).rejects.toThrow("whole stars");
    }
    await expect(
      brand.mutation(api.ratings.rate, {
        orderId: done,
        stars: 5,
        comment: "x".repeat(1001),
      }),
    ).rejects.toThrow("comment");
    await expect(
      other.mutation(api.ratings.rate, { orderId: done, stars: 5 }),
    ).rejects.toThrow("Order not found.");
    await expect(
      creator.mutation(api.ratings.rate, { orderId: done, stars: 5 }),
    ).rejects.toThrow("permission");
    await expect(
      brand.mutation(api.ratings.rate, { orderId: open, stars: 5 }),
    ).rejects.toThrow("finished");

    await brand.mutation(api.ratings.rate, { orderId: done, stars: 5 });
    await expect(
      brand.mutation(api.ratings.rate, { orderId: done, stars: 4 }),
    ).rejects.toThrow("already rated");
  });

  test("the brief list flags finished orders still to rate", async () => {
    const { briefId, addOrder, brand } = await setup();
    const done = await addOrder("completed", DELIVERED);
    const open = await addOrder("live_period", DELIVERED);
    const canRate = async () =>
      Object.fromEntries(
        ((await brand.query(api.orders.listForBrief, { briefId })) ?? []).map(
          (row) => [row._id, row.canRate],
        ),
      );

    expect(await canRate()).toStrictEqual({ [done]: true, [open]: false });
    await brand.mutation(api.ratings.rate, { orderId: done, stars: 5 });
    expect(await canRate()).toStrictEqual({ [done]: false, [open]: false });
  });

  test("getForOrder is for the order's brand and creator only", async () => {
    const { t, addUser, addOrder, brand, creator } = await setup();
    const done = await addOrder("completed", DELIVERED);
    const open = await addOrder("live_period", DELIVERED);
    const other = t.withIdentity({ subject: await addUser("brand") });

    expect(
      await brand.query(api.ratings.getForOrder, { orderId: done }),
    ).toStrictEqual({ canRate: true, rating: null });
    expect(
      await brand.query(api.ratings.getForOrder, { orderId: open }),
    ).toStrictEqual({ canRate: false, rating: null });
    expect(
      await creator.query(api.ratings.getForOrder, { orderId: done }),
    ).toStrictEqual({ canRate: false, rating: null });

    for (const [caller, orderId] of [
      [other, done],
      [t, done],
      [brand, "not-an-id"],
    ] as const) {
      expect(
        await caller.query(api.ratings.getForOrder, { orderId }),
      ).toBeNull();
    }
  });
});
