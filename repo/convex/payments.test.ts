/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);
const TRAN_ID = "J0123456789abcdef01234567";

async function setup(orderStatus: Doc<"orders">["status"] = "awaiting_payment") {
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
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      price: 1000,
      platformFee: 200,
      status: orderStatus,
      revisionsUsed: 0,
    });
    await ctx.db.insert("payments", {
      orderId,
      brandId,
      tranId: TRAN_ID,
      amount: 1000,
      status: "pending",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return orderId;
  });

  return {
    t,
    apply: (overrides: Record<string, string> = {}) =>
      t.mutation(internal.payments.applyValidation, {
        tranId: TRAN_ID,
        status: "VALID",
        resultTranId: TRAN_ID,
        currencyType: "BDT",
        amount: "1000.00",
        riskLevel: "0",
        valId: "val123",
        bankTranId: "bank123",
        ...overrides,
      }),
    order: () => t.run((ctx) => ctx.db.get("orders", orderId)),
    payment: () =>
      t.run((ctx) =>
        ctx.db
          .query("payments")
          .withIndex("by_tranId", (q) => q.eq("tranId", TRAN_ID))
          .unique(),
      ),
    holds: () =>
      t.run(async (ctx) =>
        (
          await ctx.db
            .query("ledgerEntries")
            .withIndex("by_order", (q) => q.eq("orderId", orderId))
            .collect()
        ).filter((entry) => entry.type === "hold"),
      ),
  };
}

describe("applyValidation", () => {
  test("a valid payment holds the order and marks it paid", async () => {
    const { apply, order, payment, holds } = await setup();

    expect(await apply()).toBe("paid");

    const held = await order();
    expect(held?.status).toBe("paid_in_escrow");
    expect(held?.acceptDeadline).toBeGreaterThan(Date.now());
    expect(await holds()).toHaveLength(1);
    expect((await holds())[0].amount).toBe(1000);
    expect(await payment()).toMatchObject({
      status: "paid",
      valId: "val123",
      bankTranId: "bank123",
    });
  });

  test("called twice, the order is held once", async () => {
    const { apply, order, holds } = await setup();

    await apply();
    expect(await apply({ valId: "other" })).toBe("paid");

    expect((await order())?.status).toBe("paid_in_escrow");
    expect(await holds()).toHaveLength(1);
  });

  test.each([
    ["amount", { amount: "999.00" }],
    ["currency", { currencyType: "USD" }],
    ["tran_id", { resultTranId: "Jsomeoneelse" }],
    ["status", { status: "INVALID_TRANSACTION" }],
  ])("a wrong %s marks it failed and leaves the order", async (_, bad) => {
    const { apply, order, payment, holds } = await setup();

    expect(await apply(bad)).toBe("failed");

    expect((await order())?.status).toBe("awaiting_payment");
    expect(await holds()).toHaveLength(0);
    expect((await payment())?.status).toBe("failed");
  });

  test("a risky payment goes to review and leaves the order", async () => {
    const { apply, order, payment, holds } = await setup();

    expect(await apply({ riskLevel: "1" })).toBe("review");

    expect((await order())?.status).toBe("awaiting_payment");
    expect(await holds()).toHaveLength(0);
    expect(await payment()).toMatchObject({ status: "review", riskLevel: "1" });
  });

  test("a payment for a cancelled order needs a refund", async () => {
    const { apply, order, payment, holds } = await setup("cancelled");

    expect(await apply()).toBe("needs_refund");

    expect((await order())?.status).toBe("cancelled");
    expect(await holds()).toHaveLength(0);
    expect((await payment())?.status).toBe("needs_refund");
  });

  test("a valid payment wins over an earlier cancelled mark", async () => {
    const { t, apply, order } = await setup();

    await t.mutation(internal.payments.markClosed, {
      tranId: TRAN_ID,
      status: "cancelled",
    });
    expect(await apply()).toBe("paid");
    expect((await order())?.status).toBe("paid_in_escrow");
  });
});

describe("markClosed", () => {
  test("does not change a paid payment", async () => {
    const { t, apply, payment } = await setup();

    await apply();
    await t.mutation(internal.payments.markClosed, {
      tranId: TRAN_ID,
      status: "failed",
    });

    expect((await payment())?.status).toBe("paid");
  });

  test("closes a pending payment", async () => {
    const { t, payment } = await setup();

    await t.mutation(internal.payments.markClosed, {
      tranId: TRAN_ID,
      status: "cancelled",
    });

    expect((await payment())?.status).toBe("cancelled");
  });
});
