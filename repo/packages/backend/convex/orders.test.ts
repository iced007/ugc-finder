/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { transition } from "./orderMachine";
import {
  ACCEPT_WINDOW_HOURS,
  DRAFT_DAYS_DEFAULT,
  OFFER_MAX_COUNTERS,
  OFFER_REPLY_HOURS,
  PAY_WINDOW_HOURS,
  PRICE_MIN_TAKA,
} from "./lib/config";

const DAY_MS = 24 * 60 * 60 * 1000;
import schema from "./schema";
import { asUser } from "./test/identity";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const { briefId, profileId } = await t.run(async (ctx) => ({
    briefId: await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * 24 * 60 * 60 * 1000,
      productType: "none",
    }),
    profileId: await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
      contactPhone: "01812345678",
      shippingAddress: "Mirpur, Dhaka",
    }),
  }));

  const brand = await asUser(t, brandId);
  const args = { briefId, profileId, orderType: "post_on_page" as const };
  /**
   * An order agreed before price offers (NP.3): moved to awaiting_payment
   * without agreedAt, so it keeps the creator's accept step after payment.
   */
  const legacyOrder = async () => {
    const orderId = await brand.mutation(api.orders.create, args);
    await t.run((ctx) =>
      transition(ctx, orderId, "awaiting_payment", "creator"),
    );
    return orderId;
  };

  return {
    t,
    addUser,
    brand,
    creator: await asUser(t, creatorId),
    args,
    legacyOrder,
  };
}

