import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  type MutationCtx,
} from "./_generated/server";
import {
  ACCEPT_WINDOW_HOURS,
  AUTO_APPROVE_DAYS,
  SEED_SAMPLE_COUNT,
  SEED_USERNAME_PREFIX,
  STAY_UP_DAYS,
} from "./lib/config";
import { deliveryDeadlineFrom, platformFeeFor } from "./lib/orderRules";
import { headObject } from "./lib/r2";
import {
  SEED_BRANDS,
  SEED_BRIEF_LEAD_DAYS,
  SEED_BRIEF_TITLE_PREFIX,
  SEED_CREATORS,
  SEED_ORDERS,
  SEED_SAMPLE_SECONDS,
  SEED_SAMPLES_PER_CREATOR as SAMPLES_PER_CREATOR,
} from "./lib/seedData";
import { assertNonNegativeInt } from "./lib/validation";
import { transition, type OrderStatus } from "./orderMachine";

// Demo data for dev deployments (7.1a, 7.1b). Every function is internal and refuses
// to run unless the Convex env var ALLOW_SEED is "true".

const SEED_KEY_PREFIX = "samples/seed/";

function assertSeedAllowed(): void {
  if (process.env.ALLOW_SEED !== "true") {
    throw new Error("Seeding is off. Set ALLOW_SEED to true on dev only.");
  }
}

async function seedUsers(ctx: MutationCtx) {
  return await ctx.db
    .query("users")
    .withIndex("by_username", (q) =>
      q
        .gte("username", SEED_USERNAME_PREFIX)
        .lt("username", `${SEED_USERNAME_PREFIX}￿`),
    )
    .collect();
}

/** HEADs the owner's seed objects and inserts demo people with the ones found. */
export const run = internalAction({
  args: {},
  handler: async (ctx) => {
    assertSeedAllowed();
    const samples: { key: string; sizeBytes: number }[] = [];
    for (let n = 1; n <= SEED_SAMPLE_COUNT; n++) {
      const key = `${SEED_KEY_PREFIX}${n}.mp4`;
      const { sizeBytes } = await headObject(key);
      if (sizeBytes !== null) {
        samples.push({ key, sizeBytes });
      }
    }
    await ctx.runMutation(internal.seed.insertPeople, { samples });
    return { samples: samples.length };
  },
});

export const insertPeople = internalMutation({
  args: {
    samples: v.array(v.object({ key: v.string(), sizeBytes: v.number() })),
  },
  handler: async (ctx, { samples }) => {
    assertSeedAllowed();
    for (const sample of samples) {
      if (!sample.key.startsWith(SEED_KEY_PREFIX)) {
        throw new Error("Seed samples must be under samples/seed/.");
      }
      assertNonNegativeInt(sample.sizeBytes, "Sample size");
    }
    if ((await seedUsers(ctx)).length > 0) {
      throw new Error("Demo data already exists.");
    }

    const now = Date.now();
    let next = 0;
    let leftPending = false;
    for (const creator of SEED_CREATORS) {
      const userId = await ctx.db.insert("users", {
        role: "creator",
        username: `${SEED_USERNAME_PREFIX}${creator.username}`,
        name: creator.displayName,
      });
      await ctx.db.insert("creatorProfiles", {
        userId,
        displayName: creator.displayName,
        bio: creator.bio,
        categories: creator.categories,
        pricePerVideo: creator.pricePerVideo,
        socialAccounts: creator.socialAccounts,
        approvedByAdmin: creator.approved,
      });
      if (samples.length === 0) continue;
      for (let i = 0; i < SAMPLES_PER_CREATOR; i++) {
        const sample = samples[next % samples.length];
        next++;
        // One sample of an approved creator waits for admin review.
        const pending =
          creator.approved && !leftPending && i === SAMPLES_PER_CREATOR - 1;
        if (pending) leftPending = true;
        await insertSample(ctx, userId, sample, pending, now);
      }
    }

    for (const brand of SEED_BRANDS) {
      const userId = await ctx.db.insert("users", {
        role: "brand",
        username: `${SEED_USERNAME_PREFIX}${brand.username}`,
        name: brand.businessName,
      });
      await ctx.db.insert("brandProfiles", {
        userId,
        businessName: brand.businessName,
        facebookPageUrl: brand.facebookPageUrl,
        category: brand.category,
      });
    }

    return { creators: SEED_CREATORS.length, brands: SEED_BRANDS.length };
  },
});

async function insertSample(
  ctx: MutationCtx,
  creatorId: Id<"users">,
  sample: { key: string; sizeBytes: number },
  pending: boolean,
  createdAt: number,
) {
  await ctx.db.insert("sampleVideos", {
    creatorId,
    key: sample.key,
    contentType: "video/mp4",
    sizeBytes: sample.sizeBytes,
    durationSeconds: SEED_SAMPLE_SECONDS,
    status: "ready",
    reviewStatus: pending ? "pending" : "approved",
    createdAt,
  });
}

/**
 * Deletes demo orders (any with a demo user on either side) and their rows,
 * seed briefs left with no orders, then demo users, their profiles and sample
 * rows. R2 objects stay.
 */
