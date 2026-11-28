import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { PLATFORM_FEE_PERCENT } from "./lib/config";
import { requireRole } from "./lib/roles";
import { isOpenStatus, transition } from "./orderMachine";
import schema from "./schema";

export const create = mutation({
  args: {
    briefId: v.id("briefs"),
    profileId: v.id("creatorProfiles"),
    orderType: schema.tables.orders.validator.fields.orderType,
  },
  handler: async (ctx, { briefId, profileId, orderType }) => {
    const user = await requireRole(ctx, ["brand"]);
    const brief = await ctx.db.get("briefs", briefId);

    if (brief?.brandId !== user._id) {
      throw new Error("Brief not found.");
    }

    const profile = await ctx.db.get("creatorProfiles", profileId);

    if (profile === null || !profile.approvedByAdmin) {
      throw new Error("This creator is not available.");
    }

    const existing = await ctx.db
      .query("orders")
      .withIndex("by_brief", (q) => q.eq("briefId", briefId))
      .collect();

    if (
      existing.some(
        (order) =>
          order.creatorId === profile.userId && isOpenStatus(order.status),
      )
    ) {
      throw new Error("You already sent this brief to this creator.");
    }

    const price = profile.pricePerVideo;
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId: user._id,
      creatorId: profile.userId,
      orderType,
      price,
      platformFee: Math.round((price * PLATFORM_FEE_PERCENT) / 100),
      status: "draft",
      revisionsUsed: 0,
    });
    await transition(ctx, orderId, "awaiting_payment", "brand");

    return orderId;
  },
});

/** Orders for one of the signed-in brand's briefs, or null if not theirs. */
export const listForBrief = query({
  args: { briefId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId<"users">(ctx);
    const briefId = ctx.db.normalizeId("briefs", args.briefId);

    if (userId === null || briefId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);
    const brief = await ctx.db.get("briefs", briefId);

    if (user?.role !== "brand" || brief?.brandId !== userId) {
      return null;
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_brief", (q) => q.eq("briefId", briefId))
      .collect();

    return await Promise.all(
      orders.map(async (order) => {
        const profile = await ctx.db
          .query("creatorProfiles")
          .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
          .unique();

        return {
          _id: order._id,
          orderType: order.orderType,
          price: order.price,
          platformFee: order.platformFee,
          status: order.status,
          displayName: profile?.displayName ?? "",
        };
      }),
    );
  },
});

/** Orders sent to the signed-in creator, newest first, or null if not a creator. */
export const listForCreator = query({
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

    const items = await Promise.all(
      orders
        .filter((order) => order.status !== "draft")
        .map(async (order) => {
          const brief = await ctx.db.get("briefs", order.briefId);

          if (brief === null) {
            return null;
          }

          const brand = await ctx.db
            .query("brandProfiles")
            .withIndex("by_user", (q) => q.eq("userId", order.brandId))
            .unique();

          return {
            _id: order._id,
            orderType: order.orderType,
            price: order.price,
            status: order.status,
            title: brief.title,
            product: brief.product,
            goals: brief.goals,
            tone: brief.tone,
            requirements: brief.requirements,
            referenceLinks: brief.referenceLinks,
            deadline: brief.deadline,
            productType: brief.productType,
            declaredValue: brief.declaredValue,
            businessName: brand?.businessName ?? "",
          };
        }),
    );

    return items.filter((item) => item !== null);
  },
});
