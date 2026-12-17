import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  AUTO_APPROVE_DAYS,
  DELIVERY_CLEANUP_BATCH_SIZE,
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  DELIVERY_PENDING_MAX_AGE_SECONDS,
  MAX_FREE_REVISIONS,
  ORDER_TEXT_MAX_CHARS,
  PREVIEW_CONTENT_TYPES,
  PREVIEW_MAX_BYTES,
  SAMPLE_CONTENT_TYPES,
  UPLOAD_URL_TTL_SECONDS,
} from "./lib/config";
import { requireRole } from "./lib/roles";
import { transition, type OrderActor } from "./orderMachine";

type VideoContentType = (typeof SAMPLE_CONTENT_TYPES)[number];

const EXTENSIONS: Record<VideoContentType, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

function isVideoContentType(value: string): value is VideoContentType {
  return (SAMPLE_CONTENT_TYPES as readonly string[]).includes(value);
}

type PreviewContentType = (typeof PREVIEW_CONTENT_TYPES)[number];

const PREVIEW_EXTENSIONS: Record<PreviewContentType, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
};

function isPreviewContentType(value: string): value is PreviewContentType {
  return (PREVIEW_CONTENT_TYPES as readonly string[]).includes(value);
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
  const userId = await getAuthUserId(ctx);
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

/** The file name a download is saved as, from the brief's title. */
function downloadName(title: string, version: number, contentType: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 40)
    .replace(/-$/, "");
  const extension = isVideoContentType(contentType)
    ? EXTENSIONS[contentType]
    : "mp4";

  return `${slug || "video"}-v${version}.${extension}`;
}

/**
 * Sent versions of an order's video, newest first, each with the changes asked
 * for it, and the free revisions used, for the order's brand or creator. Null
 * for anyone else. Storage keys stay on the server. `canDownload` is true only
 * for a brand that may have the original file, and `canWatch` false for a brand
 * that may no longer watch any version.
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

    // Creators keep their own copy, so only the brand downloads.
    const isBrand = order.brandId === (await getAuthUserId(ctx));

    const brandAccess = isBrand ? deliveryAccess(order, "brand") : undefined;

    return {
      canDownload: brandAccess === "original",
      // Creators may always watch; `brandAccess` is null when a brand may not.
      canWatch: brandAccess !== null,
      autoApproveAt: order.autoApproveAt,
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

/**
 * Approves a delivered video and pays the creator in the same step. Callers
 * check who may approve it.
 */
export async function approveDelivered(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  actor: OrderActor,
) {
  await transition(ctx, orderId, "approved", actor, {
    autoApproveAt: undefined,
  });
  await transition(ctx, orderId, "paid_out", "system");
}

/**
 * The brand accepts a draft, which the creator then posts, or a delivered
 * video, which pays the creator.
 */
export const approve = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order } = await requireBrandOrder(ctx, orderId);

    if (order.status === "delivered") {
      await approveDelivered(ctx, orderId, "brand");
    } else if (order.status === "draft_submitted") {
      await transition(ctx, orderId, "draft_approved", "brand", {
        autoApproveAt: undefined,
      });
    } else {
      throw new ConvexError("This draft is not waiting for your review.");
    }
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
      autoApproveAt: undefined,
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
    await transition(ctx, order._id, "disputed", "brand", {
      autoApproveAt: undefined,
    });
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

    const userId = await getAuthUserId(ctx);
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
 * The key and file name of the newest sent version, for the order's brand, or
 * null while it may not have the original.
 */
export const getForDownload = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order } = await requireBrandOrder(ctx, orderId);
    const rows = await deliveriesOf(ctx, orderId).order("desc").collect();
    const latest = rows.find((row) => row.status === "ready");

    if (deliveryAccess(order, "brand") !== "original" || !latest) {
      return null;
    }

    const brief = await ctx.db.get("briefs", order.briefId);

    return {
      key: latest.originalKey,
      name: downloadName(
        brief?.title ?? "",
        latest.version,
        latest.contentType,
      ),
    };
  },
});

/**
 * Deletes a pending row's stored files now, and again after their upload URLs
 * expire, so that a PUT made with those URLs in between is removed too. Older
 * rows share one key for both.
 */
