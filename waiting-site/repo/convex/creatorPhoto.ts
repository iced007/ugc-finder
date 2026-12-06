import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import {
  DIRECTORY_PAGE_SIZE,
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

function photoPrefix(userId: Id<"users">) {
  return `creators/${userId}/photo/`;
}

async function requireCreatorProfile(ctx: MutationCtx) {
  const user = await requireRole(ctx, ["creator"]);
  const profile = await ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", user._id))
    .unique();

  if (profile === null) {
    throw new ConvexError("Save your creator profile first.");
  }
  return { user, profile };
}

/** Throws unless the caller is a creator with a profile and the image is allowed. */
export const allowUpload = internalMutation({
  args: { contentType: v.string(), sizeBytes: v.number() },
  handler: async (ctx, { contentType, sizeBytes }) => {
    const { user } = await requireCreatorProfile(ctx);

    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      throw new ConvexError("Upload a JPG, PNG or WebP image.");
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      throw new ConvexError("The file is empty or its size is invalid.");
    }
    if (sizeBytes > PROFILE_IMAGE_MAX_BYTES) {
      throw new ConvexError(`Your photo must be ${MAX_MB} MB or smaller.`);
    }
    return user._id;
  },
});

/** Throws unless the key is in the signed-in creator's photo folder. */
export const checkKey = internalMutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    const { user } = await requireCreatorProfile(ctx);

    if (!key.startsWith(photoPrefix(user._id))) {
      throw new ConvexError("This photo does not belong to you.");
    }
    return null;
  },
});

/** Saves the new photo key (or none) and returns the old one to delete. */
export const savePhoto = internalMutation({
  args: { key: v.optional(v.string()) },
  handler: async (ctx, { key }) => {
    const { user, profile } = await requireCreatorProfile(ctx);

    if (key !== undefined && !key.startsWith(photoPrefix(user._id))) {
      throw new ConvexError("This photo does not belong to you.");
    }
    await ctx.db.patch(profile._id, { photoKey: key });
    return profile.photoKey !== key ? (profile.photoKey ?? null) : null;
  },
});

/**
 * Photo keys the caller may see, by profile ID: approved creators for anyone,
 * the creator's own, and every one for admins. Internal: keys stay on the server.
 */
export const photoKeysFor = internalQuery({
  args: { profileIds: v.array(v.string()) },
  handler: async (ctx, { profileIds }) => {
    const userId = await getAuthUserId<"users">(ctx);
    const user = userId === null ? null : await ctx.db.get("users", userId);
    const found: { profileId: Id<"creatorProfiles">; key: string }[] = [];

    for (const raw of profileIds.slice(0, DIRECTORY_PAGE_SIZE)) {
      const profileId = ctx.db.normalizeId("creatorProfiles", raw);
      const profile =
        profileId === null
          ? null
          : await ctx.db.get("creatorProfiles", profileId);

      if (profile === null || profile.photoKey === undefined) {
        continue;
      }
      const allowed =
        profile.approvedByAdmin ||
        user?.role === "admin" ||
        (user !== null && profile.userId === user._id);
      if (allowed) {
        found.push({ profileId: profile._id, key: profile.photoKey });
      }
    }
    return found;
  },
});

/** A presigned PUT for a new photo. The upload is saved only by `confirm`. */
export const createUpload = action({
  args: { contentType: v.string(), sizeBytes: v.number() },
  handler: async (ctx, args): Promise<{ key: string; uploadUrl: string }> => {
    const userId: Id<"users"> = await ctx.runMutation(
      internal.creatorPhoto.allowUpload,
      args,
    );
    const extension = EXTENSIONS[args.contentType as ImageType];
    const key = `${photoPrefix(userId)}${crypto.randomUUID()}.${extension}`;

    return {
      key,
      uploadUrl: await presignPut(key, args.contentType, args.sizeBytes),
    };
  },
});

/**
 * Checks the uploaded photo's size in R2, saves it and deletes the old one. The
 * content type was fixed by the signed upload, which allows only
 * PROOF_CONTENT_TYPES.
 */
export const confirm = action({
  args: { key: v.string() },
  returns: v.null(),
  handler: async (ctx, { key }) => {
    await ctx.runMutation(internal.creatorPhoto.checkKey, { key });

    const { status, sizeBytes } = await headObject(key);
    if (status !== 200 || sizeBytes === null) {
      throw new ConvexError("Your photo did not upload. Please try again.");
    }
    if (sizeBytes > PROFILE_IMAGE_MAX_BYTES) {
      await deleteObject(key);
      throw new ConvexError(`Your photo must be ${MAX_MB} MB or smaller.`);
    }

    const old: string | null = await ctx.runMutation(
      internal.creatorPhoto.savePhoto,
      { key },
    );
    if (old !== null) {
      await deleteObject(old);
    }
    return null;
  },
});

/** Removes the creator's photo, so their initials show instead. */
export const remove = action({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const old: string | null = await ctx.runMutation(
      internal.creatorPhoto.savePhoto,
      {},
    );
    if (old !== null) {
      await deleteObject(old);
    }
    return null;
  },
});

/**
 * Public: short-lived photo URLs for up to DIRECTORY_PAGE_SIZE creator profile
 * IDs. Any caller gets approved creators' photos; a creator also gets its own;
 * admins get every one. Profiles with no photo, or that the caller may not
 * see, are left out. Never returns keys or user IDs.
 */
export const getUrls = action({
  args: { profileIds: v.array(v.string()) },
  handler: async (
    ctx,
    { profileIds },
  ): Promise<{ profileId: Id<"creatorProfiles">; url: string }[]> => {
    const found: { profileId: Id<"creatorProfiles">; key: string }[] =
      await ctx.runQuery(internal.creatorPhoto.photoKeysFor, { profileIds });

    return await Promise.all(
      found.map(async ({ profileId, key }) => ({
        profileId,
        url: await presignGet(key),
      })),
    );
  },
});
