import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { ACCEPT_WINDOW_HOURS } from "./lib/config";
import { ledgerTotals } from "./lib/ledger";
import {
  deliveryDeadlineFrom,
  platformFeeFor,
  splitPayout,
} from "./lib/orderRules";
import { orderTurn } from "./lib/orderTurn";
import { requireRole } from "./lib/roles";
import { sslcommerzConfigured } from "./lib/sslcommerz";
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
      throw new ConvexError("Brief not found.");
    }

    const profile = await ctx.db.get("creatorProfiles", profileId);

    if (profile === null || !profile.approvedByAdmin) {
      throw new ConvexError("This creator is not available.");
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
      throw new ConvexError("You already sent this brief to this creator.");
    }

    const price = profile.pricePerVideo;
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId: user._id,
      creatorId: profile.userId,
      orderType,
      price,
      platformFee: platformFeeFor(price),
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
    const userId = await getAuthUserId(ctx);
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
        const finished =
          order.status === "completed" || order.status === "paid_out";
        const rating = finished
          ? await ctx.db
              .query("ratings")
              .withIndex("by_order", (q) => q.eq("orderId", order._id))
              .first()
          : null;

        return {
          _id: order._id,
          orderType: order.orderType,
          price: order.price,
          platformFee: order.platformFee,
          status: order.status,
          displayName:
            profile?.displayName ?? (await missingName(ctx, order.creatorId)),
          // A finished order the brand has not rated yet (7.5c).
          canRate: finished && rating === null,
          handle:
            (await ctx.db.get("users", order.creatorId))?.username ?? null,
          postedAt:
            (
              await ctx.db
                .query("posts")
                .withIndex("by_order", (q) => q.eq("orderId", order._id))
                .first()
            )?.postedAt ?? null,
          // The brand's next move, or null when it is not the brand's turn.
          action:
            orderTurn(order).turn === "brand" ? orderTurn(order).label : null,
        };
      }),
    );
  },
});

/** Orders sent to the signed-in creator, newest first, or null if not a creator. */
export const listForCreator = query({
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
          const open = isOpenStatus(order.status);
          const post = await ctx.db
            .query("posts")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .first();
          // The move that closed the order: when, and who made it.
          const last = open
            ? null
            : await ctx.db
                .query("orderEvents")
                .withIndex("by_order", (q) => q.eq("orderId", order._id))
                .order("desc")
                .first();

          return {
            _id: order._id,
            isCampaign: order.payModel !== undefined,
            open,
            // When the current creator step is due, such as the post link.
            stepDueAt: order.stepDueAt,
            postedAt: post?.postedAt ?? null,
            closed:
              last === null ? null : { at: last.createdAt, by: last.actor },
            orderType: order.orderType,
            price: order.price,
            status: order.status,
            acceptDeadline: order.acceptDeadline,
            title: brief.title,
            product: brief.product,
            goals: brief.goals,
            tone: brief.tone,
            requirements: brief.requirements,
            referenceLinks: brief.referenceLinks,
            deadline: brief.deadline,
            productType: brief.productType,
            declaredValue: brief.declaredValue,
            businessName:
              brand?.businessName ?? (await missingName(ctx, order.brandId)),
          };
        }),
    );

    return items.filter((item) => item !== null);
  },
});

/**
 * One order for the signed-in brand or creator on it, or null for anyone else
 * or a malformed ID. `viewer` says which side the caller is on.
 */
export const getMine = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const order = await ctx.db.get("orders", orderId);
    const viewer =
      order?.brandId === userId
        ? ("brand" as const)
        : order?.creatorId === userId
          ? ("creator" as const)
          : null;

    if (order === null || viewer === null) {
      return null;
    }

    const brief = await ctx.db.get("briefs", order.briefId);

    if (brief === null) {
      return null;
    }

    const creator = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
      .unique();
    const brand = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", order.brandId))
      .unique();

    return {
      viewer,
      _id: order._id,
      orderType: order.orderType,
      price: order.price,
      platformFee: order.platformFee,
      status: order.status,
      acceptDeadline: order.acceptDeadline,
      deliveryDeadline: order.deliveryDeadline,
      stepDueAt: order.stepDueAt,
      stepOverdue: order.stepOverdue === true,
      title: brief.title,
      product: brief.product,
      goals: brief.goals,
      tone: brief.tone,
      requirements: brief.requirements,
      referenceLinks: brief.referenceLinks,
      deadline: brief.deadline,
      productType: brief.productType,
      declaredValue: brief.declaredValue,
      displayName:
        creator?.displayName ?? (await missingName(ctx, order.creatorId)),
      // The creator's profile ID (not a user ID), for creatorPhoto.getUrls.
      creatorProfileId: creator?._id ?? null,
      businessName:
        brand?.businessName ?? (await missingName(ctx, order.brandId)),
    };
  },
});

/**
 * Status history, oldest first, and money totals for the order's brand or
 * creator, or null for anyone else or a malformed ID.
 */