export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    assertSeedAllowed();
    const users = await seedUsers(ctx);
    const orders = new Map<Id<"orders">, Doc<"orders">>();
    for (const user of users) {
      for (const order of await ordersOf(ctx, user._id)) {
        orders.set(order._id, order);
      }
    }

    const briefIds = new Set<Id<"briefs">>();
    for (const order of orders.values()) {
      briefIds.add(order.briefId);
      for (const table of ORDER_CHILD_TABLES) {
        const rows = await ctx.db
          .query(table)
          .withIndex("by_order", (q) => q.eq("orderId", order._id))
          .collect();
        for (const row of rows) {
          await ctx.db.delete(row._id);
        }
      }
      await ctx.db.delete(order._id);
    }

    const demoIds = new Set<Id<"users">>(users.map((user) => user._id));
    let briefs = 0;
    for (const briefId of briefIds) {
      const brief = await ctx.db.get(briefId);
      if (brief === null) continue;
      const left = await ctx.db
        .query("orders")
        .withIndex("by_brief", (q) => q.eq("briefId", briefId))
        .first();
      const ours =
        demoIds.has(brief.brandId) ||
        brief.title.startsWith(SEED_BRIEF_TITLE_PREFIX);
      if (left === null && ours) {
        await ctx.db.delete(briefId);
        briefs++;
      }
    }

    for (const user of users) {
      const creatorProfiles = await ctx.db
        .query("creatorProfiles")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      const brandProfiles = await ctx.db
        .query("brandProfiles")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      const samples = await ctx.db
        .query("sampleVideos")
        .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
        .collect();
      const ownBriefs = await ctx.db
        .query("briefs")
        .withIndex("by_brand", (q) => q.eq("brandId", user._id))
        .collect();
      for (const row of [
        ...creatorProfiles,
        ...brandProfiles,
        ...samples,
        ...ownBriefs,
      ]) {
        await ctx.db.delete(row._id);
      }
      briefs += ownBriefs.length;
      await ctx.db.delete(user._id);
    }
    return { users: users.length, orders: orders.size, briefs };
  },
});

const ORDER_CHILD_TABLES = [
  "orderEvents",
  "ledgerEntries",
  "deliveries",
  "posts",
  "messages",
] as const;

