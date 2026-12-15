/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  MAX_FREE_REVISIONS,
  POST_DUE_HOURS,
  REVISION_DUE_HOURS,
} from "./lib/config";
import { ledgerTotals } from "./lib/ledger";
import { rankFor } from "./lib/ranks";
import { type OrderActor, type OrderStatus, transition } from "./orderMachine";
import schema from "./schema";
import { asUser } from "./test/identity";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);
const HOUR_MS = 60 * 60 * 1000;

const ACTORS: OrderActor[] = ["brand", "creator", "admin", "system"];
const STATUSES = schema.tables.orders.validator.fields.status.members.map(
  (member) => member.value,
);

type OrderType = Doc<"orders">["orderType"];
type ProductType = Doc<"briefs">["productType"];
type Setup = {
  status: OrderStatus;
  orderType?: OrderType;
  productType?: ProductType;
  revisionsUsed?: number;
  // A campaign order (payModel and terms set).
  campaign?: boolean;
  stepOverdue?: boolean;
};

// Written out from tech-stack.md section 7, not imported, so a wrong or missing
// row in the module fails here. The last two columns are a valid order type and
// product type for the row.
// prettier-ignore
const ROWS: [OrderStatus, OrderStatus, OrderActor[], OrderType?, ProductType?][] = [
  ["draft", "awaiting_payment", ["brand"]],
  ["draft", "cancelled", ["brand"]],
  ["draft", "offered", ["brand"]],
  ["offered", "offered", ["brand", "creator"]],
  ["offered", "awaiting_payment", ["brand", "creator"]],
  ["offered", "declined", ["creator"]],
  ["offered", "expired", ["system"]],
  ["offered", "cancelled", ["brand"]],
  ["awaiting_payment", "expired", ["system"]],
  ["awaiting_payment", "cancelled", ["brand"]],
  ["awaiting_payment", "paid_in_escrow", ["brand", "system"]],
  ["paid_in_escrow", "in_progress", ["creator", "system"], "post_on_page", "none"],
  ["paid_in_escrow", "in_progress", ["creator", "system"], "post_on_page", "reimbursed"],
  ["paid_in_escrow", "awaiting_shipment", ["creator", "system"], "post_on_page", "keep"],
  ["paid_in_escrow", "awaiting_shipment", ["creator", "system"], "post_on_page", "return_required"],
  ["paid_in_escrow", "declined", ["creator"]],
  ["paid_in_escrow", "expired", ["system"]],
  ["awaiting_shipment", "shipped", ["brand"]],
  ["awaiting_shipment", "cancelled", ["brand"]],
  ["shipped", "received", ["creator", "system"]],
  ["received", "in_progress", ["system"]],
  ["in_progress", "expired", ["system"]],
  ["in_progress", "draft_submitted", ["creator"], "post_on_page"],
  ["in_progress", "draft_submitted", ["creator"], "both"],
  ["in_progress", "delivered", ["creator"], "deliver_to_brand"],
  ["draft_submitted", "revision_requested", ["brand"]],
  ["delivered", "revision_requested", ["brand"], "deliver_to_brand"],
  ["revision_requested", "draft_submitted", ["creator"], "post_on_page"],
  ["revision_requested", "draft_submitted", ["creator"], "both"],
  ["revision_requested", "delivered", ["creator"], "deliver_to_brand"],
  ["draft_submitted", "disputed", ["brand"]],
  ["delivered", "disputed", ["brand"], "deliver_to_brand"],
  ["revision_requested", "disputed", ["brand"]],
  ["draft_submitted", "draft_approved", ["brand", "system"]],
  ["draft_approved", "posted", ["creator"]],
  ["posted", "live_period", ["system"]],
  ["live_period", "completed", ["system"]],
  ["posted", "removed_early", ["admin"]],
  ["live_period", "removed_early", ["admin"]],
  ["delivered", "approved", ["brand", "system"], "deliver_to_brand"],
  ["approved", "paid_out", ["system"], "deliver_to_brand"],
  ["disputed", "refunded", ["admin"]],
  ["disputed", "revision_requested", ["admin"]],
  ["disputed", "draft_approved", ["admin"], "post_on_page"],
  ["disputed", "draft_approved", ["admin"], "both"],
  ["disputed", "approved", ["admin"], "deliver_to_brand"],
];

