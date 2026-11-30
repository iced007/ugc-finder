import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import {
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  MAX_FREE_REVISIONS,
  ORDER_TEXT_MAX_CHARS,
  SAMPLE_CONTENT_TYPES,
  UPLOAD_URL_TTL_SECONDS,
} from "./lib/config";
import { requireRole } from "./lib/roles";
import { transition } from "./orderMachine";

type VideoContentType = (typeof SAMPLE_CONTENT_TYPES)[number];

const EXTENSIONS: Record<VideoContentType, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

function isVideoContentType(value: string): value is VideoContentType {
  return (SAMPLE_CONTENT_TYPES as readonly string[]).includes(value);
}

function deliveriesOf(ctx: QueryCtx, orderId: Id<"orders">) {
  return ctx.db
    .query("deliveries")
    .withIndex("by_order", (q) => q.eq("orderId", orderId));
}

/** The creator may send a first version, or a new one the brand asked for. */
function requireAwaitingVideo({ status }: Doc<"orders">) {
  if (status !== "in_progress" && status !== "revision_requested") {
    throw new ConvexError("This order is not waiting for a video.");
  }
}

/** Throws unless the caller is the creator of this delivery's order. */
async function requireOwnDelivery(ctx: QueryCtx, deliveryId: Id<"deliveries">) {
  const user = await requireRole(ctx, ["creator"]);
  const delivery = await ctx.db.get("deliveries", deliveryId);
  const order =
    delivery === null ? null : await ctx.db.get("orders", delivery.orderId);

  // A newer upload deletes the older pending row.
  if (delivery === null || order?.creatorId !== user._id) {
    throw new ConvexError("Upload not found. Choose the video again.");
  }

  if (delivery.status !== "pending") {
    throw new ConvexError("This video was already sent.");
  }

  return { delivery, order };
}

/** Throws unless the caller is the brand of this order. */
async function requireBrandOrder(ctx: QueryCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["brand"]);
  const order = await ctx.db.get("orders", orderId);

  if (order === null || order.brandId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  return { user, order };
}

/** The order's ID if the caller is its brand or creator, otherwise null. */
async function findPartyOrderId(ctx: QueryCtx, rawId: string) {
  const userId = await getAuthUserId<"users">(ctx);
  const orderId = ctx.db.normalizeId("orders", rawId);

  if (userId === null || orderId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);
  const order = await ctx.db.get("orders", orderId);
  const isParty =
    (user?.role === "brand" && order?.brandId === userId) ||
    (user?.role === "creator" && order?.creatorId === userId);

  return isParty ? orderId : null;
}

/**
 * Which file of a sent version a viewer may stream, or null for none. Brands
 * follow the order video table in tech-stack.md section 6; creators and admins
 * always get the original. Callers check that the viewer belongs to the order.
 */
export function deliveryAccess(
  { status, orderType }: Pick<Doc<"orders">, "status" | "orderType">,
  viewer: "brand" | "creator" | "admin",
): "original" | "preview" | null {
  if (viewer !== "brand") {
    return "original";
  }

  switch (status) {
    case "draft_submitted":
    case "delivered":
    case "revision_requested":
    case "disputed":
      return "preview";
    case "draft_approved":
    case "posted":
    case "live_period":
      return orderType === "deliver_to_brand" ? null : "preview";
    case "approved":
    case "paid_out":
      return orderType === "deliver_to_brand" ? "original" : null;
    case "completed":
      if (orderType === "deliver_to_brand") return null;
      return orderType === "both" ? "original" : "preview";
    default:
      return null;
  }
}

/**
 * Sent versions of an order's video, newest first, each with the changes asked
 * for it, and the free revisions used, for the order's brand or creator. Null
 * for anyone else. Storage keys stay on the server.
 */