async function ordersOf(ctx: MutationCtx, userId: Id<"users">) {
  const asBrand = await ctx.db
    .query("orders")
    .withIndex("by_brand", (q) => q.eq("brandId", userId))
    .collect();
  const asCreator = await ctx.db
    .query("orders")
    .withIndex("by_creator", (q) => q.eq("creatorId", userId))
    .collect();
  return [...asBrand, ...asCreator];
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// The steps from `draft` to each target. Every step goes through `transition`.
const POST_PATH: readonly OrderStatus[] = [
  "awaiting_payment",
  "paid_in_escrow",
  "in_progress",
  "draft_submitted",
  "draft_approved",
  "posted",
  "live_period",
  "completed",
];
const DELIVER_PATH: readonly OrderStatus[] = [
  "awaiting_payment",
  "paid_in_escrow",
  "in_progress",
  "delivered",
  "approved",
  "paid_out",
];
const ACTOR: Partial<Record<OrderStatus, "brand" | "creator" | "system">> = {
  awaiting_payment: "brand",
  paid_in_escrow: "brand",
  in_progress: "creator",
  draft_submitted: "creator",
  delivered: "creator",
  draft_approved: "brand",
  posted: "creator",
  live_period: "brand",
  completed: "brand",
  approved: "brand",
  paid_out: "system",
};

async function namedUser(
  ctx: MutationCtx,
  username: string | undefined,
  role: "brand" | "creator",
) {
  if (username === undefined) return null;
  const user = await ctx.db
    .query("users")
    .withIndex("by_username", (q) =>
      q.eq("username", username.trim().toLowerCase()),
    )
    .unique();
  if (user === null) {
    throw new Error(`No user named ${username}.`);
  }
  if (user.role !== role) {
    throw new Error(`${username} is not a ${role}.`);
  }
  const profile =
    role === "brand"
      ? await ctx.db
          .query("brandProfiles")
          .withIndex("by_user", (q) => q.eq("userId", user._id))
          .first()
      : await ctx.db
          .query("creatorProfiles")
          .withIndex("by_user", (q) => q.eq("userId", user._id))
          .first();
  if (profile === null) {
    throw new Error(`${username} has no ${role} profile.`);
  }
  return user;
}

/**
 * Inserts the demo orders and walks each from `draft` to its target through the
 * state machine. The first four use the named brand and the last four the named
 * creator; every other side is a demo user. No timers are scheduled.
 */
export const insertOrders = internalMutation({
  args: {
    brandUsername: v.optional(v.string()),
    creatorUsername: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertSeedAllowed();
    const namedBrand = await namedUser(ctx, args.brandUsername, "brand");
    const namedCreator = await namedUser(ctx, args.creatorUsername, "creator");

    const users = await seedUsers(ctx);
    const demoBrands = users.filter((user) => user.role === "brand");
    const demoCreators: { user: Doc<"users">; price: number }[] = [];
    let seedSample: Doc<"sampleVideos"> | null = null;
    for (const user of users) {
      if (user.role !== "creator") continue;
      const profile = await ctx.db
        .query("creatorProfiles")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .first();
      if (profile?.approvedByAdmin) {
        demoCreators.push({ user, price: profile.pricePerVideo });
      }
      seedSample ??= await ctx.db
        .query("sampleVideos")
        .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
        .first();
    }
    if (demoBrands.length === 0 || demoCreators.length === 0) {
      throw new Error("No demo people. Run seed:run first.");
    }
    if (seedSample === null) {
      throw new Error("No seed samples. Upload them and run seed:run first.");
    }
    for (const user of users) {
      if ((await ordersOf(ctx, user._id)).length > 0) {
        throw new Error("Demo orders already exist.");
      }
    }

    let creatorPrice: number | null = null;
    if (namedCreator !== null) {
      const profile = await ctx.db
        .query("creatorProfiles")
        .withIndex("by_user", (q) => q.eq("userId", namedCreator._id))
        .first();
      creatorPrice = profile?.pricePerVideo ?? null;
    }

    const now = Date.now();
    const half = SEED_ORDERS.length / 2;
    for (const [i, seed] of SEED_ORDERS.entries()) {
      const demoCreator = demoCreators[i % demoCreators.length];
      const brandId =
        i < half && namedBrand !== null
          ? namedBrand._id
          : demoBrands[i % demoBrands.length]._id;
      const useNamedCreator = i >= half && namedCreator !== null;
      const creatorId = useNamedCreator
        ? namedCreator._id
        : demoCreator.user._id;
      const price =
        useNamedCreator && creatorPrice !== null
          ? creatorPrice
          : demoCreator.price;

      const deadline = now + SEED_BRIEF_LEAD_DAYS * DAY_MS;
      const briefId = await ctx.db.insert("briefs", {
        brandId,
        title: seed.title,
        product: seed.product,
        goals: seed.goals,
        tone: seed.tone,
        requirements: seed.requirements,
        referenceLinks: [],
        deadline,
        productType: "none",
      });
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: seed.orderType,
        price,
        platformFee: platformFeeFor(price),
        status: "draft",
        revisionsUsed: 0,
      });

      const path =
        seed.orderType === "deliver_to_brand" ? DELIVER_PATH : POST_PATH;
      const steps = path.slice(0, path.indexOf(seed.target) + 1);
      if (steps.length === 0) {
        throw new Error(`No path to ${seed.target}.`);
      }
      for (const to of steps) {
        await transition(ctx, orderId, to, ACTOR[to] ?? "system", {
          ...stepFields(to, deadline, now),
        });
        if (to === "draft_submitted" || to === "delivered") {
          await ctx.db.insert("deliveries", {
            orderId,
            originalKey: seedSample.key,
            previewKey: seedSample.key,
            version: 1,
            contentType: seedSample.contentType,
            sizeBytes: seedSample.sizeBytes,
            durationSeconds: seedSample.durationSeconds,
            status: "ready",
            createdAt: now,
          });
        }
      }
      if (seed.orderType === "post_on_page" && steps.includes("posted")) {
        await insertPost(ctx, orderId, seed.platform, seed.target, now);
      }
    }
    return { orders: SEED_ORDERS.length };
  },
});

// Deadlines and decision times each step sets, as the real flows set them.
function stepFields(to: OrderStatus, briefDeadline: number, now: number) {
  switch (to) {
    case "paid_in_escrow":
      return { acceptDeadline: now + ACCEPT_WINDOW_HOURS * HOUR_MS };
    case "in_progress":
      return { deliveryDeadline: deliveryDeadlineFrom(briefDeadline, now) };
    case "draft_submitted":
    case "delivered":
    case "posted":
      return { autoApproveAt: now + AUTO_APPROVE_DAYS * DAY_MS };
    case "draft_approved":
    case "live_period":
    case "completed":
    case "approved":
      return { autoApproveAt: undefined };
    default:
      return {};
  }
}

async function insertPost(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  platform: Doc<"posts">["platform"],
  target: OrderStatus,
  now: number,
) {
  // A finished order's post went up longer ago than the stay-up period.
  const postedAt =
    target === "completed" ? now - (STAY_UP_DAYS + 1) * DAY_MS : now - DAY_MS;
  const confirmed = target === "live_period" || target === "completed";
  await ctx.db.insert("posts", {
    orderId,
    platform,
    postUrl: `https://example.com/demo-post/${orderId}`,
    postedAt,
    proofKeys: [],
    status: target === "completed" ? "completed" : "live",
    ...(confirmed
      ? {
          liveUntil: postedAt + STAY_UP_DAYS * DAY_MS,
          brandConfirmedAt: postedAt + HOUR_MS,
        }
      : {}),
    ...(target === "completed" ? { insightsKeys: [], insightsAt: now } : {}),
  });
}
