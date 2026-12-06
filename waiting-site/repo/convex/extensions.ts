// More time on the draft or revision step (Timers 01, T.4). Moves only the
// step's due time, never the status, so it is written here and not in the
// order machine; both timers recheck their time before acting.

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { EXTENSION_CHOICES_HOURS, EXTENSION_NOTE_MAX } from "./lib/config";
import { notify } from "./lib/notify";
import { requireRole } from "./lib/roles";

const HOUR_MS = 60 * 60 * 1000;

type ExtendableStatus = "in_progress" | "revision_requested";

function isExtendable(
  status: Doc<"orders">["status"],
): status is ExtendableStatus {
  return status === "in_progress" || status === "revision_requested";
}

function checkHours(hours: number) {
  if (!(EXTENSION_CHOICES_HOURS as readonly number[]).includes(hours)) {
    throw new ConvexError("Choose one of the listed amounts of time.");
  }
}

/**
 * The order's open request, or null. A request is open only while the order
 * is still in the step it was made for, entered before the request.
 */
async function openRequest(ctx: QueryCtx, order: Doc<"orders">) {
  const request = order.extensionRequest;

  if (request === undefined || request.forStatus !== order.status) {
    return null;
  }

  const lastMove = await ctx.db
    .query("orderEvents")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .order("desc")
    .first();

  return lastMove === null || lastMove.createdAt <= request.requestedAt
    ? request
    : null;
}

/**
 * The open request for more time on an order, for its brand or creator; null
 * for anyone else, a malformed ID, or no open request.
 */
export const getOpen = query({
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

    const request = await openRequest(ctx, order);

    return request === null
      ? null
      : {
          hours: request.hours,
          note: request.note,
          requestedAt: request.requestedAt,
        };
  },
});

/** The creator asks the brand for more time on the draft or revision step. */
export const request = mutation({
  args: {
    orderId: v.id("orders"),
    hours: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { orderId, hours, note }) => {
    const user = await requireRole(ctx, ["creator"]);
    const order = await ctx.db.get("orders", orderId);

    if (order?.creatorId !== user._id) {
      throw new ConvexError("Order not found.");
    }
    if (!isExtendable(order.status)) {
      throw new ConvexError(
        "You can ask for more time only on the draft or changes.",
      );
    }
    if ((await openRequest(ctx, order)) !== null) {
      throw new ConvexError(
        "You already asked for more time. Wait for the brand to answer.",
      );
    }
    checkHours(hours);

    const text = note?.trim() ?? "";
    if (text.length > EXTENSION_NOTE_MAX) {
      throw new ConvexError(
        `Keep the note to ${EXTENSION_NOTE_MAX} characters.`,
      );
    }

    await ctx.db.patch("orders", orderId, {
      extensionRequest: {
        hours,
        ...(text !== "" && { note: text }),
        forStatus: order.status,
        requestedAt: Date.now(),
      },
    });
    await notify(ctx, order.brandId, { kind: "extension_requested", orderId });
  },
});

/** The signed-in brand's own order; throws for anyone else. */
async function requireBrandOrder(
  ctx: Parameters<typeof requireRole>[0],
  orderId: Doc<"orders">["_id"],
) {
  const user = await requireRole(ctx, ["brand"]);
  const order = await ctx.db.get("orders", orderId);

  if (order?.brandId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  return order;
}

/**
 * The brand gives more time on the draft or revision step, asked for or not.
 * New due time = the later of the current due time and now, plus `hours`.
 */
export const grant = mutation({
  args: { orderId: v.id("orders"), hours: v.number() },
  handler: async (ctx, { orderId, hours }) => {
    const order = await requireBrandOrder(ctx, orderId);

    if (!isExtendable(order.status)) {
      throw new ConvexError(
        "More time can be given only on the draft or changes.",
      );
    }
    checkHours(hours);

    const now = Date.now();

    if (order.status === "in_progress") {
      const deliveryDeadline =
        Math.max(order.deliveryDeadline ?? now, now) + hours * HOUR_MS;
      await ctx.db.patch("orders", orderId, {
        deliveryDeadline,
        extensionRequest: undefined,
      });
      await ctx.scheduler.runAt(
        deliveryDeadline,
        internal.orderTimers.expireDelivery,
        { orderId },
      );
    } else {
      const stepDueAt = Math.max(order.stepDueAt ?? now, now) + hours * HOUR_MS;
      await ctx.db.patch("orders", orderId, {
        stepDueAt,
        stepOverdue: undefined,
        extensionRequest: undefined,
      });
      await ctx.scheduler.runAt(
        stepDueAt,
        internal.orderTimers.warnStepOverdue,
        {
          orderId,
        },
      );
    }

    await notify(ctx, order.creatorId, {
      kind: "extension_answered",
      orderId,
      outcome: "approved",
    });
  },
});

/** The brand declines the creator's open request for more time. */
export const decline = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await requireBrandOrder(ctx, orderId);

    if ((await openRequest(ctx, order)) === null) {
      throw new ConvexError("There is no request to answer.");
    }

    await ctx.db.patch("orders", orderId, { extensionRequest: undefined });
    await notify(ctx, order.creatorId, {
      kind: "extension_answered",
      orderId,
      outcome: "declined",
    });
  },
});