async function createOrder({
  status,
  orderType = "post_on_page",
  productType = "none",
  revisionsUsed = 0,
  campaign = false,
  stepOverdue,
}: Setup) {
  const t = convexTest(schema, modules);
  const orderId = await t.run(async (ctx) => {
    const brandId = await ctx.db.insert("users", { role: "brand" });
    const creatorId = await ctx.db.insert("users", { role: "creator" });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now(),
      productType,
    });
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType,
      price: 1000,
      platformFee: 200,
      status,
      revisionsUsed,
      stepOverdue,
      ...(campaign && {
        payModel: "fixed_bonus" as const,
        terms: { payDays: 14, fixedPrice: 1000 },
      }),
    });
    // Orders past checkout hold their price, as the ledger would after 4.4.
    if (
      status !== "draft" &&
      status !== "offered" &&
      status !== "awaiting_payment"
    ) {
      await ctx.db.insert("ledgerEntries", {
        orderId,
        type: "hold",
        amount: 1000,
        createdAt: Date.now(),
      });
    }
    return orderId;
  });

  const ids = await t.run(async (ctx) => {
    const order = await ctx.db.get("orders", orderId);
    return { brandId: order!.brandId, creatorId: order!.creatorId };
  });

  return {
    t,
    orderId,
    ...ids,
    move: (
      to: OrderStatus,
      actor: OrderActor,
      fields?: Parameters<typeof transition>[4],
      refundAmount?: number,
    ) =>
      t.run((ctx) => transition(ctx, orderId, to, actor, fields, refundAmount)),
    totals: () => t.run((ctx) => ledgerTotals(ctx, orderId)),
    order: () => t.run((ctx) => ctx.db.get("orders", orderId)),
    events: () =>
      t.run((ctx) =>
        ctx.db
          .query("orderEvents")
          .withIndex("by_order", (q) => q.eq("orderId", orderId))
          .collect(),
      ),
  };
}

async function expectRejected(
  setup: Setup,
  to: OrderStatus,
  actor: OrderActor,
) {
  const { move, order, events } = await createOrder(setup);

  await expect(move(to, actor)).rejects.toThrow(
    `This order can't move from ${setup.status} to ${to}.`,
  );
  expect((await order())?.status).toBe(setup.status);
  expect(await events()).toEqual([]);
}

