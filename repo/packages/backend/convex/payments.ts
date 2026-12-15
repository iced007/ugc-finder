import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { getAuthUserId } from "./lib/auth";
import { requireRole } from "./lib/roles";
import {
  initSession,
  sslcommerzConfigured,
  validatePayment,
} from "./lib/sslcommerz";
import { holdOrder } from "./orders";

/**
 * The caller's own `awaiting_payment` order with the customer details
 * SSLCommerz needs; throws for anyone else or a missing detail.
 */
export const getCheckoutOrder = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const user = await requireRole(ctx, ["brand"]);
    const order = await ctx.db.get("orders", orderId);

    if (order?.brandId !== user._id) {
      throw new ConvexError("Order not found.");
    }

    if (order.status !== "awaiting_payment") {
      throw new ConvexError("This order is not waiting for payment.");
    }

    const profile = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!user.email) {
      throw new ConvexError("Add an email to your account before paying.");
    }

    if (profile === null || !profile.contactPhone) {
      throw new ConvexError(
        "Add your contact phone in your brand profile before paying.",
      );
    }

    return {
      brandId: user._id,
      amount: order.price,
      customerName: profile.businessName,
      customerEmail: user.email,
      customerPhone: profile.contactPhone,
    };
  },
});

/** Records a new `pending` payment for the order. */
export const insertPending = internalMutation({
  args: {
    orderId: v.id("orders"),
    brandId: v.id("users"),
    tranId: v.string(),
    amount: v.number(),
  },
  handler: async (ctx, { orderId, brandId, tranId, amount }) => {
    const existing = await ctx.db
      .query("payments")
      .withIndex("by_tranId", (q) => q.eq("tranId", tranId))
      .first();

    if (existing !== null) {
      throw new Error("Duplicate tranId.");
    }

    const now = Date.now();
    await ctx.db.insert("payments", {
      orderId,
      brandId,
      tranId,
      amount,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  },
});

async function paymentByTranId(ctx: QueryCtx, tranId: string) {
  return await ctx.db
    .query("payments")
    .withIndex("by_tranId", (q) => q.eq("tranId", tranId))
    .first();
}

/**
 * The status of the newest payment on the signed-in brand's own order, or null
 * for anyone else, a malformed ID or an order with no payment yet.
 */
export const latestForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);
    const order = await ctx.db.get("orders", orderId);

    if (user?.role !== "brand" || order?.brandId !== userId) {
      return null;
    }

    const payment = await ctx.db
      .query("payments")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .order("desc")
      .first();

    return payment === null ? null : { status: payment.status };
  },
});

/** The order a payment belongs to, or null for an unknown `tranId`. */
export const orderIdForTran = internalQuery({
  args: { tranId: v.string() },
  handler: async (ctx, { tranId }) =>
    (await paymentByTranId(ctx, tranId))?.orderId ?? null,
});

/**
 * Marks a still-`pending` payment `failed` or `cancelled` (a session that never
 * started, or an unverified browser post). Any other status is left alone.
 */
export const markClosed = internalMutation({
  args: {
    tranId: v.string(),
    status: v.union(v.literal("failed"), v.literal("cancelled")),
  },
  handler: async (ctx, { tranId, status }) => {
    const payment = await paymentByTranId(ctx, tranId);

    if (payment?.status === "pending") {
      await ctx.db.patch("payments", payment._id, {
        status,
        updatedAt: Date.now(),
      });
    }
  },
});

// Statuses a validation result never changes.
const SETTLED: readonly Doc<"payments">["status"][] = [
  "paid",
  "review",
  "needs_refund",
];

/**
 * Applies a validation API result to our payment `tranId`. Only `VALID` or
 * `VALIDATED` for our `tran_id`, in `BDT`, for exactly `order.price` can hold
 * the order; risky payments become `review` and payments for an order that is
 * no longer `awaiting_payment` become `needs_refund`. Safe to call twice.
 * Returns the payment's status afterwards, or null for an unknown `tranId`.
 */
export const applyValidation = internalMutation({
  args: {
    tranId: v.string(),
    status: v.optional(v.string()),
    resultTranId: v.optional(v.string()),
    currencyType: v.optional(v.string()),
    amount: v.optional(v.string()),
    riskLevel: v.optional(v.string()),
    valId: v.optional(v.string()),
    bankTranId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const payment = await paymentByTranId(ctx, args.tranId);

    if (payment === null) {
      return null;
    }

    if (SETTLED.includes(payment.status)) {
      return payment.status;
    }

    const order = await ctx.db.get("orders", payment.orderId);
    const details = {
      valId: args.valId,
      bankTranId: args.bankTranId,
      riskLevel: args.riskLevel,
      updatedAt: Date.now(),
    };
    const valid =
      order !== null &&
      (args.status === "VALID" || args.status === "VALIDATED") &&
      args.resultTranId === payment.tranId &&
      args.currencyType === "BDT" &&
      args.amount !== undefined &&
      Number(args.amount) === order.price;

    let status: Doc<"payments">["status"];

    if (!valid) {
      status = "failed";
    } else if (args.riskLevel === "1") {
      status = "review";
    } else if (order.status !== "awaiting_payment") {
      status = "needs_refund";
    } else {
      await holdOrder(ctx, order._id, "system");
      status = "paid";
    }

    await ctx.db.patch("payments", payment._id, { status, ...details });
    return status;
  },
});

/**
 * Checks a payment with the SSLCommerz validation API and applies the result.
 * Callbacks call this; they never mark a payment paid themselves.
 */
export const confirm = internalAction({
  args: { tranId: v.string(), valId: v.string() },
  handler: async (ctx, { tranId, valId }): Promise<string | null> => {
    const result = await validatePayment(valId);
    const text = (key: string) => {
      const value = result[key];
      return typeof value === "string" || typeof value === "number"
        ? String(value)
        : undefined;
    };

    return await ctx.runMutation(internal.payments.applyValidation, {
      tranId,
      status: text("status"),
      resultTranId: text("tran_id"),
      currencyType: text("currency_type"),
      amount: text("amount"),
      riskLevel: text("risk_level"),
      valId: text("val_id") ?? valId,
      bankTranId: text("bank_tran_id"),
    });
  },
});

/**
 * Starts an SSLCommerz sandbox checkout for the signed-in brand's unpaid order
 * and returns the gateway page URL to send the brand to.
 */
export const startCheckout = action({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }): Promise<{ url: string }> => {
    const order = await ctx.runQuery(internal.payments.getCheckoutOrder, {
      orderId,
    });

    if (!sslcommerzConfigured()) {
      throw new ConvexError("Checkout is not set up");
    }

    const tranId = `J${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;

    await ctx.runMutation(internal.payments.insertPending, {
      orderId,
      brandId: order.brandId,
      tranId,
      amount: order.amount,
    });

    try {
      const url = await initSession({
        tranId,
        amount: order.amount,
        orderId,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      });
      return { url };
    } catch (error) {
      console.error("SSLCommerz session failed", tranId, error);
      await ctx.runMutation(internal.payments.markClosed, {
        tranId,
        status: "failed",
      });
      throw new ConvexError(
        "Could not start the payment. Please try again in a moment.",
      );
    }
  },
});
