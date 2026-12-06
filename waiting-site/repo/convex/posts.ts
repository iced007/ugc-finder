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
  AUTO_APPROVE_DAYS,
  MAX_PROOF_IMAGES,
  ORDER_TEXT_MAX_CHARS,
  PLAYBACK_URL_TTL_SECONDS,
  PROOF_CONTENT_TYPES,
  PROOF_MAX_BYTES,
  STAY_UP_DAYS,
} from "./lib/config";
import { ledgerTotals } from "./lib/ledger";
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

const proofKind = v.union(
  v.literal("proof"),
  v.literal("insights"),
  v.literal("removal"),
);

type ProofKind = typeof proofKind.type;

/** Throws unless the caller is this order's `role` and its post is live. */
async function requireLivePost(
  ctx: QueryCtx,
  orderId: Id<"orders">,
  role: "creator" | "brand",
) {
  const user = await requireRole(ctx, [role]);
  const order = await ctx.db.get("orders", orderId);
  const ownerId = role === "creator" ? order?.creatorId : order?.brandId;

  if (order === null || ownerId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  const post = await postOf(ctx, orderId);

  if (order.status !== "live_period" || post?.liveUntil === undefined) {
    throw new ConvexError("This post is not in its live period.");
  }

  return { order, post, liveUntil: post.liveUntil };
}

/** When a brand decision that starts now is made for the brand. */
function autoApproveTime() {
  return Date.now() + AUTO_APPROVE_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * The post, if its creator may send insights for it now: optional, after
 * `liveUntil`, while the order is live or once it has completed.
 */
async function requireInsightsDue(ctx: QueryCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["creator"]);
  const order = await ctx.db.get("orders", orderId);

  if (order === null || order.creatorId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  const post = await postOf(ctx, orderId);

  if (
    (order.status !== "live_period" && order.status !== "completed") ||
    post?.liveUntil === undefined
  ) {
    throw new ConvexError("This post is not in its live period.");
  }
  if (Date.now() < post.liveUntil) {
    throw new ConvexError("Send your insights after the live period ends.");
  }
  if (post.insightsAt !== undefined) {
    throw new ConvexError("You already sent your insights.");
  }

  return post;
}

/**
 * The post, if its brand may report a problem with it now: a direct-hire order
 * that is `posted`, or live before `liveUntil`, with no report waiting.
 */
async function requireRemovable(ctx: QueryCtx, orderId: Id<"orders">) {
  const user = await requireRole(ctx, ["brand"]);
  const order = await ctx.db.get("orders", orderId);

  if (order === null || order.brandId !== user._id) {
    throw new ConvexError("Order not found.");
  }

  const post = await postOf(ctx, orderId);
  const reportable =
    post !== null &&
    order.payModel === undefined &&
    (order.status === "posted" ||
      (order.status === "live_period" &&
        post.liveUntil !== undefined &&
        Date.now() < post.liveUntil));

  if (!reportable) {
    throw new ConvexError("This post can't be reported now.");
  }
  if (post.removalStatus === "pending") {
    throw new ConvexError("A report is already waiting for an admin.");
  }

  return post;
}

/** Throws unless these are 1 to the limit of this order's `kind` uploads. */
function checkKeys(orderId: Id<"orders">, kind: ProofKind, keys: string[]) {
  if (keys.length < 1 || keys.length > MAX_PROOF_IMAGES) {
    throw new ConvexError(`Add 1 to ${MAX_PROOF_IMAGES} screenshots.`);
  }
  if (new Set(keys).size !== keys.length) {
    throw new ConvexError("Add each screenshot only once.");
  }
  const prefix = `orders/${orderId}/${kind}/`;
  if (!keys.every((key) => key.startsWith(prefix))) {
    throw new ConvexError("A screenshot does not belong to this order.");
  }
}

/** Throws unless every screenshot has arrived in R2. */
async function requireUploaded(keys: string[]) {
  // Capped so a long list costs nothing; `checkKeys` rejects it.
  for (const key of keys.slice(0, MAX_PROOF_IMAGES)) {
    const { status } = await headObject(key);

    if (status !== 200) {
      throw new ConvexError(
        "A screenshot did not upload. Please add it again.",
      );
    }
  }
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

/**
 * Throws unless the caller may upload this screenshot now: `proof` and
 * `insights` come from the creator, `removal` from the brand.
 */
export const allowProofUpload = internalMutation({
  args: {
    orderId: v.id("orders"),
    kind: proofKind,
    contentType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, { orderId, kind, contentType, sizeBytes }) => {
    const requireTurn = {
      proof: requireOrderToPost,
      insights: requireInsightsDue,
      removal: requireRemovable,
    };
    await requireTurn[kind](ctx, orderId);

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

    checkKeys(orderId, "proof", proofKeys);

    await ctx.db.insert("posts", {
      orderId,
      platform,
      postUrl: url,
      postedAt: Date.now(),
      proofKeys,
      status: "live",
    });
    const autoApproveAt = autoApproveTime();
    await transition(ctx, orderId, "posted", "creator", { autoApproveAt });
    await ctx.scheduler.runAt(
      autoApproveAt,
      internal.orderTimers.autoConfirmPost,
      { orderId },
    );
  },
});

/** Throws unless an admin is deciding a removal report that is waiting. */
async function requireWaitingReport(ctx: QueryCtx, orderId: Id<"orders">) {
  await requireRole(ctx, ["admin"]);
  const order = await ctx.db.get("orders", orderId);
  const post = await postOf(ctx, orderId);

  if (
    order === null ||
    (order.status !== "posted" && order.status !== "live_period") ||
    post?.removalStatus !== "pending"
  ) {
    throw new ConvexError("There is no removal report waiting.");
  }

  return { order, post };
}

/**
 * The admin accepts a post report on a `posted` or live order, which refunds
 * everything still held.
 */
export const approveRemoval = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { post } = await requireWaitingReport(ctx, orderId);

    await ctx.db.patch("posts", post._id, {
      status: "removed_early",
      removalStatus: "approved",
      removalReviewedAt: Date.now(),
    });
    await transition(ctx, orderId, "removed_early", "admin", {
      autoApproveAt: undefined,
    });
  },
});

