import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { WITHDRAW_MIN_TAKA } from "./lib/config";
import { ledgerTotals } from "./lib/ledger";
import { requireRole } from "./lib/roles";

const HISTORY_SIZE = 20;

// Everything released to the creator, over all their orders, minus what they
// have withdrawn. Fees and refunds never count. See tech-stack.md section 7,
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
  const withdrawn = withdrawals.reduce((sum, row) => sum + row.amount, 0);

  return released - withdrawn;
}

/**
 * The signed-in creator's wallet: balance, whether it can be withdrawn, how
 * much is still to go before it can, and the last withdrawals, newest first.
 * Null for anyone else.
 */
export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "creator") {
      return null;
    }

    const balance = await walletBalance(ctx, userId);
    const withdrawals = await ctx.db
      .query("withdrawals")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .order("desc")
      .take(HISTORY_SIZE);

    return {
      balance,
      minimum: WITHDRAW_MIN_TAKA,
      canWithdraw: balance >= WITHDRAW_MIN_TAKA,
      toGo: Math.max(0, WITHDRAW_MIN_TAKA - balance),
      withdrawals: withdrawals.map(({ _id, amount, status, createdAt }) => ({
        _id,
        amount,
        status,
        createdAt,
      })),
    };
  },
});

/** Withdraws the creator's whole balance (simulated; no real money moves). */
export const withdraw = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const user = await requireRole(ctx, ["creator"]);
    const balance = await walletBalance(ctx, user._id);

    if (balance < WITHDRAW_MIN_TAKA) {
      throw new Error(
        `You can withdraw from ৳${WITHDRAW_MIN_TAKA.toLocaleString("en-US")}`,
      );
    }

    await ctx.db.insert("withdrawals", {
      creatorId: user._id,
      amount: balance,
      status: "paid",
      createdAt: Date.now(),
    });

    return balance;
  },
});