async function scheduleObjectDeletion(
  ctx: MutationCtx,
  row: Doc<"deliveries">,
) {
  const keys = new Set([row.originalKey, row.previewKey]);
  const uploadExpiresAt = row.createdAt + UPLOAD_URL_TTL_SECONDS * 1000;
  for (const key of keys) {
    const object = { key };
    await ctx.scheduler.runAfter(
      0,
      internal.sampleActions.deleteStoredObject,
      object,
    );
    if (uploadExpiresAt > Date.now()) {
      await ctx.scheduler.runAt(
        uploadExpiresAt,
        internal.sampleActions.deleteStoredObject,
        object,
      );
    }
  }
}

/**
 * Checks the caller, order and original file, then adds a new pending row
 * (deleting an older pending one) and returns the original's storage key to
 * sign. The preview is added later by `setPreview`, once the browser has made
 * it; until then `previewKey` has no extension and the row cannot be
 * confirmed.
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
      await scheduleObjectDeletion(ctx, row);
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
    const folder = `orders/${orderId}/${deliveryId}`;
    const key = `${folder}/original.${EXTENSIONS[contentType]}`;
    await ctx.db.patch("deliveries", deliveryId, {
      originalKey: key,
      previewKey: `${folder}/preview`,
    });

    return { deliveryId, key };
  },
});

/**
 * Saves the preview's type and size on the caller's pending row, checks them,
 * and returns the preview's storage key to sign. The key's extension comes
 * from the type, which is only known once the preview exists.
 */
export const setPreview = internalMutation({
  args: {
    deliveryId: v.id("deliveries"),
    previewContentType: v.string(),
    previewSizeBytes: v.number(),
  },
  handler: async (
    ctx,
    { deliveryId, previewContentType, previewSizeBytes },
  ) => {
    const { delivery, order } = await requireOwnDelivery(ctx, deliveryId);
    requireAwaitingVideo(order);

    if (!isPreviewContentType(previewContentType)) {
      throw new ConvexError("The preview must be an MP4 or WebM video.");
    }
    if (!Number.isInteger(previewSizeBytes) || previewSizeBytes <= 0) {
      throw new ConvexError("The preview is empty or its size is invalid.");
    }
    if (previewSizeBytes > PREVIEW_MAX_BYTES) {
      throw new ConvexError(
        `The preview must be ${PREVIEW_MAX_BYTES / (1024 * 1024)} MB or smaller. Try a shorter video.`,
      );
    }

    const previewKey = `orders/${delivery.orderId}/${deliveryId}/preview.${PREVIEW_EXTENSIONS[previewContentType]}`;
    await ctx.db.patch("deliveries", deliveryId, {
      previewContentType,
      previewSizeBytes,
      previewKey,
    });

    return { previewKey };
  },
});

/**
 * Drops the caller's pending row after a failed upload, and deletes its stored
 * files.
 */
export const cancelPending = internalMutation({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }) => {
    const { delivery } = await requireOwnDelivery(ctx, deliveryId);

    await ctx.db.delete("deliveries", deliveryId);
    await scheduleObjectDeletion(ctx, delivery);
  },
});

/** Cron: drops uploads that never finished, then deletes their files. */
export const removeStalePending = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - DELIVERY_PENDING_MAX_AGE_SECONDS * 1000;
    const stale = await ctx.db
      .query("deliveries")
      .withIndex("by_status_and_createdAt", (q) =>
        q.eq("status", "pending").lt("createdAt", cutoff),
      )
      .take(DELIVERY_CLEANUP_BATCH_SIZE);

    for (const row of stale) {
      await ctx.db.delete("deliveries", row._id);
      await scheduleObjectDeletion(ctx, row);
    }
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
    // The brand's time to answer starts now.
    const autoApproveAt = Date.now() + AUTO_APPROVE_DAYS * 24 * 60 * 60 * 1000;
    await transition(
      ctx,
      order._id,
      order.orderType === "deliver_to_brand" ? "delivered" : "draft_submitted",
      "creator",
      { autoApproveAt },
    );
    await ctx.scheduler.runAt(autoApproveAt, internal.orderTimers.autoApprove, {
      orderId: order._id,
    });
  },
});