describe("order state machine", () => {
  test.each(ROWS)(
    "%s to %s allows only %j (%s, %s)",
    async (from, to, allowed, orderType, productType) => {
      const setup = { status: from, orderType, productType };

      for (const actor of ACTORS) {
        if (!allowed.includes(actor)) {
          await expectRejected(setup, to, actor);
          continue;
        }

        const { move, order, events } = await createOrder(setup);
        await move(to, actor);

        expect((await order())?.status).toBe(to);
        expect(await events()).toMatchObject([{ from, to, actor }]);
      }
    },
  );

  test("rejects every status pair that is not in the table", async () => {
    const listed = new Set(ROWS.map(([from, to]) => `${from} ${to}`));

    for (const from of STATUSES) {
      const { move, events } = await createOrder({ status: from });

      for (const to of STATUSES.filter((to) => !listed.has(`${from} ${to}`))) {
        for (const actor of ACTORS) {
          await expect(move(to, actor)).rejects.toThrow(
            `This order can't move from ${from} to ${to}.`,
          );
        }
      }
      expect(await events()).toEqual([]);
    }
  });

  test.each<[Setup, OrderStatus]>([
    [{ status: "in_progress", orderType: "post_on_page" }, "delivered"],
    [
      { status: "in_progress", orderType: "deliver_to_brand" },
      "draft_submitted",
    ],
    [{ status: "revision_requested", orderType: "post_on_page" }, "delivered"],
    [
      { status: "revision_requested", orderType: "deliver_to_brand" },
      "draft_submitted",
    ],
  ])("%j cannot move to %s", async (setup, to) => {
    await expectRejected(setup, to, "creator");
  });

  test.each<[ProductType, OrderStatus]>([
    ["keep", "in_progress"],
    ["return_required", "in_progress"],
    ["none", "awaiting_shipment"],
    ["reimbursed", "awaiting_shipment"],
  ])("a %s brief cannot move to %s", async (productType, to) => {
    await expectRejected(
      { status: "paid_in_escrow", productType },
      to,
      "creator",
    );
  });

  test.each<[OrderStatus, OrderType]>([
    ["draft_submitted", "post_on_page"],
    ["delivered", "deliver_to_brand"],
  ])("no revision from %s past the free limit", async (status, orderType) => {
    await expectRejected(
      { status, orderType, revisionsUsed: MAX_FREE_REVISIONS },
      "revision_requested",
      "brand",
    );

    const { move, order } = await createOrder({
      status,
      orderType,
      revisionsUsed: MAX_FREE_REVISIONS - 1,
    });
    await move("revision_requested", "brand", {
      revisionsUsed: MAX_FREE_REVISIONS,
    });
    expect((await order())?.revisionsUsed).toBe(MAX_FREE_REVISIONS);
  });

  test.each([
    ["post_on_page", "draft_approved"],
    ["deliver_to_brand", "approved"],
    ["both", "draft_approved"],
  ] as const)(
    "only an admin moves a %s order out of disputed",
    async (orderType, release) => {
      const { move, events } = await createOrder({
        status: "disputed",
        orderType,
      });
      const allowed: OrderStatus[] = [
        "refunded",
        "revision_requested",
        release,
      ];

      for (const to of STATUSES) {
        for (const actor of ACTORS) {
          if (actor === "admin" && allowed.includes(to)) {
            continue;
          }
          await expect(move(to, actor)).rejects.toThrow(
            `This order can't move from disputed to ${to}.`,
          );
        }
      }
      expect(await events()).toEqual([]);
    },
  );

  test.each([
    [undefined, { refunded: 1000, released: 0, fees: 0, remaining: 0 }],
    [500, { refunded: 500, released: 400, fees: 100, remaining: 0 }],
  ])("a disputed refund of %s empties the hold", async (amount, expected) => {
    const { move, totals } = await createOrder({ status: "disputed" });

    await move("refunded", "admin", undefined, amount);

    expect(await totals()).toMatchObject(expected);
  });

  test.each([0, 1000, 1.5])(
    "rejects a partial refund of %s",
    async (amount) => {
      const { move, order, totals } = await createOrder({ status: "disputed" });

      await expect(
        move("refunded", "admin", undefined, amount),
      ).rejects.toThrow(
        "The refund must be a whole amount from 1 to 999 taka.",
      );
      expect((await order())?.status).toBe("disputed");
      expect(await totals()).toMatchObject({ refunded: 0, remaining: 1000 });
    },
  );

  test("a disputed revision ignores the free limit", async () => {
    const { move, order } = await createOrder({
      status: "disputed",
      revisionsUsed: MAX_FREE_REVISIONS,
    });

    await move("revision_requested", "admin");

    expect(await order()).toMatchObject({
      status: "revision_requested",
      revisionsUsed: MAX_FREE_REVISIONS,
    });
  });

  test("saves fields with the new status", async () => {
    const { move, order } = await createOrder({ status: "paid_in_escrow" });
    const fields = {
      acceptDeadline: 1,
      deliveryDeadline: 2,
      autoApproveAt: 3,
      revisionsUsed: 1,
    };

    await move("in_progress", "creator", fields);

    expect(await order()).toMatchObject({ status: "in_progress", ...fields });
  });

  test.each<[OrderStatus, OrderStatus]>([
    ["posted", "live_period"],
    ["live_period", "completed"],
    ["live_period", "removed_early"],
  ])("only system moves a campaign order from %s to %s", async (from, to) => {
    for (const actor of ["brand", "creator", "admin"] as const) {
      await expectRejected({ status: from, campaign: true }, to, actor);
    }

    const { move, order, events } = await createOrder({
      status: from,
      campaign: true,
    });
    await move(to, "system");

    expect((await order())?.status).toBe(to);
    expect(await events()).toMatchObject([{ from, to, actor: "system" }]);
  });

  test("system cannot remove a direct-hire post with the campaign row", async () => {
    await expectRejected({ status: "live_period" }, "removed_early", "system");
  });

  test("an admin removing a posted order refunds the full hold", async () => {
    const { move, totals } = await createOrder({ status: "posted" });

    await move("removed_early", "admin");

    expect(await totals()).toMatchObject({
      released: 0,
      fees: 0,
      refunded: 1000,
      remaining: 0,
    });
  });

  test("a posted campaign order has no admin removal row", async () => {
    for (const actor of ACTORS) {
      await expectRejected(
        { status: "posted", campaign: true },
        "removed_early",
        actor,
      );
    }
  });

  test("a campaign order has no offer or pay-window rows", async () => {
    await expectRejected({ status: "draft", campaign: true }, "offered", "brand");
    await expectRejected(
      { status: "awaiting_payment", campaign: true },
      "expired",
      "system",
    );
  });

  test("offer moves save the new price and write no ledger entries", async () => {
    const { move, order, totals } = await createOrder({ status: "draft" });

    await move("offered", "brand", { offerBy: "brand", offerExpiresAt: 1 });
    await move("offered", "creator", {
      price: 1500,
      platformFee: 300,
      offerBy: "creator",
      creatorCounters: 1,
    });
    expect(await order()).toMatchObject({
      status: "offered",
      price: 1500,
      platformFee: 300,
      offerBy: "creator",
      creatorCounters: 1,
    });

    await move("awaiting_payment", "brand", { agreedAt: 2, payDeadline: 3 });
    await move("expired", "system");
    expect(await totals()).toMatchObject({
      held: 0,
      released: 0,
      fees: 0,
      refunded: 0,
    });

    for (const to of ["declined", "cancelled"] as const) {
      const offer = await createOrder({ status: "offered" });
      await offer.move(to, to === "declined" ? "creator" : "brand");
      expect(await offer.totals()).toMatchObject({ held: 0, refunded: 0 });
    }
  });

  test("a campaign order has no upfront or final split", async () => {
    const { move, totals } = await createOrder({
      status: "posted",
      campaign: true,
    });

    await move("live_period", "system");
    expect(await totals()).toMatchObject({ released: 0, fees: 0 });

    await move("completed", "system");
    expect(await totals()).toMatchObject({
      released: 0,
      fees: 0,
      refunded: 1000,
      remaining: 0,
    });
  });
});

