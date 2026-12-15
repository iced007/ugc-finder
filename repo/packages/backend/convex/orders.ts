import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import {
  ACCEPT_WINDOW_HOURS,
  OFFER_MAX_COUNTERS,
  OFFER_REPLY_HOURS,
  PAY_WINDOW_HOURS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "./lib/config";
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

const HOUR_MS = 60 * 60 * 1000;

const hoursFromNow = (hours: number) => Date.now() + hours * HOUR_MS;

/** A price offer is whole taka within the creator price limits. */
function checkPrice(price: number) {
  if (
    !(
      Number.isInteger(price) &&
      price >= PRICE_MIN_TAKA &&
      price <= PRICE_MAX_TAKA
    )
  ) {
    throw new ConvexError(
      `Price must be a whole number from ${PRICE_MIN_TAKA} to ${PRICE_MAX_TAKA} taka.`,
    );
  }
}

export const create = mutation({
  args: {
    briefId: v.id("briefs"),
    profileId: v.id("creatorProfiles"),
    orderType: schema.tables.orders.validator.fields.orderType,
    // The brand's offer (NP.3). The hire form always sends it; without it the
    // brief's price, then the creator's own price, is offered.
    price: v.optional(v.number()),
  },
  handler: async (ctx, { briefId, profileId, orderType, price: offer }) => {
    const user = await requireRole(ctx, ["brand"]);
    if (offer !== undefined) {
      checkPrice(offer);
    }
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

    const price = offer ?? brief.price ?? profile.pricePerVideo;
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
    const offerExpiresAt = hoursFromNow(OFFER_REPLY_HOURS);
    await transition(ctx, orderId, "offered", "brand", {
      offerBy: "brand",
      offerExpiresAt,
    });
    await ctx.scheduler.runAt(offerExpiresAt, internal.orderTimers.expireOffer, {
      orderId,
    });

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
            ...offerFields(order, "creator"),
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
 * The price offer as one side sees it (NP.3): who made the current offer, when
 * the reply and the payment are due, and the viewer's counters left.
 */
function offerFields(order: Doc<"orders">, viewer: "brand" | "creator") {
  const used =
    viewer === "brand" ? order.brandCounters : order.creatorCounters;

  return {
    offerBy: order.offerBy,
    offerExpiresAt: order.offerExpiresAt,
    agreedAt: order.agreedAt,
    payDeadline: order.payDeadline,
    countersLeft: Math.max(0, OFFER_MAX_COUNTERS - (used ?? 0)),
  };
}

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
      ...offerFields(order, viewer),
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
    const order = await requireBrandOrder(ctx, orderId);
    if (sslcommerzConfigured()) {
      throw new ConvexError("Use checkout");
    }
    if (order.payDeadline !== undefined && Date.now() > order.payDeadline) {
      throw new ConvexError("The time to pay has run out.");
    }
    await holdOrder(ctx, orderId, "brand");
  },
});

/**
 * Moves an `awaiting_payment` order to `paid_in_escrow` (the machine writes the
 * `hold`). An agreed price offer (`agreedAt`) then starts work at once as
 * `system` (NP.3); any other order gets `acceptDeadline` and the accept-window
 * timer. Callers check who may pay: the brand (simulated `pay`) or `system`
 * (SSLCommerz, P.2).
 */
export async function holdOrder(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  actor: "brand" | "system",
) {
  const order = await ctx.db.get("orders", orderId);

  if (order?.agreedAt !== undefined) {
    await transition(ctx, orderId, "paid_in_escrow", actor);
    await startWork(ctx, order, "system");
    return;
  }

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
    await requireShippingDetails(ctx, order);
    await startWork(ctx, order, "creator");
  },
});

/**
 * Throws unless the creator has a phone and shipping address, for a brief
 * whose product is shipped to them.
 */