export const listForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const orderId = await findPartyOrderId(ctx, args.orderId);

    const order = orderId === null ? null : await ctx.db.get("orders", orderId);

    if (order === null) {
      return null;
    }

    const rows = await deliveriesOf(ctx, order._id).order("desc").collect();
    const revisions = await ctx.db
      .query("revisions")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .order("desc")
      .collect();

    return {
      revisionsUsed: order.revisionsUsed,
      maxFreeRevisions: MAX_FREE_REVISIONS,
      versions: rows
        .filter((row) => row.status === "ready")
        .map((row) => ({
          _id: row._id,
          version: row.version,
          notes: row.notes,
          sizeBytes: row.sizeBytes,
          durationSeconds: row.durationSeconds,
          createdAt: row.createdAt,
          feedback:
            revisions.find((revision) => revision.deliveryId === row._id)
              ?.feedback ?? null,
        })),
    };
  },
});

/**
 * The newest dispute's reason, status and date, for the order's brand or
 * creator. Null for anyone else, or if there is none.
 */
export const disputeForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const orderId = await findPartyOrderId(ctx, args.orderId);

    if (orderId === null) {
      return null;
    }

    const dispute = await ctx.db
      .query("disputes")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .order("desc")
      .first();

    if (dispute === null) {
      return null;
    }

    const { reason, status, createdAt } = dispute;
    return { reason, status, createdAt };
  },
});

/** The brand accepts a draft, which the creator then posts. */
export const approve = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order } = await requireBrandOrder(ctx, orderId);

    if (order.status !== "draft_submitted") {
      throw new ConvexError("This draft is not waiting for your review.");
    }

    await transition(ctx, orderId, "draft_approved", "brand");
  },
});

/** The brand asks for a new version of the latest video, with feedback. */
export const requestChanges = mutation({
  args: { orderId: v.id("orders"), feedback: v.string() },
  handler: async (ctx, args) => {
    const { order } = await requireBrandOrder(ctx, args.orderId);

    if (order.status !== "draft_submitted" && order.status !== "delivered") {
      throw new ConvexError("This video is not waiting for your review.");
    }

    const feedback = args.feedback.trim();

    if (feedback === "") {
      throw new ConvexError("Write what should change.");
    }
    if (feedback.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The feedback must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }
    // Before the state machine's own check, for a message that says what to do.
    if (order.revisionsUsed >= MAX_FREE_REVISIONS) {
      throw new ConvexError(
        "You've used all free revisions. Approve the video, or open a dispute if it doesn't follow the brief.",
      );
    }

    const rows = await deliveriesOf(ctx, order._id).order("desc").collect();
    const latest = rows.find((row) => row.status === "ready");

    if (latest === undefined) {
      throw new ConvexError("There is no video to review.");
    }

    await ctx.db.insert("revisions", {
      orderId: order._id,
      deliveryId: latest._id,
      feedback,
      createdAt: Date.now(),
    });
    await transition(ctx, order._id, "revision_requested", "brand", {
      revisionsUsed: order.revisionsUsed + 1,
    });
  },
});

export const openDispute = mutation({
  args: { orderId: v.id("orders"), reason: v.string() },
  handler: async (ctx, args) => {
    const { user, order } = await requireBrandOrder(ctx, args.orderId);
    const reason = args.reason.trim();

    if (reason === "") {
      throw new ConvexError("Write the reason for the dispute.");
    }
    if (reason.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The reason must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }

    await ctx.db.insert("disputes", {
      orderId: order._id,
      openedBy: user._id,
      fromStatus: order.status,
      reason,
      status: "open",
      createdAt: Date.now(),
    });
    // Throws for a status that cannot be disputed, which undoes the insert.
    await transition(ctx, order._id, "disputed", "brand");
  },
});

/**
 * A sent version, its order's access fields and the caller (null if signed
 * out), or null if there is no such version. No role check here:
 * `getPlaybackUrl` decides access.
 */
