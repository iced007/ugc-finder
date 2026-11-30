import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  MAX_PROOF_IMAGES,
  PLAYBACK_URL_TTL_SECONDS,
  PROOF_CONTENT_TYPES,
  PROOF_MAX_BYTES,
  STAY_UP_DAYS,
} from "./lib/config";
import { headObject, presignGet, presignPut } from "./lib/r2";
import { requireRole } from "./lib/roles";
import { assertHttpsUrl, PLATFORMS, type Platform } from "./lib/validation";
import { transition, type OrderActor } from "./orderMachine";

// A post link must be on its platform's own site, subdomains included.
const PLATFORM_HOSTS: Record<Platform, readonly string[]> = {
  facebook: ["facebook.com", "fb.watch"],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
};

function isPlatform(value: string): value is Platform {
  return (PLATFORMS as readonly string[]).includes(value);
}

function postOf(ctx: QueryCtx, orderId: Id<"orders">) {
  return ctx.db
    .query("posts")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .first();
}

async function profileOf(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** Throws unless the caller is the creator of this order, awaiting its post. */
async function requireOrderToPost(ctx: QueryCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["creator"]);
  const order = await ctx.db.get("orders", orderId);

  if (order === null || order.creatorId !== user._id) {
    throw new ConvexError("Order not found.");
  }
  if ((await postOf(ctx, orderId)) !== null) {
    throw new ConvexError("You already submitted this post.");
  }
  if (order.status !== "draft_approved") {
    throw new ConvexError("This order is not waiting for a post.");
  }

  return { user, order };
}

/** The trimmed link, or a thrown reason why it is not a post on `platform`. */
function checkPostUrl(value: string, platform: Platform) {
  const postUrl = value.trim();

  try {
    assertHttpsUrl(postUrl, "The post link");
  } catch (error) {
    throw new ConvexError((error as Error).message);
  }

  const { hostname } = new URL(postUrl);
  const hosts = PLATFORM_HOSTS[platform];

  if (
    !hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  ) {
    throw new ConvexError(`The post link must be on ${hosts.join(" or ")}.`);
  }

  return postUrl;
}

/** Throws unless the order's creator may upload this screenshot now. */
export const allowProofUpload = internalMutation({
  args: {
    orderId: v.id("orders"),
    contentType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, { orderId, contentType, sizeBytes }) => {
    await requireOrderToPost(ctx, orderId);

    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      throw new ConvexError("Upload a JPG, PNG or WebP image.");
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      throw new ConvexError("The file is empty or its size is invalid.");
    }
    if (sizeBytes > PROOF_MAX_BYTES) {
      throw new ConvexError(
        `Each screenshot must be ${PROOF_MAX_BYTES / (1024 * 1024)} MB or smaller.`,
      );
    }
  },
});

/** Records the creator's post and moves the order to `posted`. */
export const insertPost = internalMutation({
  args: {
    orderId: v.id("orders"),
    platform: v.string(),
    postUrl: v.string(),
    proofKeys: v.array(v.string()),
  },
  handler: async (ctx, { orderId, platform, postUrl, proofKeys }) => {
    const { user } = await requireOrderToPost(ctx, orderId);
    const profile = await profileOf(ctx, user._id);
    const listed = profile?.socialAccounts.some(
      (account) => account.platform === platform,
    );

    if (!listed || !isPlatform(platform)) {
      throw new ConvexError("Choose a platform from your profile.");
    }
    const url = checkPostUrl(postUrl, platform);

    if (proofKeys.length < 1 || proofKeys.length > MAX_PROOF_IMAGES) {
      throw new ConvexError(`Add 1 to ${MAX_PROOF_IMAGES} screenshots.`);
    }
    if (new Set(proofKeys).size !== proofKeys.length) {
      throw new ConvexError("Add each screenshot only once.");
    }
    const prefix = `orders/${orderId}/proof/`;
    if (!proofKeys.every((key) => key.startsWith(prefix))) {
      throw new ConvexError("A screenshot does not belong to this order.");
    }

    await ctx.db.insert("posts", {
      orderId,
      platform,
      postUrl: url,
      postedAt: Date.now(),
      proofKeys,
      status: "live",
    });
    await transition(ctx, orderId, "posted", "creator");
  },
});

/**
 * Starts the live period of a posted order, which releases the upfront share.
 * `liveUntil` counts from the posting time, so a slow confirmation never makes
 * the creator keep the post up longer. Callers check who may confirm.
 */
export async function confirmPost(
  ctx: MutationCtx,
  order: Doc<"orders">,
  actor: OrderActor,
) {
  const post = await postOf(ctx, order._id);

  if (post === null) {
    throw new Error("Post not found.");
  }

  await ctx.db.patch("posts", post._id, {
    liveUntil: post.postedAt + STAY_UP_DAYS * 24 * 60 * 60 * 1000,
    ...(actor === "brand" ? { brandConfirmedAt: Date.now() } : {}),
  });
  await transition(ctx, order._id, "live_period", actor);
}