export const getTimeline = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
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

    const events = await ctx.db
      .query("orderEvents")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .collect();

    const post = await ctx.db
      .query("posts")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .first();
    const creator = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
      .unique();

    return {
      _creationTime: order._creationTime,
      viewer:
        order.brandId === userId ? ("brand" as const) : ("creator" as const),
      status: order.status,
      orderType: order.orderType,
      isCampaign: order.payModel !== undefined,
      price: order.price,
      split: splitPayout(order.price, order.platformFee),
      // While posted: when the report window ends and the first part is paid.
      autoApproveAt: order.autoApproveAt ?? null,
      creatorName:
        creator?.displayName ?? (await missingName(ctx, order.creatorId)),
      post:
        post === null
          ? null
          : {
              platform: post.platform,
              postedAt: post.postedAt,
              liveUntil: post.liveUntil ?? null,
              // A waiting report stops the next payment.
              reportWaiting: post.removalStatus === "pending",
            },
      events: events.map(({ to, actor, createdAt }) => ({
        to,
        actor,
        createdAt,
      })),
      money: await ledgerTotals(ctx, orderId),
    };
  },
});

/** The signed-in brand's own order; throws for anyone else. */
async function requireBrandOrder(ctx: MutationCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["brand"]);
  const order = await ctx.db.get("orders", orderId);

  if (order?.brandId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  return order;
}

/**
 * Simulated checkout: holds the full price and starts the accept window.
 * Refused when SSLCommerz is set up, so a deployment with keys cannot skip it.
 */
export const pay = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await requireBrandOrder(ctx, orderId);
    if (sslcommerzConfigured()) {
      throw new ConvexError("Use checkout");
    }
    await holdOrder(ctx, orderId, "brand");
  },
});

/**
 * Moves an `awaiting_payment` order to `paid_in_escrow` (the machine writes the
 * `hold`), sets `acceptDeadline` and schedules the accept-window timer. Callers
 * check who may pay: the brand (simulated `pay`) or `system` (SSLCommerz, P.2).
 */
export async function holdOrder(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  actor: "brand" | "system",
) {
  const acceptDeadline = Date.now() + ACCEPT_WINDOW_HOURS * 60 * 60 * 1000;
  await transition(ctx, orderId, "paid_in_escrow", actor, {
    acceptDeadline,
  });
  await ctx.scheduler.runAt(
    acceptDeadline,
    internal.orderTimers.expireAcceptWindow,
    { orderId },
  );
}

/** Cancels an order before payment. */
export const cancel = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await requireBrandOrder(ctx, orderId);
    await transition(ctx, orderId, "cancelled", "brand");
  },
});

/**
 * Cancels an order whose revision or post step is overdue (after the warning)
 * and refunds what is held in full. See tech-stack.md section 7.
 */
export const cancelOverdue = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await requireBrandOrder(ctx, orderId);

    if (
      (order.status !== "revision_requested" &&
        order.status !== "draft_approved") ||
      order.stepOverdue !== true
    ) {
      throw new ConvexError(
        "This order can only be cancelled once it is late.",
      );
    }

    await transition(ctx, orderId, "cancelled", "brand");
  },
});

/**
 * The paid order sent to the signed-in creator, still inside its accept
 * window; throws otherwise.
 */
async function requireAcceptableOrder(ctx: MutationCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["creator"]);
  const order = await ctx.db.get("orders", orderId);

  if (order?.creatorId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  if (order.status !== "paid_in_escrow") {
    throw new ConvexError("This order is not waiting for you to accept.");
  }

  if (order.acceptDeadline !== undefined && Date.now() > order.acceptDeadline) {
    throw new ConvexError("The accept window has closed.");
  }

  return order;
}

/** The creator accepts a paid order; shipped products wait for the brand. */
export const accept = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await requireAcceptableOrder(ctx, orderId);
    const brief = await ctx.db.get("briefs", order.briefId);

    if (brief === null) {
      throw new ConvexError("Order not found.");
    }

    if (
      brief.productType === "keep" ||
      brief.productType === "return_required"
    ) {
      const profile = await ctx.db
        .query("creatorProfiles")
        .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
        .unique();
      if (!profile?.contactPhone || !profile.shippingAddress) {
        throw new ConvexError(
          "Add your phone and shipping address in your profile before accepting.",
        );
      }
    }

    if (brief.productType === "none" || brief.productType === "reimbursed") {
      const deliveryDeadline = deliveryDeadlineFrom(
        Date.now(),
        brief.draftDays,
      );
      await transition(ctx, orderId, "in_progress", "creator", {
        deliveryDeadline,
      });
      await ctx.scheduler.runAt(
        deliveryDeadline,
        internal.orderTimers.expireDelivery,
        { orderId },
      );
    } else {
      await transition(ctx, orderId, "awaiting_shipment", "creator");
    }
  },
});

/** The creator declines a paid order; the machine refunds the full hold. */
export const decline = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await requireAcceptableOrder(ctx, orderId);
    await transition(ctx, orderId, "declined", "creator");
  },
});
