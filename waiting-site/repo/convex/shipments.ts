import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { RECEIPT_GRACE_HOURS, SHIPMENT_TEXT_MAX_CHARS } from "./lib/config";
import {
  isSteadfastLink,
  isTrackingNumber,
  normalizeBdPhone,
  stageIndex,
} from "./lib/couriers";
import { deliveryDeadlineFrom } from "./lib/orderRules";
import { requireRole } from "./lib/roles";
import { transition } from "./orderMachine";
import schema from "./schema";

const shipmentFields = schema.tables.shipments.validator.fields;

async function findShipment(ctx: QueryCtx, orderId: Id<"orders">) {
  return await ctx.db
    .query("shipments")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .unique();
}

/** The signed-in brand's own order; throws for anyone else. */
async function requireBrandOrder(ctx: MutationCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["brand"]);
  const order = await ctx.db.get("orders", orderId);

  if (order?.brandId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  return order;
}

/** A shipped order sent to the signed-in creator, with its shipment. */
async function requireCreatorParcel(ctx: MutationCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["creator"]);
  const order = await ctx.db.get("orders", orderId);

  if (order?.creatorId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  const shipment = await findShipment(ctx, orderId);

  if (order.status !== "shipped" || shipment === null) {
    throw new ConvexError("This order has no parcel on its way.");
  }

  return { order, shipment };
}

/**
 * Records receipt and starts work: `shipped` to `received` as `actor`, then
 * `received` to `in_progress` as `system`, with the delivery deadline counted
 * from receipt. Returns that deadline so the caller can schedule its expiry.
 * `autoReceive` in orderTimers.ts calls it with `system`.
 */
export async function receiveShipment(
  ctx: MutationCtx,
  order: Doc<"orders">,
  shipment: Doc<"shipments">,
  actor: "creator" | "system",
) {
  const brief = await ctx.db.get("briefs", order.briefId);

  if (brief === null) {
    throw new ConvexError("Order not found.");
  }

  const receivedAt = Date.now();
  await ctx.db.patch("shipments", shipment._id, {
    receivedAt,
    autoReceiveAt: undefined,
  });
  const deliveryDeadline = deliveryDeadlineFrom(receivedAt, brief.draftDays);
  await transition(ctx, order._id, "received", actor);
  await transition(ctx, order._id, "in_progress", "system", {
    deliveryDeadline,
  });

  return deliveryDeadline;
}

/** The brand hands the parcel to a courier and enters its tracking details. */
export const markShipped = mutation({
  args: {
    orderId: v.id("orders"),
    courier: shipmentFields.courier,
    trackingNumber: v.string(),
    recipientPhone: v.optional(v.string()),
    trackingLink: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const order = await requireBrandOrder(ctx, args.orderId);

    if ((await findShipment(ctx, order._id)) !== null) {
      throw new ConvexError("This order has already been shipped.");
    }

    if (order.status !== "awaiting_shipment") {
      throw new ConvexError("This order is not waiting for a shipment.");
    }

    const trackingNumber = args.trackingNumber.trim();
    const phoneInput = args.recipientPhone?.trim() ?? "";
    const trackingLink = args.trackingLink?.trim() ?? "";

    if (!isTrackingNumber(trackingNumber, SHIPMENT_TEXT_MAX_CHARS)) {
      throw new ConvexError(
        `Enter the tracking number: up to ${SHIPMENT_TEXT_MAX_CHARS} letters, digits or hyphens.`,
      );
    }

    let recipientPhone: string | undefined;

    if (args.courier === "pathao") {
      recipientPhone = normalizeBdPhone(phoneInput) ?? undefined;

      if (recipientPhone === undefined) {
        throw new ConvexError("Enter the recipient's phone as 01XXXXXXXXX.");
      }
    } else if (phoneInput !== "") {
      throw new ConvexError("Only Pathao needs the recipient's phone.");
    }

    if (trackingLink !== "") {
      if (args.courier !== "steadfast") {
        throw new ConvexError("Only Steadfast takes a tracking link.");
      }

      if (!isSteadfastLink(trackingLink)) {
        throw new ConvexError(
          "The tracking link must be an https steadfast.com.bd link.",
        );
      }
    }

    const now = Date.now();
    await ctx.db.insert("shipments", {
      orderId: order._id,
      courier: args.courier,
      trackingNumber,
      recipientPhone,
      trackingLink: trackingLink === "" ? undefined : trackingLink,
      stage: "picked_up",
      stages: [{ stage: "picked_up", at: now }],
      shippedAt: now,
    });
    await transition(ctx, order._id, "shipped", "brand");
  },
});