// Ranks (10.12): completed orders counted in the machine, sorting and backfill.
describe("ranks", () => {
  test.each([
    [0, { rank: 0, label: "New", nextAt: 10 }],
    [9, { rank: 0, label: "New", nextAt: 10 }],
    [10, { rank: 1, label: "Rank 1", nextAt: 20 }],
    [39, { rank: 2, label: "Rank 2", nextAt: 40 }],
    [160, { rank: 5, label: "Rank 5" }],
    [500, { rank: 5, label: "Rank 5" }],
  ])("rankFor(%i)", (completed, expected) => {
    expect(rankFor(completed)).toStrictEqual(expected);
  });

  async function withProfiles() {
    const t = convexTest(schema, modules);
    const brandId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "brand" }),
    );
    const briefId = await t.run((ctx) =>
      ctx.db.insert("briefs", {
        brandId,
        title: "Face wash review",
        product: "Face wash",
        goals: "Show daily use.",
        tone: "Friendly",
        requirements: "Show the bottle.",
        referenceLinks: [],
        deadline: Date.now(),
        productType: "none",
      }),
    );
    const addCreator = (name: string, completedOrders?: number) =>
      t.run(async (ctx) => {
        const userId = await ctx.db.insert("users", { role: "creator" });
        await ctx.db.insert("creatorProfiles", {
          userId,
          displayName: name,
          bio: "",
          categories: ["beauty"],
          pricePerVideo: 999,
          socialAccounts: [],
          approvedByAdmin: true,
          completedOrders,
        });
        return userId;
      });
    const addOrder = (
      creatorId: Id<"users">,
      status: OrderStatus,
      orderType: OrderType = "post_on_page",
    ) =>
      t.run(async (ctx) => {
        const orderId = await ctx.db.insert("orders", {
          briefId,
          brandId,
          creatorId,
          orderType,
          price: 1000,
          platformFee: 200,
          status,
          revisionsUsed: 0,
        });
        await ctx.db.insert("ledgerEntries", {
          orderId,
          type: "hold",
          amount: 1000,
          createdAt: Date.now(),
        });
        return orderId;
      });
    const counts = () =>
      t.run(async (ctx) =>
        (await ctx.db.query("creatorProfiles").collect()).map(
          (profile) => profile.completedOrders,
        ),
      );

    return { t, addCreator, addOrder, counts };
  }

  test.each<[OrderType, OrderStatus, OrderStatus, OrderActor, number]>([
    ["post_on_page", "live_period", "completed", "system", 1],
    ["deliver_to_brand", "approved", "paid_out", "system", 1],
    ["post_on_page", "live_period", "removed_early", "admin", 0],
    ["post_on_page", "disputed", "refunded", "admin", 0],
  ])(
    "a %s order moving %s to %s adds %i",
    async (orderType, from, to, actor, added) => {
      const { t, addCreator, addOrder, counts } = await withProfiles();
      const creatorId = await addCreator("Rima", 4);
      const orderId = await addOrder(creatorId, from, orderType);

      await t.run((ctx) => transition(ctx, orderId, to, actor));

      expect(await counts()).toEqual([4 + added]);
    },
  );

  test("listPublic puts more completed orders first", async () => {
    const { t, addCreator } = await withProfiles();
    // The older profile has more orders, so newest-first alone would fail.
    await addCreator("Twelve", 12);
    await addCreator("Three", 3);

    const { creators } = await t.query(api.creators.listPublic, { page: 0 });

    expect(creators.map((creator) => creator.displayName)).toEqual([
      "Twelve",
      "Three",
    ]);
    expect(creators[0].completedOrders).toBe(12);
  });

  test("backfillCompletedOrders gives the same counts when run twice", async () => {
    const { t, addCreator, addOrder, counts } = await withProfiles();
    const rima = await addCreator("Rima", 99);
    const sadia = await addCreator("Sadia");
    await addOrder(rima, "completed");
    await addOrder(rima, "paid_out", "deliver_to_brand");
    await addOrder(rima, "removed_early");
    await addOrder(sadia, "refunded");
    await addOrder(sadia, "in_progress");

    await t.mutation(internal.creators.backfillCompletedOrders, {});
    expect(await counts()).toEqual([2, 0]);

    await t.mutation(internal.creators.backfillCompletedOrders, {});
    expect(await counts()).toEqual([2, 0]);
  });
});