export const getForPlayback = internalQuery({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) => {
    const delivery = await ctx.db.get("deliveries", deliveryId);

    if (delivery?.status !== "ready") {
      return null;
    }

    const order = await ctx.db.get("orders", delivery.orderId);

    if (order === null) {
      return null;
    }

    const userId = await getAuthUserId<"users">(ctx);
    const user = userId === null ? null : await ctx.db.get("users", userId);
    const { status, orderType, brandId, creatorId } = order;

    return {
      delivery,
      order: { status, orderType, brandId, creatorId },
      viewer: user === null ? null : { userId: user._id, role: user.role },
    };
  },
});

/**
 * Checks the creator, order and file, replaces any unfinished upload with a new
 * pending row and returns the storage key to sign.
 */
export const insertPending = internalMutation({
  args: {
    orderId: v.id("orders"),
    contentType: v.string(),
    sizeBytes: v.number(),
    durationSeconds: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["creator"]);
    const { orderId, contentType, sizeBytes, durationSeconds } = args;
    const order = await ctx.db.get("orders", orderId);

    if (order === null || order.creatorId !== user._id) {
      throw new ConvexError("Order not found.");
    }
    requireAwaitingVideo(order);

    if (!isVideoContentType(contentType)) {
      throw new ConvexError("Upload an MP4 or MOV video.");
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      throw new ConvexError("The file is empty or its size is invalid.");
    }
    if (sizeBytes > DELIVERY_MAX_BYTES) {
      throw new ConvexError(
        `The video must be ${DELIVERY_MAX_BYTES / (1024 * 1024)} MB or smaller.`,
      );
    }
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new ConvexError("The video length is invalid.");
    }
    if (durationSeconds > DELIVERY_MAX_SECONDS) {
      throw new ConvexError(
        `The video must be ${DELIVERY_MAX_SECONDS} seconds or shorter.`,
      );
    }
    const notes = args.notes?.trim() || undefined;
    if (notes !== undefined && notes.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }

    const rows = await deliveriesOf(ctx, orderId).collect();

    for (const row of rows.filter((row) => row.status === "pending")) {
      await ctx.db.delete("deliveries", row._id);

      // Deleted now, and again after its upload URL expires, so that a PUT made
      // with that URL in between is removed too.
      const object = { key: row.originalKey };
      await ctx.scheduler.runAfter(
        0,
        internal.sampleActions.deleteStoredObject,
        object,
      );
      const uploadExpiresAt = row.createdAt + UPLOAD_URL_TTL_SECONDS * 1000;
      if (uploadExpiresAt > Date.now()) {
        await ctx.scheduler.runAt(
          uploadExpiresAt,
          internal.sampleActions.deleteStoredObject,
          object,
        );
      }
    }

    // The key holds the delivery ID, so it is set once the row exists.
    const deliveryId = await ctx.db.insert("deliveries", {
      orderId,
      originalKey: "",
      previewKey: "",
      version: rows.filter((row) => row.status === "ready").length + 1,
      contentType,
      sizeBytes,
      durationSeconds,
      status: "pending",
      notes,
      createdAt: Date.now(),
    });
    const key = `orders/${orderId}/${deliveryId}/original.${EXTENSIONS[contentType]}`;
    await ctx.db.patch("deliveries", deliveryId, {
      originalKey: key,
      previewKey: key,
    });

    return { deliveryId, key };
  },
});

export const getOwnedPending = internalQuery({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) =>
    (await requireOwnDelivery(ctx, deliveryId)).delivery,
});

/** Marks an arrived upload as sent and moves the order on. */
export const submit = internalMutation({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) => {
    const { order } = await requireOwnDelivery(ctx, deliveryId);
    requireAwaitingVideo(order);

    await ctx.db.patch("deliveries", deliveryId, { status: "ready" });
    await transition(
      ctx,
      order._id,
      order.orderType === "deliver_to_brand" ? "delivered" : "draft_submitted",
      "creator",
    );
  },
});