describe("orders", () => {
  test("a brand orders from an approved creator and lists it", async () => {
    const { brand, args } = await setup();

    const orderId = await brand.mutation(api.orders.create, args);

    expect(
      await brand.query(api.orders.listForBrief, { briefId: args.briefId }),
    ).toEqual([
      {
        _id: orderId,
        orderType: "post_on_page",
        price: 1000,
        platformFee: 200,
        status: "offered",
        displayName: "Rima",
        canRate: false,
        handle: null,
        postedAt: null,
        action: null,
      },
    ]);
  });

  test("create rejects callers, creators and repeats it should", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = await asUser(t, await addUser("brand"));

    await expect(creator.mutation(api.orders.create, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(api.orders.create, args)).rejects.toThrow(
      "Brief not found.",
    );

    await brand.mutation(api.orders.create, args);
    await expect(brand.mutation(api.orders.create, args)).rejects.toThrow(
      "You already sent this brief to this creator.",
    );

    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", args.profileId, {
        approvedByAdmin: false,
      }),
    );
    await expect(brand.mutation(api.orders.create, args)).rejects.toThrow(
      "This creator is not available.",
    );
  });

  test("listForBrief returns null to anyone who may not read", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const query = { briefId: args.briefId };

    for (const caller of [t, creator, other]) {
      expect(await caller.query(api.orders.listForBrief, query)).toBeNull();
    }
    expect(
      await brand.query(api.orders.listForBrief, { briefId: "bad-id" }),
    ).toBeNull();
  });

  test("a creator lists only their orders, with the brief and brand", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = await asUser(t, await addUser("creator"));
    const orderId = await brand.mutation(api.orders.create, args);

    await t.run(async (ctx) => {
      const order = (await ctx.db.get("orders", orderId))!;
      await ctx.db.insert("brandProfiles", {
        userId: order.brandId,
        businessName: "Glow BD",
        facebookPageUrl: "https://facebook.com/glowbd",
        category: "beauty",
      });
      await ctx.db.insert("orders", {
        briefId: order.briefId,
        brandId: order.brandId,
        creatorId: order.creatorId,
        orderType: order.orderType,
        price: order.price,
        platformFee: order.platformFee,
        status: "draft",
        revisionsUsed: 0,
      });
    });
    const brief = await t.run((ctx) => ctx.db.get("briefs", args.briefId));

    expect(await creator.query(api.orders.listForCreator, {})).toStrictEqual([
      {
        _id: orderId,
        isCampaign: false,
        open: true,
        postedAt: null,
        closed: null,
        orderType: "post_on_page",
        price: 1000,
        status: "offered",
        offerBy: "brand",
        offerExpiresAt: expect.any(Number),
        countersLeft: OFFER_MAX_COUNTERS,
        title: "Face wash review",
        product: "Face wash",
        goals: "Show daily use.",
        tone: "Friendly",
        requirements: "Show the bottle.",
        referenceLinks: [],
        deadline: brief!.deadline,
        productType: "none",
        businessName: "Glow BD",
      },
    ]);
    expect(await other.query(api.orders.listForCreator, {})).toEqual([]);
    for (const caller of [t, brand]) {
      expect(await caller.query(api.orders.listForCreator, {})).toBeNull();
    }
  });

  test("the state machine rejects other moves and roles", async () => {
    const { t, legacyOrder } = await setup();
    const orderId = await legacyOrder();

    await expect(
      t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "creator")),
    ).rejects.toThrow(
      "This order can't move from awaiting_payment to paid_in_escrow.",
    );

    await t.run((ctx) => ctx.db.patch("orders", orderId, { status: "draft" }));
    await expect(
      t.run((ctx) => transition(ctx, orderId, "awaiting_payment", "creator")),
    ).rejects.toThrow("This order can't move from draft to awaiting_payment.");
  });
  test("the order's brand pays: escrow hold and accept deadline", async () => {
    const { t, brand, legacyOrder } = await setup();
    const orderId = await legacyOrder();

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const now = Date.now();
    try {
      await brand.mutation(api.orders.pay, { orderId });
    } finally {
      vi.useRealTimers();
    }

    const { order, entries } = await t.run(async (ctx) => ({
      order: await ctx.db.get("orders", orderId),
      entries: await ctx.db
        .query("ledgerEntries")
        .withIndex("by_order", (q) => q.eq("orderId", orderId))
        .collect(),
    }));
    const windowMs = ACCEPT_WINDOW_HOURS * 60 * 60 * 1000;

    expect(order?.status).toBe("paid_in_escrow");
    // convex-test may move its clock forward a few ms between commits.
    expect(order?.acceptDeadline).toBeGreaterThanOrEqual(now + windowMs);
    expect(order?.acceptDeadline).toBeLessThan(now + windowMs + 100);
    expect(entries.map(({ type, amount }) => ({ type, amount }))).toEqual([
      { type: "hold", amount: 1000 },
    ]);
  });

  test("pay and cancel reject repeats, other brands and creators", async () => {
    const { t, addUser, brand, creator, legacyOrder } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const orderId = await legacyOrder();

    await expect(other.mutation(api.orders.pay, { orderId })).rejects.toThrow(
      "Order not found.",
    );
    await expect(
      creator.mutation(api.orders.pay, { orderId }),
    ).rejects.toThrow("You do not have permission to do that.");

    await brand.mutation(api.orders.pay, { orderId });
    await expect(brand.mutation(api.orders.pay, { orderId })).rejects.toThrow(
      "This order can't move from paid_in_escrow to paid_in_escrow.",
    );
    await expect(
      brand.mutation(api.orders.cancel, { orderId }),
    ).rejects.toThrow("This order can't move from paid_in_escrow to cancelled.");

    const holds = await t.run((ctx) =>
      ctx.db
        .query("ledgerEntries")
        .withIndex("by_order", (q) => q.eq("orderId", orderId))
        .collect(),
    );
    expect(holds).toHaveLength(1);
  });

  test("the brand cancels an unpaid order", async () => {
    const { t, addUser, brand, args } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const orderId = await brand.mutation(api.orders.create, args);

    await expect(
      other.mutation(api.orders.cancel, { orderId }),
    ).rejects.toThrow("Order not found.");
    await brand.mutation(api.orders.cancel, { orderId });

    const order = await t.run((ctx) => ctx.db.get("orders", orderId));
    expect(order?.status).toBe("cancelled");
  });

  test("getMine shows the order to its brand and creator only", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const orderId = await brand.mutation(api.orders.create, args);

    const forBrand = await brand.query(api.orders.getMine, { orderId });
    expect(forBrand).toMatchObject({
      viewer: "brand",
      _id: orderId,
      price: 1000,
      platformFee: 200,
      status: "offered",
      offerBy: "brand",
      title: "Face wash review",
      displayName: "Rima",
      businessName: "",
    });
    expect(forBrand).not.toHaveProperty("brandId");
    expect(forBrand).not.toHaveProperty("creatorId");
    expect(await creator.query(api.orders.getMine, { orderId })).toMatchObject(
      { viewer: "creator", _id: orderId },
    );

    for (const caller of [t, other]) {
      expect(await caller.query(api.orders.getMine, { orderId })).toBeNull();
    }
    expect(
      await brand.query(api.orders.getMine, { orderId: "bad-id" }),
    ).toBeNull();
  });
  test.each([
    ["later", 20],
    ["earlier", 1],
  ])(
    "accepting a none order sets deliveryDeadline from draftDays when the brief deadline is %s",
    async (_name, deadlineDays) => {
      const { t, brand, creator, args, legacyOrder } = await setup();
      await t.run((ctx) =>
        ctx.db.patch("briefs", args.briefId, {
          deadline: Date.now() + deadlineDays * DAY_MS,
          draftDays: 4,
        }),
      );
      const orderId = await legacyOrder();
      await brand.mutation(api.orders.pay, { orderId });

      vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
      try {
        const now = Date.now();
        await creator.mutation(api.orders.accept, { orderId });

        const order = await t.run((ctx) => ctx.db.get("orders", orderId));
        expect(order?.status).toBe("in_progress");
        // convex-test may move its clock forward a few ms between commits.
        const expected = now + 4 * DAY_MS;
        expect(order?.deliveryDeadline).toBeGreaterThanOrEqual(expected);
        expect(order?.deliveryDeadline).toBeLessThan(expected + 100);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  test("a brief without draftDays uses DRAFT_DAYS_DEFAULT", async () => {
    const { t, brand, creator, legacyOrder } = await setup();
    const orderId = await legacyOrder();
    await brand.mutation(api.orders.pay, { orderId });

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    try {
      const now = Date.now();
      await creator.mutation(api.orders.accept, { orderId });

      const order = await t.run((ctx) => ctx.db.get("orders", orderId));
      const expected = now + DRAFT_DAYS_DEFAULT * DAY_MS;
      expect(order?.deliveryDeadline).toBeGreaterThanOrEqual(expected);
      expect(order?.deliveryDeadline).toBeLessThan(expected + 100);
    } finally {
      vi.useRealTimers();
    }
  });

  test("accepting a keep order waits for shipment", async () => {
    const { t, brand, creator, args, legacyOrder } = await setup();
    await t.run((ctx) =>
      ctx.db.patch("briefs", args.briefId, {
        productType: "keep",
        declaredValue: 800,
      }),
    );
    const orderId = await legacyOrder();
    await brand.mutation(api.orders.pay, { orderId });

    await creator.mutation(api.orders.accept, { orderId });

    const order = await t.run((ctx) => ctx.db.get("orders", orderId));
    expect(order?.status).toBe("awaiting_shipment");
    expect(order?.deliveryDeadline).toBeUndefined();
  });

  test("declining refunds the brand in full", async () => {
    const { t, brand, creator, legacyOrder } = await setup();
    const orderId = await legacyOrder();
    await brand.mutation(api.orders.pay, { orderId });

    await creator.mutation(api.orders.decline, { orderId });

    const { order, entries } = await t.run(async (ctx) => ({
      order: await ctx.db.get("orders", orderId),
      entries: await ctx.db
        .query("ledgerEntries")
        .withIndex("by_order", (q) => q.eq("orderId", orderId))
        .collect(),
    }));
    expect(order?.status).toBe("declined");
    expect(entries.map(({ type, amount }) => ({ type, amount }))).toEqual([
      { type: "hold", amount: 1000 },
      { type: "refund", amount: 1000 },
    ]);
  });

  test("accept and decline reject other callers, unpaid and late orders", async () => {
    const { t, addUser, brand, creator, legacyOrder } = await setup();
    const other = await asUser(t, await addUser("creator"));
    const orderId = await legacyOrder();

    for (const fn of [api.orders.accept, api.orders.decline]) {
      await expect(creator.mutation(fn, { orderId })).rejects.toThrow(
        "This order is not waiting for you to accept.",
      );
    }

    await brand.mutation(api.orders.pay, { orderId });
    for (const fn of [api.orders.accept, api.orders.decline]) {
      await expect(other.mutation(fn, { orderId })).rejects.toThrow(
        "Order not found.",
      );
      await expect(brand.mutation(fn, { orderId })).rejects.toThrow(
        "You do not have permission to do that.",
      );
    }

    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { acceptDeadline: Date.now() - 1 }),
    );
    for (const fn of [api.orders.accept, api.orders.decline]) {
      await expect(creator.mutation(fn, { orderId })).rejects.toThrow(
        "The accept window has closed.",
      );
    }

    const order = await t.run((ctx) => ctx.db.get("orders", orderId));
    expect(order?.status).toBe("paid_in_escrow");
  });

  test("getTimeline lists the moves and the money held", async () => {
    const { brand, creator, legacyOrder } = await setup();
    const orderId = await legacyOrder();
    await brand.mutation(api.orders.pay, { orderId });
    await creator.mutation(api.orders.accept, { orderId });

    for (const caller of [brand, creator]) {
      const timeline = await caller.query(api.orders.getTimeline, { orderId });
      expect(timeline?._creationTime).toEqual(expect.any(Number));
      expect(timeline?.events).toStrictEqual(
        [
          ["offered", "brand"],
          ["awaiting_payment", "creator"],
          ["paid_in_escrow", "brand"],
          ["in_progress", "creator"],
        ].map(([to, actor]) => ({ to, actor, createdAt: expect.any(Number) })),
      );
      expect(timeline?.money).toEqual({
        held: 1000,
        released: 0,
        fees: 0,
        refunded: 0,
        remaining: 1000,
      });
    }
  });

  test("getTimeline shows the refund and hides orders from others", async () => {
    const { t, addUser, brand, creator, legacyOrder } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const orderId = await legacyOrder();
    await brand.mutation(api.orders.pay, { orderId });
    await creator.mutation(api.orders.decline, { orderId });

    const timeline = await brand.query(api.orders.getTimeline, { orderId });
    expect(timeline?.money).toMatchObject({
      held: 1000,
      refunded: 1000,
      remaining: 0,
    });
    for (const caller of [t, other]) {
      expect(
        await caller.query(api.orders.getTimeline, { orderId }),
      ).toBeNull();
    }
    expect(
      await brand.query(api.orders.getTimeline, { orderId: "bad-id" }),
    ).toBeNull();
  });
});

