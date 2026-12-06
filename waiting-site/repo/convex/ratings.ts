import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { ORDER_TEXT_MAX_CHARS, RATING_MAX, RATING_MIN } from "./lib/config";
import { requireRole } from "./lib/roles";
import { rebuildTrackRecord } from "./lib/trackRecord";

const isFinished = (order: Doc<"orders">) =>
  order.status === "completed" || order.status === "paid_out";

/** The brand rates its own finished order, once. */
export const rate = mutation({
  args: {
    orderId: v.id("orders"),
    stars: v.number(),
    comment: v.optional(v.string()),
  },
  handler: async (ctx, { orderId, stars, comment }) => {
    const user = await requireRole(ctx, ["brand"]);
    const order = await ctx.db.get("orders", orderId);

    if (order === null || order.brandId !== user._id) {
      throw new ConvexError("Order not found.");
    }

    if (!isFinished(order)) {
      throw new ConvexError("You can rate an order once it is finished.");
    }

    if (!Number.isInteger(stars) || stars < RATING_MIN || stars > RATING_MAX) {
      throw new ConvexError(
        `Choose from ${RATING_MIN} to ${RATING_MAX} whole stars.`,
      );
    }

    const text = comment?.trim() ?? "";

    if (text.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `Keep your comment under ${ORDER_TEXT_MAX_CHARS} characters.`,
      );
    }

    const existing = await ctx.db
      .query("ratings")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .first();

    if (existing !== null) {
      throw new ConvexError("You already rated this order.");
    }

    await ctx.db.insert("ratings", {
      orderId,
      brandId: order.brandId,
      creatorId: order.creatorId,
      stars,
      ...(text === "" ? {} : { comment: text }),
      createdAt: Date.now(),
    });
    await rebuildTrackRecord(ctx, order.creatorId);
  },
});

/**
 * The order's rating, and whether the caller can add one. For the order's
 * brand or creator only; null for anyone else.
 */
export const getForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId<"users">(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const order = await ctx.db.get("orders", orderId);

    if (
      order === null ||
      (order.brandId !== userId && order.creatorId !== userId)
    ) {
      return null;
    }

    const rating = await ctx.db
      .query("ratings")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .first();

    return {
      canRate: rating === null && order.brandId === userId && isFinished(order),
      rating:
        rating === null
          ? null
          : {
              stars: rating.stars,
              comment: rating.comment ?? null,
              createdAt: rating.createdAt,
            },
    };
  },
});

/** Rebuilds every creator's track record. Run once per deployment after 7.5a. */
export const backfill = internalMutation({
  args: {},
  handler: async (ctx) => {
    const profiles = await ctx.db.query("creatorProfiles").collect();

    for (const profile of profiles) {
      await rebuildTrackRecord(ctx, profile.userId);
    }

    return profiles.length;
  },
});