/** The brand moves the parcel's progress forward by hand. */
export const updateStage = mutation({
  args: { orderId: v.id("orders"), stage: shipmentFields.stage },
  handler: async (ctx, { orderId, stage }) => {
    const order = await requireBrandOrder(ctx, orderId);
    const shipment = await findShipment(ctx, orderId);

    if (order.status !== "shipped" || shipment === null) {
      throw new ConvexError("This order has no parcel on its way.");
    }

    if (stageIndex(stage) <= stageIndex(shipment.stage)) {
      throw new ConvexError("Progress can only move forward.");
    }

    const now = Date.now();
    const startsGrace =
      stage === "delivered" && shipment.problemReportedAt === undefined;

    const autoReceiveAt = startsGrace
      ? now + RECEIPT_GRACE_HOURS * 60 * 60 * 1000
      : undefined;

    await ctx.db.patch("shipments", shipment._id, {
      stage,
      stages: [...shipment.stages, { stage, at: now }],
      ...(autoReceiveAt !== undefined && { autoReceiveAt }),
    });

    if (autoReceiveAt !== undefined) {
      await ctx.scheduler.runAt(
        autoReceiveAt,
        internal.orderTimers.autoReceive,
        { orderId },
      );
    }
  },
});

/** The brand cancels before shipping; the machine refunds the full hold. */
export const cancelBeforeShipping = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await requireBrandOrder(ctx, orderId);

    if (order.status !== "awaiting_shipment") {
      throw new ConvexError(
        "Only an order waiting for shipment can be cancelled.",
      );
    }

    await transition(ctx, orderId, "cancelled", "brand");
  },
});

/** The creator confirms the parcel arrived, at any stage. */
export const confirmReceived = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order, shipment } = await requireCreatorParcel(ctx, orderId);
    const deadline = await receiveShipment(ctx, order, shipment, "creator");
    await ctx.scheduler.runAt(deadline, internal.orderTimers.expireDelivery, {
      orderId,
    });
  },
});

/** The creator says a parcel marked delivered has not arrived. */
export const reportNotReceived = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { shipment } = await requireCreatorParcel(ctx, orderId);

    if (shipment.stage !== "delivered") {
      throw new ConvexError(
        "You can report this once the brand marks the parcel delivered.",
      );
    }

    if (shipment.problemReportedAt !== undefined) {
      throw new ConvexError("You already reported this.");
    }

    await ctx.db.patch("shipments", shipment._id, {
      problemReportedAt: Date.now(),
      autoReceiveAt: undefined,
    });
  },
});

/**
 * The order's shipment for its brand or creator, or null for anyone else, a
 * malformed ID or an order with no shipment.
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

    // The creator's private address, for the order's brand only, from accept
    // until the creator confirms receipt.
    let shipTo: { name: string; phone: string; address: string } | undefined;
    if (
      order.brandId === userId &&
      (order.status === "awaiting_shipment" || order.status === "shipped")
    ) {
      const profile = await ctx.db
        .query("creatorProfiles")
        .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
        .unique();
      if (profile?.contactPhone && profile.shippingAddress) {
        shipTo = {
          name: profile.displayName,
          phone: profile.contactPhone,
          address: profile.shippingAddress,
        };
      }
    }

    const shipment = await findShipment(ctx, orderId);

    return {
      shipTo,
      shipment:
        shipment === null
          ? null
          : {
              _id: shipment._id,
              courier: shipment.courier,
              trackingNumber: shipment.trackingNumber,
              recipientPhone: shipment.recipientPhone,
              trackingLink: shipment.trackingLink,
              stage: shipment.stage,
              stages: shipment.stages,
              shippedAt: shipment.shippedAt,
              autoReceiveAt: shipment.autoReceiveAt,
              problemReportedAt: shipment.problemReportedAt,
              receivedAt: shipment.receivedAt,
            },
    };
  },
});