async function requireShippingDetails(ctx: MutationCtx, order: Doc<"orders">) {
  const brief = await ctx.db.get("briefs", order.briefId);

  if (
    brief?.productType !== "keep" &&
    brief?.productType !== "return_required"
  ) {
    return;
  }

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

/**
 * Starts work on a paid order: `in_progress` with the draft clock, or
 * `awaiting_shipment` when a product is shipped. The creator does this by
 * accepting; `system` does it right after an agreed offer is paid.
 */
async function startWork(
  ctx: MutationCtx,
  order: Doc<"orders">,
  actor: "creator" | "system",
) {
  const orderId = order._id;
  const brief = await ctx.db.get("briefs", order.briefId);

  if (brief === null) {
    throw new ConvexError("Order not found.");
  }

  if (brief.productType === "none" || brief.productType === "reimbursed") {
    const deliveryDeadline = deliveryDeadlineFrom(Date.now(), brief.draftDays);
    await transition(ctx, orderId, "in_progress", actor, {
      deliveryDeadline,
    });
    await ctx.scheduler.runAt(
      deliveryDeadline,
      internal.orderTimers.expireDelivery,
      { orderId },
    );
  } else {
    await transition(ctx, orderId, "awaiting_shipment", actor);
  }
}

/** The creator declines a paid order; the machine refunds the full hold. */
export const decline = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    await requireAcceptableOrder(ctx, orderId);
    await transition(ctx, orderId, "declined", "creator");
  },
});

/**
 * The signed-in brand's or creator's `offered` order, the caller's side, and
 * whether the reply is theirs to make; throws for anyone else, a closed offer
 * or one past `offerExpiresAt`.
 */
async function requireOffer(ctx: MutationCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["brand", "creator"]);
  const order = await ctx.db.get("orders", orderId);
  const side =
    order?.brandId === user._id
      ? ("brand" as const)
      : order?.creatorId === user._id
        ? ("creator" as const)
        : null;

  if (order === null || side === null) {
    throw new ConvexError("Order not found.");
  }
  if (order.status !== "offered") {
    throw new ConvexError("This offer is closed.");
  }
  if (order.offerExpiresAt !== undefined && Date.now() > order.offerExpiresAt) {
    throw new ConvexError("This offer has expired.");
  }

  return { order, side, myTurn: order.offerBy !== side };
}

function requireMyTurn(myTurn: boolean) {
  if (!myTurn) {
    throw new ConvexError("Waiting for the other side to reply.");
  }
}

/**
 * Accepts the other side's price (NP.3). The brand then has
 * `PAY_WINDOW_HOURS` to pay; payment starts work with no accept step.
 */
export const acceptOffer = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order, side, myTurn } = await requireOffer(ctx, orderId);
    requireMyTurn(myTurn);
    if (side === "creator") {
      await requireShippingDetails(ctx, order);
    }

    const payDeadline = hoursFromNow(PAY_WINDOW_HOURS);
    await transition(ctx, orderId, "awaiting_payment", side, {
      agreedAt: Date.now(),
      payDeadline,
    });
    await ctx.scheduler.runAt(
      payDeadline,
      internal.orderTimers.expirePayWindow,
      { orderId },
    );
  },
});

/**
 * Answers the other side's price with a new one (NP.3), at most
 * `OFFER_MAX_COUNTERS` times per side. Restarts the reply clock.
 */
export const counterOffer = mutation({
  args: { orderId: v.id("orders"), price: v.number() },
  handler: async (ctx, { orderId, price }) => {
    const { order, side, myTurn } = await requireOffer(ctx, orderId);
    requireMyTurn(myTurn);
    checkPrice(price);
    if (price === order.price) {
      throw new ConvexError("Enter a different price, or accept this one.");
    }

    const used =
      (side === "brand" ? order.brandCounters : order.creatorCounters) ?? 0;
    if (used >= OFFER_MAX_COUNTERS) {
      throw new ConvexError(
        `You have used all ${OFFER_MAX_COUNTERS} counter-offers. Accept or say no.`,
      );
    }
    if (side === "creator") {
      await requireShippingDetails(ctx, order);
    }

    const offerExpiresAt = hoursFromNow(OFFER_REPLY_HOURS);
    await transition(ctx, orderId, "offered", side, {
      price,
      platformFee: platformFeeFor(price),
      offerBy: side,
      offerExpiresAt,
      ...(side === "brand"
        ? { brandCounters: used + 1 }
        : { creatorCounters: used + 1 }),
    });
    await ctx.scheduler.runAt(offerExpiresAt, internal.orderTimers.expireOffer, {
      orderId,
    });
  },
});

/** The creator turns the offer down (NP.3). No money was held. */
export const declineOffer = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { side } = await requireOffer(ctx, orderId);
    if (side !== "creator") {
      throw new ConvexError("Only the creator can decline an offer.");
    }
    await transition(ctx, orderId, "declined", "creator");
  },
});

/** The brand withdraws its offer (NP.3). No money was held. */
export const withdrawOffer = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { side } = await requireOffer(ctx, orderId);
    if (side !== "brand") {
      throw new ConvexError("Only the brand can withdraw an offer.");
    }
    await transition(ctx, orderId, "cancelled", "brand");
  },
});