export const confirm = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const user = await requireRole(ctx, ["brand"]);
    const order = await ctx.db.get("orders", orderId);

    if (order === null || order.brandId !== user._id) {
      throw new ConvexError("Order not found.");
    }
    if (order.status !== "posted") {
      throw new ConvexError("This post is not waiting for your confirmation.");
    }

    await confirmPost(ctx, order, "brand");
  },
});

/**
 * The order's post for its brand or creator, and for the creator the platforms
 * they can post on. Null for anyone else. Screenshot keys stay on the server.
 */
export const getForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId<"users">(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);
    const order = await ctx.db.get("orders", orderId);
    const isCreator = user?.role === "creator" && order?.creatorId === userId;
    const isBrand = user?.role === "brand" && order?.brandId === userId;

    if (!isCreator && !isBrand) {
      return null;
    }

    const profile = isCreator ? await profileOf(ctx, userId) : null;
    const creatorPlatforms = isCreator
      ? PLATFORMS.filter((platform) =>
          profile?.socialAccounts.some((a) => a.platform === platform),
        )
      : undefined;
    const post = await postOf(ctx, orderId);

    return {
      creatorPlatforms,
      post: post && {
        platform: post.platform,
        postUrl: post.postUrl,
        postedAt: post.postedAt,
        liveUntil: post.liveUntil,
        status: post.status,
        brandConfirmedAt: post.brandConfirmedAt,
        proofCount: post.proofKeys.length,
      },
    };
  },
});

type ProofType = (typeof PROOF_CONTENT_TYPES)[number];

const PROOF_EXTENSIONS: Record<ProofType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const createProofUploadUrl = action({
  args: {
    orderId: v.id("orders"),
    contentType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, args): Promise<{ key: string; uploadUrl: string }> => {
    // Throws unless the caller may upload this image for this order.
    await ctx.runMutation(internal.posts.allowProofUpload, args);

    const extension = PROOF_EXTENSIONS[args.contentType as ProofType];
    const key = `orders/${args.orderId}/proof/${crypto.randomUUID()}.${extension}`;
    const uploadUrl = await presignPut(key, args.contentType, args.sizeBytes);

    return { key, uploadUrl };
  },
});

/** Checks that the screenshots arrived, then records the post. */
export const submitPost = action({
  args: {
    orderId: v.id("orders"),
    platform: v.string(),
    postUrl: v.string(),
    proofKeys: v.array(v.string()),
  },
  handler: async (ctx, args): Promise<null> => {
    // Capped so a long list costs nothing; `insertPost` rejects it.
    for (const key of args.proofKeys.slice(0, MAX_PROOF_IMAGES)) {
      const { status } = await headObject(key);

      if (status !== 200) {
        throw new ConvexError(
          "A screenshot did not upload. Please add it again.",
        );
      }
    }

    await ctx.runMutation(internal.posts.insertPost, args);
    return null;
  },
});

/**
 * A post's screenshot keys, its order's parties and the caller (null if signed
 * out). No role check here: `getProofUrl` decides access.
 */
export const getForProof = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get("orders", orderId);
    const post = await postOf(ctx, orderId);

    if (order === null || post === null) {
      return null;
    }

    const userId = await getAuthUserId<"users">(ctx);
    const user = userId === null ? null : await ctx.db.get("users", userId);

    return {
      proofKeys: post.proofKeys,
      brandId: order.brandId,
      creatorId: order.creatorId,
      viewer: user === null ? null : { userId: user._id, role: user.role },
    };
  },
});

/**
 * A short-lived URL to view a screenshot, for the order's brand and creator and
 * for admins, at any order status.
 */
export const getProofUrl = action({
  args: {
    orderId: v.id("orders"),
    kind: v.literal("proof"),
    index: v.number(),
  },
  handler: async (
    ctx,
    { orderId, index },
  ): Promise<{ url: string; expiresAt: number }> => {
    const found = await ctx.runQuery(internal.posts.getForProof, { orderId });
    const viewer = found?.viewer;
    const allowed =
      viewer?.role === "admin" ||
      (viewer?.role === "brand" && viewer.userId === found?.brandId) ||
      (viewer?.role === "creator" && viewer.userId === found?.creatorId);
    const key = allowed ? found?.proofKeys[index] : undefined;

    if (key === undefined) {
      throw new ConvexError("This screenshot is not available.");
    }

    // Taken before signing, so it is never later than the real expiry.
    const expiresAt = Date.now() + PLAYBACK_URL_TTL_SECONDS * 1000;
    return { url: await presignGet(key), expiresAt };
  },
});
