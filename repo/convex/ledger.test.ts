/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import type { Doc } from "./_generated/dataModel";
import { addEntry, ledgerTotals } from "./lib/ledger";
import { platformFeeFor, splitPayout } from "./lib/orderRules";
import { type OrderActor, type OrderStatus, transition } from "./orderMachine";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function createOrder(
  price: number,
  orderType: Doc<"orders">["orderType"] = "post_on_page",
) {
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
      productType: "none",
    });
    return await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType,
      price,
      platformFee: platformFeeFor(price),
      status: "awaiting_payment",
      revisionsUsed: 0,
    });
  });

  return {
    t,
    orderId,
    move: async (...steps: [OrderStatus, OrderActor][]) => {
      for (const [to, actor] of steps) {
        await t.run((ctx) => transition(ctx, orderId, to, actor));
      }
    },
    totals: () => t.run((ctx) => ledgerTotals(ctx, orderId)),
    entries: () =>
      t.run(async (ctx) =>
        (
          await ctx.db
            .query("ledgerEntries")
            .withIndex("by_order", (q) => q.eq("orderId", orderId))
            .collect()
        ).map(({ type, amount }) => ({ type, amount })),
      ),
  };
}

const TO_POSTED: [OrderStatus, OrderActor][] = [
  ["paid_in_escrow", "brand"],
  ["in_progress", "creator"],
  ["draft_submitted", "creator"],
  ["draft_approved", "brand"],
  ["posted", "creator"],
];

describe("fee and split helpers", () => {
  test("splits ৳999 so the four parts add up to the price", () => {
    expect(platformFeeFor(999)).toBe(200);
    const split = splitPayout(999, 200);

    expect(split).toEqual({
      upfrontRelease: 399,
      upfrontFee: 100,
      finalRelease: 400,
      finalFee: 100,
    });
    expect(
      split.upfrontRelease +
        split.upfrontFee +
        split.finalRelease +
        split.finalFee,
    ).toBe(999);
  });
});

describe("ledger effects", () => {
  test("post_on_page at ৳1000 holds, releases in two parts and ends at 0", async () => {
    const { move, totals, entries } = await createOrder(1000);

    await move(["paid_in_escrow", "brand"]);
    expect(await entries()).toEqual([{ type: "hold", amount: 1000 }]);

    await move(...TO_POSTED.slice(1), ["live_period", "system"]);
    expect((await entries()).slice(1)).toEqual([
      { type: "release", amount: 400 },
      { type: "fee", amount: 100 },
    ]);

    await move(["completed", "system"]);
    expect((await entries()).slice(3)).toEqual([
      { type: "release", amount: 400 },
      { type: "fee", amount: 100 },
    ]);
    expect(await totals()).toEqual({
      held: 1000,
      released: 800,
      fees: 200,
      refunded: 0,
      remaining: 0,
    });
  });

  test("post_on_page at ৳999 releases 399 + 100, then 400 + 100", async () => {
    const { move, totals, entries } = await createOrder(999);

    await move(
      ...TO_POSTED,
      ["live_period", "system"],
      ["completed", "system"],
    );

    expect(await entries()).toEqual([
      { type: "hold", amount: 999 },
      { type: "release", amount: 399 },
      { type: "fee", amount: 100 },
      { type: "release", amount: 400 },
      { type: "fee", amount: 100 },
    ]);
    expect((await totals()).remaining).toBe(0);
  });

  test("deliver_to_brand at ৳1000 pays out 800 and fees 200", async () => {
    const { move, totals, entries } = await createOrder(
      1000,
      "deliver_to_brand",
    );

    await move(
      ["paid_in_escrow", "brand"],
      ["in_progress", "creator"],
      ["delivered", "creator"],
      ["approved", "brand"],
    );
    expect(await entries()).toEqual([{ type: "hold", amount: 1000 }]);

    await move(["paid_out", "system"]);
    expect((await entries()).slice(1)).toEqual([
      { type: "release", amount: 800 },
      { type: "fee", amount: 200 },
    ]);
    expect((await totals()).remaining).toBe(0);
  });

  test("declined after payment refunds the full 1000", async () => {
    const { move, totals, entries } = await createOrder(1000);

    await move(["paid_in_escrow", "brand"], ["declined", "creator"]);

    expect(await entries()).toEqual([
      { type: "hold", amount: 1000 },
      { type: "refund", amount: 1000 },
    ]);
    expect((await totals()).remaining).toBe(0);
  });

  test("removed_early after the upfront release refunds the other 500", async () => {
    const { move, totals, entries } = await createOrder(1000);

    await move(
      ...TO_POSTED,
      ["live_period", "system"],
      ["removed_early", "admin"],
    );

    expect((await entries()).slice(3)).toEqual([
      { type: "refund", amount: 500 },
    ]);
    expect(await totals()).toMatchObject({ refunded: 500, remaining: 0 });
  });

  test("cancelled from awaiting_payment writes no entry", async () => {
    const { move, entries } = await createOrder(1000);

    await move(["cancelled", "brand"]);

    expect(await entries()).toEqual([]);
  });
});

describe("addEntry", () => {
  test("rejects a second hold", async () => {
    const { t, orderId, move, entries } = await createOrder(1000);
    await move(["paid_in_escrow", "brand"]);

    await expect(
      t.run((ctx) => addEntry(ctx, orderId, "hold", 1000)),
    ).rejects.toThrow("This order already has a hold.");
    expect(await entries()).toEqual([{ type: "hold", amount: 1000 }]);
  });

  test.each(["release", "fee", "refund"] as const)(
    "rejects a %s larger than remaining",
    async (type) => {
      const { t, orderId, move, entries } = await createOrder(1000);

      await expect(
        t.run((ctx) => addEntry(ctx, orderId, type, 1)),
      ).rejects.toThrow("This entry is more than the order still holds.");

      await move(["paid_in_escrow", "brand"]);
      await t.run((ctx) => addEntry(ctx, orderId, "release", 600));
      await expect(
        t.run((ctx) => addEntry(ctx, orderId, type, 401)),
      ).rejects.toThrow("This entry is more than the order still holds.");

      await t.run((ctx) => addEntry(ctx, orderId, type, 400));
      expect(await entries()).toHaveLength(3);
    },
  );

  test("skips a zero amount", async () => {
    const { t, orderId, entries } = await createOrder(1000);

    await t.run((ctx) => addEntry(ctx, orderId, "refund", 0));

    expect(await entries()).toEqual([]);
  });

  test("a failed move rolls back its status change", async () => {
    const { t, orderId, move } = await createOrder(1000);
    await move(...TO_POSTED);
    await t.run((ctx) => addEntry(ctx, orderId, "refund", 1000));

    await expect(move(["live_period", "system"])).rejects.toThrow(
      "This entry is more than the order still holds.",
    );
    const order = await t.run((ctx) => ctx.db.get("orders", orderId));
    expect(order?.status).toBe("posted");
  });
});