/**
 * The admin turns a post report down, and the order carries on: a `posted`
 * order goes live at once (paying the first part), and a live order past
 * `liveUntil` completes at once. A live order before `liveUntil` keeps its
 * completion timer.
 */
export const rejectRemoval = mutation({
  args: { orderId: v.id("orders"), reason: v.string() },
  handler: async (ctx, args) => {
    const { order, post } = await requireWaitingReport(ctx, args.orderId);
    const reason = args.reason.trim();

    if (reason === "") {
      throw new ConvexError("Write why the report is rejected.");
    }
    if (reason.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The reason must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }

    await ctx.db.patch("posts", post._id, {
      removalStatus: "rejected",
      removalRejectReason: reason,
      removalReviewedAt: Date.now(),
    });

    if (order.status === "posted") {
      await confirmPost(ctx, order, "system");
    } else if (post.liveUntil !== undefined && post.liveUntil <= Date.now()) {
      await completePost(ctx, order, "system");
    }
  },
});

/**
 * Removal reports waiting for an admin, oldest first. Null for anyone else. No
 * user IDs or storage keys.
 */
export const listRemovalReports = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);
    const user = userId === null ? null : await ctx.db.get("users", userId);

    if (user?.role !== "admin") {
      return null;
    }

    const posts = await ctx.db
      .query("posts")
      .withIndex("by_removalStatus", (q) => q.eq("removalStatus", "pending"))
      .collect();
    // By report time, which is not the order the posts were made in.
    posts.sort((a, b) => (a.removedAt ?? 0) - (b.removedAt ?? 0));

    const reports = await Promise.all(
      posts.map(async (post) => {
        const order = await ctx.db.get("orders", post.orderId);

        if (order === null) {
          return null;
        }

        const brief = await ctx.db.get("briefs", order.briefId);
        const brand = await ctx.db
          .query("brandProfiles")
          .withIndex("by_user", (q) => q.eq("userId", order.brandId))
          .unique();
        const creator = await profileOf(ctx, order.creatorId);

        return {
          orderId: order._id,
          title: brief?.title ?? "",
          businessName: brand?.businessName ?? "",
          displayName: creator?.displayName ?? "",
          platform: post.platform,
          postUrl: post.postUrl,
          postedAt: post.postedAt,
          liveUntil: post.liveUntil,
          removedAt: post.removedAt,
          proofCount: post.proofKeys.length,
          insightsCount: post.insightsKeys?.length ?? 0,
          removalCount: post.removalKeys?.length ?? 0,
          held: (await ledgerTotals(ctx, order._id)).remaining,
        };
      }),
    );

    return reports.filter((report) => report !== null);
  },
});

/**
 * Records the creator's optional insights screenshots. The status does not
 * change, and no timer depends on them.
 */
export const saveInsights = internalMutation({
  args: { orderId: v.id("orders"), keys: v.array(v.string()) },
  handler: async (ctx, { orderId, keys }) => {
    const post = await requireInsightsDue(ctx, orderId);
    checkKeys(orderId, "insights", keys);

    await ctx.db.patch("posts", post._id, {
      insightsKeys: keys,
      insightsAt: Date.now(),
    });
  },
});

/**
 * Records the brand's report of a missing, wrong or removed post, for an admin
 * to decide. No money moves, and neither payment happens while it waits.
 */