describe("step clocks (Timers 01)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // convex-test may move its clock forward a few ms between commits.
  function expectNear(actual: number | undefined, expected: number) {
    expect(actual).toBeGreaterThanOrEqual(expected);
    expect(actual).toBeLessThan(expected + 100);
  }

  test("revision and post steps set and clear stepDueAt", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const now = Date.now();
    const { move, order } = await createOrder({ status: "draft_submitted" });

    await move("revision_requested", "brand");
    expectNear((await order())?.stepDueAt, now + REVISION_DUE_HOURS * HOUR_MS);

    await move("draft_submitted", "creator");
    expect((await order())?.stepDueAt).toBeUndefined();

    await move("draft_approved", "brand");
    expectNear((await order())?.stepDueAt, now + POST_DUE_HOURS * HOUR_MS);

    await move("posted", "creator");
    expect((await order())?.stepDueAt).toBeUndefined();
  });

  async function notifications(
    t: Awaited<ReturnType<typeof createOrder>>["t"],
  ) {
    return t.run((ctx) => ctx.db.query("notifications").collect());
  }

  test("the timer warns both sides once the step is late", async () => {
    const { t, orderId, brandId, creatorId, move, order } = await createOrder({
      status: "draft_submitted",
    });
    await move("revision_requested", "brand");
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { stepDueAt: Date.now() - 1 }),
    );

    await t.mutation(internal.orderTimers.warnStepOverdue, { orderId });

    expect((await order())?.stepOverdue).toBe(true);
    const warned = (await notifications(t)).filter(
      (item) => item.kind === "step_overdue",
    );
    expect(warned.map((item) => item.userId).sort()).toEqual(
      [brandId, creatorId].sort(),
    );
    expect(warned[0]?.status).toBe("revision_requested");

    // A second run does not warn again.
    await t.mutation(internal.orderTimers.warnStepOverdue, { orderId });
    expect(
      (await notifications(t)).filter((item) => item.kind === "step_overdue"),
    ).toHaveLength(2);
  });

  test.each<[string, OrderStatus | "later"]>([
    ["after the creator acted", "draft_submitted"],
    ["during a dispute", "disputed"],
    ["when the due time moved later", "later"],
  ])("the timer does nothing %s", async (_name, next) => {
    const { t, orderId, move, order } = await createOrder({
      status: "draft_submitted",
    });
    await move("revision_requested", "brand");
    if (next === "later") {
      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { stepDueAt: Date.now() + HOUR_MS }),
      );
    } else {
      await move(next, next === "disputed" ? "brand" : "creator");
    }

    await t.mutation(internal.orderTimers.warnStepOverdue, { orderId });

    expect((await order())?.stepOverdue).toBeUndefined();
    expect(
      (await notifications(t)).filter((item) => item.kind === "step_overdue"),
    ).toEqual([]);
  });

  test.each<OrderStatus>(["revision_requested", "draft_approved"])(
    "cancelOverdue from %s works only after the warning, for the own brand",
    async (status) => {
      const { t, orderId, brandId, totals, order } = await createOrder({
        status,
      });
      const brand = await asUser(t, brandId);

      await expect(
        brand.mutation(api.orders.cancelOverdue, { orderId }),
      ).rejects.toThrow("only be cancelled once it is late");

      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { stepOverdue: true }),
      );
      const otherBrandId = await t.run((ctx) =>
        ctx.db.insert("users", { role: "brand" }),
      );
      await expect(
        (await asUser(t, otherBrandId))
          .mutation(api.orders.cancelOverdue, { orderId }),
      ).rejects.toThrow("Order not found.");

      await brand.mutation(api.orders.cancelOverdue, { orderId });

      expect((await order())?.status).toBe("cancelled");
      expect(await totals()).toMatchObject({ refunded: 1000, remaining: 0 });
    },
  );

  test.each<OrderStatus>(["revision_requested", "draft_approved"])(
    "%s to cancelled needs stepOverdue and the brand",
    async (status) => {
      await expectRejected({ status }, "cancelled", "brand");

      for (const actor of ACTORS) {
        const { move, order } = await createOrder({ status, stepOverdue: true });
        if (actor === "brand") {
          await move("cancelled", actor);
          expect((await order())?.status).toBe("cancelled");
        } else {
          await expect(move("cancelled", actor)).rejects.toThrow(
            `This order can't move from ${status} to cancelled.`,
          );
        }
      }
    },
  );
});
