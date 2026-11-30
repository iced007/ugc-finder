// Scheduled order timers. No scheduled function IDs are stored: each handler
// rechecks the order's status and time, so a stale or repeated run does nothing.

import { v } from "convex/values";

import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { transition } from "./orderMachine";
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
