import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { PAYOUT_DUE_DAYS, WITHDRAW_MIN_TAKA } from "./lib/config";
import { normalizeBdPhone } from "./lib/couriers";
import { ledgerTotals } from "./lib/ledger";
import { requireRole } from "./lib/roles";
import { payoutMethod } from "./schema";

const HISTORY_SIZE = 20;

/** 01712345678 as 01•••••••78: the full number never leaves the server. */
function maskNumber(number: string) {
  return `${number.slice(0, 2)}${"•".repeat(number.length - 4)}${number.slice(-2)}`;
}

function profileOf(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

// Everything released to the creator, over all their orders, minus what they
// have withdrawn or asked to withdraw. A rejected request gives its amount
// back. Fees and refunds never count. See tech-stack.md section 7,
// "Wallet".
async function walletBalance(ctx: QueryCtx, creatorId: Id<"users">) {
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_creator", (q) => q.eq("creatorId", creatorId))
    .collect();
  const totals = await Promise.all(
    orders.map((order) => ledgerTotals(ctx, order._id)),
  );
  const released = totals.reduce((sum, total) => sum + total.released, 0);
  const withdrawals = await ctx.db
    .query("withdrawals")
    .withIndex("by_creator", (q) => q.eq("creatorId", creatorId))
    .collect();
  const withdrawn = withdrawals.reduce(
    (sum, row) => (row.status === "rejected" ? sum : sum + row.amount),
    0,
  );

  return released - withdrawn;
}

/**
 * The signed-in creator's wallet: balance, whether it can be withdrawn, how
 * much is still to go before it can, the payout method with the number
 * masked, and the last withdrawals, newest first. Null for anyone else.
 */
export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "creator") {
      return null;
    }

    const balance = await walletBalance(ctx, userId);
    const profile = await profileOf(ctx, userId);
    const withdrawals = await ctx.db
      .query("withdrawals")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .order("desc")
      .take(HISTORY_SIZE);

    return {
      balance,
      minimum: WITHDRAW_MIN_TAKA,
      payoutDueDays: PAYOUT_DUE_DAYS,
      canWithdraw: balance >= WITHDRAW_MIN_TAKA,
      toGo: Math.max(0, WITHDRAW_MIN_TAKA - balance),
      hasProfile: profile !== null,
      payout:
        profile?.payoutMethod && profile.payoutNumber
          ? {
              method: profile.payoutMethod,
              maskedNumber: maskNumber(profile.payoutNumber),
            }
          : null,
      withdrawals: withdrawals.map(
        ({ _id, amount, status, createdAt, reference, rejectNote }) => ({
          _id,
          amount,
          status,
          createdAt,
          reference: status === "paid" ? reference : undefined,
          rejectNote: status === "rejected" ? rejectNote : undefined,
        }),
      ),
    };
  },
});

/** Saves the creator's bKash, Nagad or Rocket number for withdrawals. */
export const setPayout = mutation({
  args: { method: payoutMethod, number: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["creator"]);
    const profile = await profileOf(ctx, user._id);

    if (profile === null) {
      throw new ConvexError("Save your creator profile first.");
    }

    const number = normalizeBdPhone(args.number);
    if (number === null) {
      throw new ConvexError(
        "Enter a Bangladesh mobile number, for example 01712345678.",
      );
    }

    await ctx.db.patch(profile._id, {
      payoutMethod: args.method,
      payoutNumber: number,
    });
    return null;
  },
});

/**
 * Asks to withdraw the creator's whole balance. An admin pays it by hand and
 * marks it paid or rejected (W.1); only one request may be open at a time.
 */
export const withdraw = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const user = await requireRole(ctx, ["creator"]);
    const open = await ctx.db
      .query("withdrawals")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .filter((q) => q.eq(q.field("status"), "requested"))
      .first();

    if (open !== null) {
      throw new ConvexError(
        "You already have a withdrawal waiting to be paid.",
      );
    }

    const balance = await walletBalance(ctx, user._id);

    if (balance < WITHDRAW_MIN_TAKA) {
      throw new ConvexError(
        `You can withdraw from ৳${WITHDRAW_MIN_TAKA.toLocaleString("en-US")}`,
      );
    }

    const profile = await profileOf(ctx, user._id);

    if (!profile?.payoutMethod || !profile.payoutNumber) {
      throw new ConvexError(
        "Add a bKash, Nagad or Rocket number before withdrawing.",
      );
    }

    await ctx.db.insert("withdrawals", {
      creatorId: user._id,
      amount: balance,
      status: "requested",
      createdAt: Date.now(),
      payoutMethod: profile.payoutMethod,
      payoutNumber: profile.payoutNumber,
    });

    return balance;
  },
});
