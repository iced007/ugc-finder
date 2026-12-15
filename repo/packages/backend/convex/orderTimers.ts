// Scheduled order timers. No scheduled function IDs are stored: each handler
// rechecks the order's status and time, so a stale or repeated run does nothing.

import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { approveDelivered } from "./deliveries";
import { notify } from "./lib/notify";
import { transition } from "./orderMachine";
import { completePost, confirmPost } from "./posts";
import { receiveShipment } from "./shipments";

/** Expires a paid order the creator never answered; refunds in full. */
export const expireAcceptWindow = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (
      order?.status !== "paid_in_escrow" ||
      order.acceptDeadline === undefined ||
      order.acceptDeadline > Date.now()
    ) {
      return;
    }

    await transition(ctx, orderId, "expired", "system");
  },
});

/** Expires a price offer nobody answered in time (NP.3). No money is held. */
export const expireOffer = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    // A counter moves offerExpiresAt later, so an older timer does nothing.
    if (
      order?.status !== "offered" ||
      order.offerExpiresAt === undefined ||
      order.offerExpiresAt > Date.now()
    ) {
      return;
    }

    await transition(ctx, orderId, "expired", "system");
  },
});

/** Expires an agreed offer the brand did not pay in time (NP.3). */
export const expirePayWindow = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (
      order?.status !== "awaiting_payment" ||
      order.payDeadline === undefined ||
      order.payDeadline > Date.now()
    ) {
      return;
    }

    await transition(ctx, orderId, "expired", "system");
  },
});

/** Counts a delivered parcel as received once the grace period has passed. */
export const autoReceive = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (order?.status !== "shipped") {
      return;
    }

    const shipment = await ctx.db
      .query("shipments")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .unique();

    if (
      shipment?.autoReceiveAt === undefined ||
      shipment.autoReceiveAt > Date.now() ||
      shipment.problemReportedAt !== undefined ||
      shipment.receivedAt !== undefined
    ) {
      return;
    }

    const deadline = await receiveShipment(ctx, order, shipment, "system");
    await ctx.scheduler.runAt(deadline, internal.orderTimers.expireDelivery, {
      orderId,
    });
  },
});

/**
 * Warns both sides that a revision or post step is late. Does nothing once the
 * order left that step (a dispute included) or its due time moved later.
 */
export const warnStepOverdue = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (
      (order?.status !== "revision_requested" &&
        order?.status !== "draft_approved") ||
      order.stepDueAt === undefined ||
      order.stepDueAt > Date.now() ||
      order.stepOverdue === true
    ) {
      return;
    }

    await ctx.db.patch("orders", orderId, { stepOverdue: true });
    for (const userId of [order.brandId, order.creatorId]) {
      await notify(ctx, userId, {
        kind: "step_overdue",
        orderId,
        status: order.status,
      });
    }
  },
});

/** Expires an order whose delivery deadline passed; refunds what is held. */
export const expireDelivery = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (
      order?.status !== "in_progress" ||
      order.deliveryDeadline === undefined ||
      order.deliveryDeadline > Date.now()
    ) {
      return;
    }

    await transition(ctx, orderId, "expired", "system");
  },
});

/** The order, if a brand decision on it is due now, otherwise null. */
async function dueDecision(ctx: MutationCtx, orderId: Id<"orders">) {
  const order = await ctx.db.get("orders", orderId);

  return order?.autoApproveAt !== undefined && order.autoApproveAt <= Date.now()
    ? order
    : null;
}

/** Approves a draft or delivered video the brand never answered. */
export const autoApprove = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await dueDecision(ctx, orderId);

    if (order?.status === "draft_submitted") {
      await transition(ctx, orderId, "draft_approved", "system", {
        autoApproveAt: undefined,
      });
    } else if (order?.status === "delivered") {
      await approveDelivered(ctx, orderId, "system");
    }
  },
});

function postOf(ctx: MutationCtx, orderId: Id<"orders">) {
  return ctx.db
    .query("posts")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .first();
}

/**
 * Pays the first part of a post `AUTO_APPROVE_DAYS` after posting, unless a
 * report is waiting.
 */
export const autoConfirmPost = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await dueDecision(ctx, orderId);

    if (
      order?.status === "posted" &&
      (await postOf(ctx, orderId))?.removalStatus !== "pending"
    ) {
      await confirmPost(ctx, order, "system");
    }
  },
});

/**
 * Completes a direct-hire live order at `liveUntil`, which pays the rest,
 * unless a report is waiting. Insights are not needed.
 */
export const autoComplete = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);

    if (order?.status !== "live_period" || order.payModel !== undefined) {
      return;
    }

    const post = await postOf(ctx, orderId);

    if (
      post?.liveUntil !== undefined &&
      post.liveUntil <= Date.now() &&
      post.removalStatus !== "pending"
    ) {
      await completePost(ctx, order, "system");
    }
  },
});

/**
 * Schedules `autoComplete` for every direct-hire `live_period` order, at its
 * `liveUntil` or now if that has passed. Run once after F.3 is deployed. Safe
 * to run again: `autoComplete` rechecks the order, so it completes once.
 */
export const scheduleLiveEnds = internalMutation({
  args: {},
  handler: async (ctx) => {
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_status", (q) => q.eq("status", "live_period"))
      .collect();
    let scheduled = 0;

    for (const order of orders) {
      const liveUntil = (await postOf(ctx, order._id))?.liveUntil;

      if (order.payModel !== undefined || liveUntil === undefined) {
        continue;
      }

      await ctx.scheduler.runAt(
        Math.max(liveUntil, Date.now()),
        internal.orderTimers.autoComplete,
        { orderId: order._id },
      );
      scheduled++;
    }

    return { scheduled };
  },
});
