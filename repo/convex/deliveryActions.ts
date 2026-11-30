import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action } from "./_generated/server";
import { headObject, presignPut } from "./lib/r2";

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
    // row is created before the URL is signed.
    const { deliveryId, key }: { deliveryId: Id<"deliveries">; key: string } =
      await ctx.runMutation(internal.deliveries.insertPending, args);
    const uploadUrl = await presignPut(key, args.contentType, args.sizeBytes);

    return { deliveryId, uploadUrl };
  },
});

export const confirmUpload = action({
  args: { deliveryId: v.id("deliveries") },
  handler: async (ctx, { deliveryId }): Promise<null> => {
    // Throws unless this is the calling creator's pending upload.
    const delivery = await ctx.runQuery(internal.deliveries.getOwnedPending, {
      deliveryId,
    });
    const { status, sizeBytes } = await headObject(delivery.originalKey);

    if (status === 404) {
      throw new ConvexError("The upload has not arrived. Please try again.");
    }
    if (status !== 200) {
      throw new ConvexError("Could not check the upload. Please try again.");
    }
    if (sizeBytes !== delivery.sizeBytes) {
      throw new ConvexError(
        "The uploaded file does not match the one you chose. Delete it and try again.",
      );
    }

    await ctx.runMutation(internal.deliveries.submit, { deliveryId });
    return null;
  },
});
