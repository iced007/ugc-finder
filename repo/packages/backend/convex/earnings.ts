import { getAuthUserId } from "./lib/auth";

import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { ledgerTotals } from "./lib/ledger";
import { splitPayout } from "./lib/orderRules";
import { isOpenStatus } from "./orderMachine";

/**
 * The next dated payment of a direct-hire order, or null: campaign orders are
 * paid day by day, and a waiting report stops the money.
 */
async function nextPayment(ctx: QueryCtx, order: Doc<"orders">) {
  if (order.payModel !== undefined) {
    return null;
  }

  if (order.status !== "posted" && order.status !== "live_period") {
    return null;
  }

  const split = splitPayout(order.price, order.platformFee);
  const post = await ctx.db
    .query("posts")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .first();

  // A waiting brand report stops both payments until an admin decides.
  if (post?.removalStatus === "pending") {
    return null;
  }
  if (order.status === "posted") {
    return order.autoApproveAt === undefined
      ? null
      : {
          amount: split.upfrontRelease,
          at: order.autoApproveAt,
          part: "upfront" as const,
        };
  }

  return post?.liveUntil === undefined
    ? null
    : {
        amount: split.finalRelease,
        at: post.liveUntil,
        part: "final" as const,
      };
}

/**
 * What the signed-in creator has been paid and what is still held in escrow for
 * them, in total and for each order with either, newest order first. Null for
 * anyone else.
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

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .order("desc")
      .collect();

    const rows = await Promise.all(
      orders.map(async (order) => {
        const payout = order.price - order.platformFee;
        const { held, released: paid } = await ledgerTotals(ctx, order._id);
        // A closed order pays nothing more, whatever it once held. For a
        // campaign order this is "up to": the most it can still earn.
        const isCampaign = order.payModel !== undefined;
        const pending =
          isOpenStatus(order.status) && held > 0 ? payout - paid : 0;

        if (paid === 0 && pending === 0) {
          return null;
        }

        const brief = await ctx.db.get("briefs", order.briefId);
        const brand = await ctx.db
          .query("brandProfiles")
          .withIndex("by_user", (q) => q.eq("userId", order.brandId))
          .unique();

        return {
          _id: order._id,
          title: brief?.title ?? "",
          businessName:
            brand?.businessName ?? (await missingName(ctx, order.brandId)),
          status: order.status,
          orderType: order.orderType,
          payout,
          paid,
          pending,
          isCampaign,
          next: pending > 0 ? await nextPayment(ctx, order) : null,
        };
      }),
    );
    const earned = rows.filter((row) => row !== null);

    return {
      paid: earned.reduce((total, row) => total + row.paid, 0),
      pending: earned.reduce((total, row) => total + row.pending, 0),
      orders: earned,
    };
  },
});