export const saveRemoval = internalMutation({
  args: { orderId: v.id("orders"), keys: v.array(v.string()) },
  handler: async (ctx, { orderId, keys }) => {
    const post = await requireRemovable(ctx, orderId);
    checkKeys(orderId, "removal", keys);

    await ctx.db.patch("posts", post._id, {
      removalKeys: keys,
      removedAt: Date.now(),
      removalStatus: "pending",
      removalRejectReason: undefined,
      removalReviewedAt: undefined,
    });
    await ctx.db.patch("orders", orderId, { autoApproveAt: undefined });
  },
});

/**
 * Starts the live period of a posted order, which releases the upfront share,
 * and schedules completion at `liveUntil` (now, if that has passed).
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

  const liveUntil = post.postedAt + STAY_UP_DAYS * 24 * 60 * 60 * 1000;

  await ctx.db.patch("posts", post._id, {
    liveUntil,
    ...(actor === "brand" ? { brandConfirmedAt: Date.now() } : {}),
  });
  await transition(ctx, order._id, "live_period", actor, {
    autoApproveAt: undefined,
  });
  await ctx.scheduler.runAt(
    Math.max(liveUntil, Date.now()),
    internal.orderTimers.autoComplete,
    { orderId: order._id },
  );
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
    if ((await postOf(ctx, orderId))?.removalStatus === "pending") {
      throw new ConvexError("A report is waiting for an admin.");
    }

    await confirmPost(ctx, order, "brand");
  },
});

/**
 * Completes a live post's order, which releases the rest of the money. Callers
 * check who may complete it and that the insights arrived.
 */
export async function completePost(
  ctx: MutationCtx,
  order: Doc<"orders">,
  actor: OrderActor,
) {
  const post = await postOf(ctx, order._id);

  if (post === null) {
    throw new Error("Post not found.");
  }

  await ctx.db.patch("posts", post._id, { status: "completed" });
  await transition(ctx, order._id, "completed", actor, {
    autoApproveAt: undefined,
  });
}

export const complete = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, { orderId }) => {
    const { order, post } = await requireLivePost(ctx, orderId, "brand");

    if (post.removalStatus === "pending") {
      throw new ConvexError("A removal report is waiting for an admin.");
    }
    if (post.insightsAt === undefined) {
      throw new ConvexError("The creator hasn't sent the insights yet.");
    }

    await completePost(ctx, order, "brand");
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
      autoApproveAt: order?.autoApproveAt,
      post: post && {
        platform: post.platform,
        postUrl: post.postUrl,
        postedAt: post.postedAt,
        liveUntil: post.liveUntil,
        status: post.status,
        brandConfirmedAt: post.brandConfirmedAt,
        proofCount: post.proofKeys.length,
        insightsAt: post.insightsAt,
        insightsCount: post.insightsKeys?.length ?? 0,
        removedAt: post.removedAt,
        removalCount: post.removalKeys?.length ?? 0,
        removalStatus: post.removalStatus,
        removalRejectReason: post.removalRejectReason,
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
    kind: proofKind,
    contentType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, args): Promise<{ key: string; uploadUrl: string }> => {
    // Throws unless the caller may upload this image for this order.
    await ctx.runMutation(internal.posts.allowProofUpload, args);

    const extension = PROOF_EXTENSIONS[args.contentType as ProofType];
    const key = `orders/${args.orderId}/${args.kind}/${crypto.randomUUID()}.${extension}`;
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
    await requireUploaded(args.proofKeys);
    await ctx.runMutation(internal.posts.insertPost, args);
    return null;
  },
});

export const submitInsights = action({
  args: { orderId: v.id("orders"), keys: v.array(v.string()) },
  handler: async (ctx, args): Promise<null> => {
    await requireUploaded(args.keys);
    await ctx.runMutation(internal.posts.saveInsights, args);
    return null;
  },
});

export const reportRemoval = action({
  args: { orderId: v.id("orders"), keys: v.array(v.string()) },
  handler: async (ctx, args): Promise<null> => {
    await requireUploaded(args.keys);
    await ctx.runMutation(internal.posts.saveRemoval, args);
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
      keys: {
        proof: post.proofKeys,
        insights: post.insightsKeys ?? [],
        removal: post.removalKeys ?? [],
      },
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
    kind: proofKind,
    index: v.number(),
  },
  handler: async (
    ctx,
    { orderId, kind, index },
  ): Promise<{ url: string; expiresAt: number }> => {
    const found = await ctx.runQuery(internal.posts.getForProof, { orderId });
    const viewer = found?.viewer;
    const allowed =
      viewer?.role === "admin" ||
      (viewer?.role === "brand" && viewer.userId === found?.brandId) ||
      (viewer?.role === "creator" && viewer.userId === found?.creatorId);
    const key = allowed ? found?.keys[kind][index] : undefined;

    if (key === undefined) {
      throw new ConvexError("This screenshot is not available.");
    }

    // Taken before signing, so it is never later than the real expiry.
    const expiresAt = Date.now() + PLAYBACK_URL_TTL_SECONDS * 1000;
    return { url: await presignGet(key), expiresAt };
  },
});
