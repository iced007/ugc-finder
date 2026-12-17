import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action } from "./_generated/server";
import { deliveryAccess } from "./deliveries";
import { PLAYBACK_URL_TTL_SECONDS } from "./lib/config";
import { headObject, presignGet, presignPut } from "./lib/r2";

export const createUploadUrl = action({
  args: {
    orderId: v.id("orders"),
    contentType: v.string(),
    sizeBytes: v.number(),
    durationSeconds: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ deliveryId: Id<"deliveries">; uploadUrl: string }> => {
    // Checks the role, order and file. The key needs the new row's ID, so the
    // row is created before the URL is signed. Only the original is signed
    // here, so it can upload while the browser makes the preview.
    const { deliveryId, key }: { deliveryId: Id<"deliveries">; key: string } =
      await ctx.runMutation(internal.deliveries.insertPending, args);

    return {
      deliveryId,
      uploadUrl: await presignPut(key, args.contentType, args.sizeBytes),
    };
  },
});

/** Signs the preview's upload once the browser has made it. */
export const createPreviewUploadUrl = action({
  args: {
    deliveryId: v.id("deliveries"),
    previewContentType: v.string(),
    previewSizeBytes: v.number(),
  },
  handler: async (ctx, args): Promise<{ previewUploadUrl: string }> => {
    // Throws unless this is the calling creator's pending upload.
    const { previewKey }: { previewKey: string } = await ctx.runMutation(
      internal.deliveries.setPreview,
      args,
    );

    return {
      previewUploadUrl: await presignPut(
        previewKey,
        args.previewContentType,
        args.previewSizeBytes,
      ),
    };
  },
});

/** Drops the caller's pending upload after it failed, with its files. */
export const cancelUpload = action({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }): Promise<null> => {
    await ctx.runMutation(internal.deliveries.cancelPending, { deliveryId });
    return null;
  },
});

/** Throws a readable error unless the object arrived with the expected size. */
async function requireUploaded(key: string, expectedBytes: number | undefined) {
  const { status, sizeBytes } = await headObject(key);

  if (status === 404) {
    throw new ConvexError("The upload has not arrived. Please try again.");
  }
  if (status !== 200) {
    throw new ConvexError("Could not check the upload. Please try again.");
  }
  if (sizeBytes !== expectedBytes) {
    throw new ConvexError(
      "The uploaded file does not match the one you chose. Delete it and try again.",
    );
  }
}

export const confirmUpload = action({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }): Promise<null> => {
    // Throws unless this is the calling creator's pending upload.
    const delivery = await ctx.runQuery(internal.deliveries.getOwnedPending, {
      deliveryId,
    });
    // Rows made before previews (7.4b) have no preview and must be redone.
    if (delivery.previewSizeBytes === undefined) {
      throw new ConvexError("Upload not found. Choose the video again.");
    }
    await requireUploaded(delivery.originalKey, delivery.sizeBytes);
    await requireUploaded(delivery.previewKey, delivery.previewSizeBytes);

    await ctx.runMutation(internal.deliveries.submit, { deliveryId });
    return null;
  },
});

/**
 * A short-lived URL to stream a sent version, for the order's brand and creator
 * and for admins. `deliveryAccess` decides which file each may see, if any.
 */
export const getPlaybackUrl = action({
  args: { deliveryId: v.id("deliveries") },
  handler: async (
    ctx,
    { deliveryId },
  ): Promise<{ url: string; expiresAt: number }> => {
    const found = await ctx.runQuery(internal.deliveries.getForPlayback, {
      deliveryId,
    });
    let file: ReturnType<typeof deliveryAccess> = null;

    if (found !== null && found.viewer !== null) {
      const { order, viewer } = found;
      const isParty =
        (viewer.role === "brand" && viewer.userId === order.brandId) ||
        (viewer.role === "creator" && viewer.userId === order.creatorId);

      if (viewer.role !== undefined && (viewer.role === "admin" || isParty)) {
        file = deliveryAccess(order, viewer.role);
      }
    }

    if (found === null || file === null) {
      throw new ConvexError("This video is not available.");
    }

    // Taken before signing, so it is never later than the real expiry.
    const expiresAt = Date.now() + PLAYBACK_URL_TTL_SECONDS * 1000;
    const { originalKey, previewKey } = found.delivery;
    const key = file === "original" ? originalKey : previewKey;

    return { url: await presignGet(key), expiresAt };
  },
});

/**
 * A short-lived URL that saves the original of the newest version, for the
 * order's brand once it may have it.
 */
export const getDownloadUrl = action({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<{ url: string; expiresAt: number }> => {
    // Throws unless the caller is the order's brand.
    const file = await ctx.runQuery(internal.deliveries.getForDownload, args);

    if (file === null) {
      throw new ConvexError("This file is not available.");
    }

    // Taken before signing, so it is never later than the real expiry.
    const expiresAt = Date.now() + PLAYBACK_URL_TTL_SECONDS * 1000;
    return { url: await presignGet(file.key, file.name), expiresAt };
  },
});
