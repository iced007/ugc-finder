// Scheduled order timers. No scheduled function IDs are stored: each handler
// rechecks the order's status and time, so a stale or repeated run does nothing.

import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { approveDelivered } from "./deliveries";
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

/** Confirms a post the brand never answered; releases the upfront share. */
export const autoConfirmPost = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await dueDecision(ctx, orderId);

    if (order?.status === "posted") {
      await confirmPost(ctx, order, "system");
    }
  },
});

/** Completes a live post whose insights the brand never answered. */
export const autoComplete = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await dueDecision(ctx, orderId);

    if (order?.status !== "live_period") {
      return;
    }

    const post = await ctx.db
      .query("posts")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .first();

    // A waiting removal report holds the order until an admin decides.
    if (post?.insightsAt !== undefined && post.removalStatus !== "pending") {
      await completePost(ctx, order, "system");
    }
  },
});
