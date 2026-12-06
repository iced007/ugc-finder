import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import {
  PLAYBACK_URL_TTL_SECONDS,
  PROFILE_IMAGE_MAX_BYTES,
  PROOF_CONTENT_TYPES,
} from "./lib/config";
import { deleteObject, headObject, presignGet, presignPut } from "./lib/r2";
import { requireRole } from "./lib/roles";

type ImageType = (typeof PROOF_CONTENT_TYPES)[number];

const EXTENSIONS: Record<ImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_MB = PROFILE_IMAGE_MAX_BYTES / (1024 * 1024);

function logoPrefix(userId: Id<"users">) {
  return `brands/${userId}/logo/`;
}

async function requireBrandProfile(ctx: MutationCtx) {
  const user = await requireRole(ctx, ["brand"]);
  const profile = await ctx.db
    .query("brandProfiles")
    .withIndex("by_user", (q) => q.eq("userId", user._id))
    .unique();

  if (profile === null) {
    throw new ConvexError("Save your brand profile first.");
  }
  return { user, profile };
}

/** Throws unless the caller is a brand with a profile and the image is allowed. */
export const allowUpload = internalMutation({
  args: { contentType: v.string(), sizeBytes: v.number() },
  handler: async (ctx, { contentType, sizeBytes }) => {
    const { user } = await requireBrandProfile(ctx);

    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      throw new ConvexError("Upload a JPG, PNG or WebP image.");
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      throw new ConvexError("The file is empty or its size is invalid.");
    }
    if (sizeBytes > PROFILE_IMAGE_MAX_BYTES) {
      throw new ConvexError(`Your logo must be ${MAX_MB} MB or smaller.`);
    }
    return user._id;
  },
});

/** The signed-in brand's ID, after checking the key is in its logo folder. */
export const checkKey = internalMutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const { user } = await requireBrandProfile(ctx);

    if (!key.startsWith(logoPrefix(user._id))) {
      throw new ConvexError("This logo does not belong to you.");
    }
    return null;
  },
});

/** Saves the new logo key (or none) and returns the old one to delete. */
export const saveLogo = internalMutation({
  args: { key: v.optional(v.string()) },
  handler: async (ctx, { key }) => {
    const { user, profile } = await requireBrandProfile(ctx);

    if (key !== undefined && !key.startsWith(logoPrefix(user._id))) {
      throw new ConvexError("This logo does not belong to you.");
    }
    await ctx.db.patch(profile._id, { logoKey: key });
    return profile.logoKey !== key ? (profile.logoKey ?? null) : null;
  },
});

/**
 * The logo key the caller may see: its own as a brand (no `orderId`), or the
 * brand's on an order where the caller is the creator. `key` is null when
 * there is no logo; the result is null when the caller may not see it.
 */
export const logoKeyFor = internalQuery({
  args: { orderId: v.optional(v.id("orders")) },
  handler: async (ctx, { orderId }) => {
    const userId = await getAuthUserId<"users">(ctx);
    const user = userId === null ? null : await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    let brandId: Id<"users"> | null = null;
    if (orderId === undefined) {
      brandId = user.role === "brand" ? user._id : null;
    } else {
      const order = await ctx.db.get("orders", orderId);
      if (
        order !== null &&
        user.role === "creator" &&
        order.creatorId === user._id
      ) {
        brandId = order.brandId;
      }
    }

    if (brandId === null) {
      return null;
    }

    const profile = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", brandId))
      .unique();
    return { key: profile?.logoKey ?? null };
  },
});

/** A presigned PUT for a new logo. The upload is saved only by `confirm`. */
export const createUpload = action({
  args: { contentType: v.string(), sizeBytes: v.number() },
  handler: async (ctx, args): Promise<{ key: string; uploadUrl: string }> => {
    const userId: Id<"users"> = await ctx.runMutation(
      internal.brandLogo.allowUpload,
      args,
    );
    const extension = EXTENSIONS[args.contentType as ImageType];
    const key = `${logoPrefix(userId)}${crypto.randomUUID()}.${extension}`;

    return {
      key,
      uploadUrl: await presignPut(key, args.contentType, args.sizeBytes),
    };
  },
});

/**
 * Checks the uploaded logo's size in R2, saves it and deletes the old one. The
 * content type was fixed by the signed upload.
 */
export const confirm = action({
  args: { key: v.string() },
  returns: v.null(),
  handler: async (ctx, { key }) => {
    await ctx.runMutation(internal.brandLogo.checkKey, { key });

    const { status, sizeBytes } = await headObject(key);
    if (status !== 200 || sizeBytes === null) {
      throw new ConvexError("Your logo did not upload. Please try again.");
    }
    if (sizeBytes > PROFILE_IMAGE_MAX_BYTES) {
      await deleteObject(key);
      throw new ConvexError(`Your logo must be ${MAX_MB} MB or smaller.`);
    }

    const old: string | null = await ctx.runMutation(
      internal.brandLogo.saveLogo,
      { key },
    );
    if (old !== null) {
      await deleteObject(old);
    }
    return null;
  },
});

/** Removes the brand's logo, so its initials show instead. */
export const remove = action({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const old: string | null = await ctx.runMutation(
      internal.brandLogo.saveLogo,
      {},
    );
    if (old !== null) {
      await deleteObject(old);
    }
    return null;
  },
});

/**
 * A short-lived URL for a brand's logo: the brand's own (no `orderId`), or the
 * brand's on an order where the caller is the creator. Null when there is no
 * logo; throws when the caller may not see it.
 */
export const getUrl = action({
  args: { orderId: v.optional(v.id("orders")) },
  handler: async (
    ctx,
    { orderId },
  ): Promise<{ url: string; expiresAt: number } | null> => {
    const found: { key: string | null } | null = await ctx.runQuery(
      internal.brandLogo.logoKeyFor,
      { orderId },
    );
    if (found === null) {
      throw new ConvexError("This logo is not available.");
    }
    const { key } = found;
    if (key === null) {
      return null;
    }

    // Taken before signing, so it is never later than the real expiry.
    const expiresAt = Date.now() + PLAYBACK_URL_TTL_SECONDS * 1000;
    return { url: await presignGet(key), expiresAt };
  },
});