// Price offers (NP.3, docs/v2/tasks/brief-price.md).
describe("price offers", () => {
  const HOUR_MS = 60 * 60 * 1000;
  const read = (t: Awaited<ReturnType<typeof setup>>["t"], orderId: Id<"orders">) =>
    t.run((ctx) => ctx.db.get("orders", orderId));

  test("create offers the given price, else the brief's, else the creator's", async () => {
    const { t, brand, args } = await setup();
    const now = Date.now();

    const given = await brand.mutation(api.orders.create, { ...args, price: 2500 });
    expect(await read(t, given)).toMatchObject({
      status: "offered",
      price: 2500,
      platformFee: 500,
      offerBy: "brand",
    });
    const { offerExpiresAt } = (await read(t, given))!;
    expect(offerExpiresAt).toBeGreaterThanOrEqual(now + OFFER_REPLY_HOURS * HOUR_MS);

    await t.run((ctx) => ctx.db.patch("orders", given, { status: "cancelled" }));
    await t.run((ctx) => ctx.db.patch("briefs", args.briefId, { price: 3000 }));
    const fromBrief = await brand.mutation(api.orders.create, args);
    expect((await read(t, fromBrief))?.price).toBe(3000);

    await expect(
      brand.mutation(api.orders.create, { ...args, price: PRICE_MIN_TAKA - 1 }),
    ).rejects.toThrow("Price must be a whole number");
  });

  test("only the side whose turn it is accepts or counters", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = await asUser(t, await addUser("creator"));
    const orderId = await brand.mutation(api.orders.create, args);

    await expect(
      brand.mutation(api.orders.acceptOffer, { orderId }),
    ).rejects.toThrow("Waiting for the other side to reply.");
    await expect(
      brand.mutation(api.orders.counterOffer, { orderId, price: 1200 }),
    ).rejects.toThrow("Waiting for the other side to reply.");
    await expect(
      other.mutation(api.orders.acceptOffer, { orderId }),
    ).rejects.toThrow("Order not found.");
    await expect(
      creator.mutation(api.orders.counterOffer, { orderId, price: 1000 }),
    ).rejects.toThrow("Enter a different price");

    await creator.mutation(api.orders.counterOffer, { orderId, price: 1500 });
    expect(await read(t, orderId)).toMatchObject({
      status: "offered",
      price: 1500,
      platformFee: 300,
      offerBy: "creator",
      creatorCounters: 1,
    });
    expect(
      (await creator.query(api.orders.getMine, { orderId }))?.countersLeft,
    ).toBe(OFFER_MAX_COUNTERS - 1);
    await expect(
      creator.mutation(api.orders.acceptOffer, { orderId }),
    ).rejects.toThrow("Waiting for the other side to reply.");
  });

  test("each side may counter OFFER_MAX_COUNTERS times", async () => {
    const { t, brand, creator, args } = await setup();
    const orderId = await brand.mutation(api.orders.create, args);

    for (let round = 1; round <= OFFER_MAX_COUNTERS; round++) {
      await creator.mutation(api.orders.counterOffer, { orderId, price: 2000 + round });
      await brand.mutation(api.orders.counterOffer, { orderId, price: 1000 + round });
    }
    await expect(
      creator.mutation(api.orders.counterOffer, { orderId, price: 1900 }),
    ).rejects.toThrow(`You have used all ${OFFER_MAX_COUNTERS} counter-offers.`);

    await creator.mutation(api.orders.acceptOffer, { orderId });
    expect(await read(t, orderId)).toMatchObject({
      status: "awaiting_payment",
      price: 1000 + OFFER_MAX_COUNTERS,
      brandCounters: OFFER_MAX_COUNTERS,
      creatorCounters: OFFER_MAX_COUNTERS,
    });
  });

  test("an agreed, paid offer starts work with no accept step", async () => {
    const { t, brand, creator, args } = await setup();
    const orderId = await brand.mutation(api.orders.create, args);
    await creator.mutation(api.orders.counterOffer, { orderId, price: 1500 });
    await brand.mutation(api.orders.acceptOffer, { orderId });

    const agreed = (await read(t, orderId))!;
    expect(agreed.payDeadline! - agreed.agreedAt!).toBeGreaterThanOrEqual(
      PAY_WINDOW_HOURS * HOUR_MS - 100,
    );

    await brand.mutation(api.orders.pay, { orderId });
    const order = (await read(t, orderId))!;
    expect(order.status).toBe("in_progress");
    expect(order.acceptDeadline).toBeUndefined();
    expect(order.deliveryDeadline).toEqual(expect.any(Number));
    const timeline = await brand.query(api.orders.getTimeline, { orderId });
    expect(timeline?.events.map(({ to, actor }) => [to, actor])).toEqual([
      ["offered", "brand"],
      ["offered", "creator"],
      ["awaiting_payment", "brand"],
      ["paid_in_escrow", "brand"],
      ["in_progress", "system"],
    ]);
    expect(timeline?.money).toMatchObject({ held: 1500, remaining: 1500 });
  });

  test("a keep order needs the creator's address to agree, then waits for shipment", async () => {
    const { t, brand, creator, args } = await setup();
    await t.run((ctx) =>
      ctx.db.patch("briefs", args.briefId, { productType: "keep", declaredValue: 800 }),
    );
    const orderId = await brand.mutation(api.orders.create, args);
    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", args.profileId, { shippingAddress: undefined }),
    );

    for (const call of [
      creator.mutation(api.orders.acceptOffer, { orderId }),
      creator.mutation(api.orders.counterOffer, { orderId, price: 1500 }),
    ]) {
      await expect(call).rejects.toThrow("Add your phone and shipping address");
    }

    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", args.profileId, { shippingAddress: "Mirpur, Dhaka" }),
    );
    await creator.mutation(api.orders.acceptOffer, { orderId });
    await brand.mutation(api.orders.pay, { orderId });
    expect((await read(t, orderId))?.status).toBe("awaiting_shipment");
  });

  test("the creator declines and the brand withdraws; nothing is held", async () => {
    const { t, brand, creator, args } = await setup();
    const declined = await brand.mutation(api.orders.create, args);

    await expect(
      brand.mutation(api.orders.declineOffer, { orderId: declined }),
    ).rejects.toThrow("Only the creator can decline an offer.");
    await creator.mutation(api.orders.declineOffer, { orderId: declined });
    expect((await read(t, declined))?.status).toBe("declined");

    const withdrawn = await brand.mutation(api.orders.create, args);
    await expect(
      creator.mutation(api.orders.withdrawOffer, { orderId: withdrawn }),
    ).rejects.toThrow("Only the brand can withdraw an offer.");
    await brand.mutation(api.orders.withdrawOffer, { orderId: withdrawn });
    expect((await read(t, withdrawn))?.status).toBe("cancelled");
    await expect(
      creator.mutation(api.orders.acceptOffer, { orderId: withdrawn }),
    ).rejects.toThrow("This offer is closed.");

    const entries = await t.run((ctx) => ctx.db.query("ledgerEntries").collect());
    expect(entries).toEqual([]);
  });

  describe("timers", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    test("an unanswered offer expires; a counter restarts the clock", async () => {
      vi.useFakeTimers();
      const { t, brand, creator, args } = await setup();
      const orderId = await brand.mutation(api.orders.create, args);

      vi.advanceTimersByTime((OFFER_REPLY_HOURS - 1) * HOUR_MS);
      await t.finishInProgressScheduledFunctions();
      await creator.mutation(api.orders.counterOffer, { orderId, price: 1500 });

      // The first timer comes due but the counter moved the deadline on.
      vi.advanceTimersByTime(2 * HOUR_MS);
      await t.finishInProgressScheduledFunctions();
      expect((await read(t, orderId))?.status).toBe("offered");

      vi.advanceTimersByTime(OFFER_REPLY_HOURS * HOUR_MS);
      await t.finishInProgressScheduledFunctions();
      expect((await read(t, orderId))?.status).toBe("expired");
      await expect(
        brand.mutation(api.orders.acceptOffer, { orderId }),
      ).rejects.toThrow("This offer is closed.");
    });

    test("an agreed offer not paid in PAY_WINDOW_HOURS expires", async () => {
      vi.useFakeTimers();
      const { t, brand, creator, args } = await setup();
      const orderId = await brand.mutation(api.orders.create, args);
      await creator.mutation(api.orders.acceptOffer, { orderId });

      vi.advanceTimersByTime(PAY_WINDOW_HOURS * HOUR_MS + 1);
      await t.finishInProgressScheduledFunctions();
      expect((await read(t, orderId))?.status).toBe("expired");
    });

    test("pay is refused after payDeadline, before the timer runs", async () => {
      const { t, brand, creator, args } = await setup();
      const orderId = await brand.mutation(api.orders.create, args);
      await creator.mutation(api.orders.acceptOffer, { orderId });

      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { payDeadline: Date.now() - 1 }),
      );
      await expect(brand.mutation(api.orders.pay, { orderId })).rejects.toThrow(
        "The time to pay has run out.",
      );
    });

    test("a reply after offerExpiresAt is refused before the timer runs", async () => {
      const { t, brand, creator, args } = await setup();
      const orderId = await brand.mutation(api.orders.create, args);

      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { offerExpiresAt: Date.now() - 1 }),
      );
      await expect(
        creator.mutation(api.orders.acceptOffer, { orderId }),
      ).rejects.toThrow("This offer has expired.");
    });
  });
});
