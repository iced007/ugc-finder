import { getAuthUserId } from "@convex-dev/auth/server";

import { query } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { ledgerTotals } from "./lib/ledger";
import { isOpenStatus } from "./orderMachine";

/**
 * What the signed-in creator has been paid and what is still held in escrow for
 * them, in total and for each order with either, newest order first. Null for
 * anyone else.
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
          payout,
          paid,
          pending,
          isCampaign,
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
