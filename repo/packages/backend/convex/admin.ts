import { getAuthUserId } from "./lib/auth";
import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { approveDelivered } from "./deliveries";
import {
  ADMIN_PAGE_SIZE,
  LEDGER_RANGE_DAYS,
  ORDER_TEXT_MAX_CHARS,
} from "./lib/config";
import { ledgerTotals, type LedgerType } from "./lib/ledger";
import { notify } from "./lib/notify";
import { partialRefundSplit } from "./lib/orderRules";
import { requireRole } from "./lib/roles";
import { transition } from "./orderMachine";
import { orderStatus } from "./schema";

// usePaginatedQuery cannot take null, so non-admins get a finished page.
const EMPTY_PAGE = { page: [], isDone: true, continueCursor: "" };

const DAY_MS = 24 * 60 * 60 * 1000;

async function isAdmin(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return false;
  }

  return (await ctx.db.get("users", userId))?.role === "admin";
}

function creatorProfileOf(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

function brandProfileOf(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("brandProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** An order's newest sent video, if any. */
async function latestDelivery(ctx: QueryCtx, orderId: Id<"orders">) {
  const deliveries = await ctx.db
    .query("deliveries")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .order("desc")
    .collect();

  return deliveries.find((row) => row.status === "ready");
}

/** What to call a user who has no profile. */
async function fallbackName(ctx: QueryCtx, userId: Id<"users">) {
  return (await ctx.db.get("users", userId))?.username ?? "No profile";
}

/**
 * All orders, those in one status, or one brand's or creator's (`status` is then
 * ignored), newest first. An empty page if not admin.
 */
export const listOrders = query({
  args: {
    status: v.optional(orderStatus),
    party: v.optional(
      v.object({
        side: v.union(v.literal("brand"), v.literal("creator")),
        userId: v.id("users"),
      }),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { status, party, paginationOpts }) => {
    if (!(await isAdmin(ctx))) {
      return EMPTY_PAGE;
    }

    const table = ctx.db.query("orders");
    const orders =
      party?.side === "brand"
        ? table.withIndex("by_brand", (q) => q.eq("brandId", party.userId))
        : party?.side === "creator"
          ? table.withIndex("by_creator", (q) =>
              q.eq("creatorId", party.userId),
            )
          : status === undefined
            ? table
            : table.withIndex("by_status", (q) => q.eq("status", status));
    const result = await orders.order("desc").paginate(paginationOpts);
    const page = await Promise.all(
      result.page.map(async (order) => {
        const brief = await ctx.db.get("briefs", order.briefId);
        const brand = await brandProfileOf(ctx, order.brandId);
        const creator = await creatorProfileOf(ctx, order.creatorId);

        return {
          _id: order._id,
          status: order.status,
          orderType: order.orderType,
          price: order.price,
          held: (await ledgerTotals(ctx, order._id)).remaining,
          createdAt: order._creationTime,
          title: brief?.title ?? "",
          businessName:
            brand?.businessName ?? (await fallbackName(ctx, order.brandId)),
          displayName:
            creator?.displayName ?? (await fallbackName(ctx, order.creatorId)),
        };
      }),
    );

    return { ...result, page };
  },
});

/**
 * Creators and then brands whose name matches, at most ADMIN_PAGE_SIZE of each.
 * Empty for a blank name, null if not admin.
 */
export const searchPeople = query({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    const name = args.name.trim();

    if (name === "") {
      return [];
    }

    const creators = await ctx.db
      .query("creatorProfiles")
      .withSearchIndex("search_name", (q) => q.search("displayName", name))
      .take(ADMIN_PAGE_SIZE);
    const brands = await ctx.db
      .query("brandProfiles")
      .withSearchIndex("search_name", (q) => q.search("businessName", name))
      .take(ADMIN_PAGE_SIZE);

    return [
      ...creators.map(({ userId, displayName }) => ({
        side: "creator" as const,
        userId,
        name: displayName,
      })),
      ...brands.map(({ userId, businessName }) => ({
        side: "brand" as const,
        userId,
        name: businessName,
      })),
    ];
  },
});

/**
 * Money totals over the last `days` days, or all time when missing, or null if
 * not admin. `heldNow` is always all time.
 */
export const ledgerSummary = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, { days }) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    if (
      days !== undefined &&
      !LEDGER_RANGE_DAYS.some((range) => range === days)
    ) {
      throw new ConvexError("Unknown range.");
    }

    const since = days === undefined ? 0 : Date.now() - days * DAY_MS;
    const all = await ctx.db.query("ledgerEntries").collect();
    const inRange = all.filter((entry) => entry.createdAt >= since);
    const sum = (entries: typeof all, type: LedgerType) =>
      entries
        .filter((entry) => entry.type === type)
        .reduce((total, entry) => total + entry.amount, 0);
    const holds = inRange.filter((entry) => entry.type === "hold");

    return {
      paidIn: sum(inRange, "hold"),
      fees: sum(inRange, "fee"),
      released: sum(inRange, "release"),
      refunded: sum(inRange, "refund"),
      orders: new Set(holds.map((entry) => entry.orderId)).size,
      heldNow:
        sum(all, "hold") -
        sum(all, "release") -
        sum(all, "fee") -
        sum(all, "refund"),
    };
  },
});

/**
 * Ledger entries, or those of one type, newest first. An empty page if not
 * admin.
 */
export const listLedger = query({
  args: {
    type: v.optional(
      v.union(
        v.literal("hold"),
        v.literal("release"),
        v.literal("fee"),
        v.literal("refund"),
      ),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { type, paginationOpts }) => {
    if (!(await isAdmin(ctx))) {
      return EMPTY_PAGE;
    }

    const entries =
      type === undefined
        ? ctx.db.query("ledgerEntries")
        : ctx.db
            .query("ledgerEntries")
            .withIndex("by_type", (q) => q.eq("type", type));
    const result = await entries.order("desc").paginate(paginationOpts);
    const page = await Promise.all(
      result.page.map(async (entry) => {
        const order = await ctx.db.get("orders", entry.orderId);
        const brief = order && (await ctx.db.get("briefs", order.briefId));

        return {
          _id: entry._id,
          type: entry.type,
          amount: entry.amount,
          createdAt: entry.createdAt,
          orderId: entry.orderId,
          title: brief?.title ?? "",
          status: order?.status,
        };
      }),
    );

    return { ...result, page };
  },
});

/**
 * Open disputes, oldest first, with what an admin needs to decide one, or null
 * if not admin. No storage keys.
 */
export const listDisputes = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    const disputes = await ctx.db
      .query("disputes")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .collect();
    const rows = await Promise.all(
      disputes.map(async (dispute) => {
        const order = await ctx.db.get("orders", dispute.orderId);

        if (order === null) {
          return null;
        }

        const brief = await ctx.db.get("briefs", order.briefId);
        const brand = await brandProfileOf(ctx, order.brandId);
        const creator = await creatorProfileOf(ctx, order.creatorId);
        const latest = await latestDelivery(ctx, order._id);

        return {
          disputeId: dispute._id,
          orderId: order._id,
          reason: dispute.reason,
          fromStatus: dispute.fromStatus,
          createdAt: dispute.createdAt,
          orderType: order.orderType,
          price: order.price,
          platformFee: order.platformFee,
          held: (await ledgerTotals(ctx, order._id)).remaining,
          revisionsUsed: order.revisionsUsed,
          title: brief?.title ?? "",
          requirements: brief?.requirements ?? "",
          businessName:
            brand?.businessName ?? (await fallbackName(ctx, order.brandId)),
          displayName:
            creator?.displayName ?? (await fallbackName(ctx, order.creatorId)),
          delivery: latest
            ? {
                deliveryId: latest._id,
                version: latest.version,
                notes: latest.notes,
              }
            : null,
        };
      }),
    );

    return rows.filter((row) => row !== null);
  },
});

/**
 * Ends an open dispute: a full or partial refund, another revision (the note is
 * the feedback, and no free revision is used) or a release to the creator.
 */
export const resolveDispute = mutation({
  args: {
    disputeId: v.id("disputes"),
    outcome: v.union(
      v.literal("refund"),
      v.literal("partial_refund"),
      v.literal("revision"),
      v.literal("release"),
    ),
    note: v.string(),
    refundAmount: v.optional(v.number()),
  },
  handler: async (ctx, { disputeId, outcome, refundAmount, ...args }) => {
    await requireRole(ctx, ["admin"]);

    const dispute = await ctx.db.get("disputes", disputeId);
    const order = dispute && (await ctx.db.get("orders", dispute.orderId));

    if (dispute?.status !== "open" || order?.status !== "disputed") {
      throw new ConvexError("This dispute is already closed.");
    }

    const note = args.note.trim();

    if (note === "") {
      throw new ConvexError("Write a note about the decision.");
    }
    if (note.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }
    if (outcome === "partial_refund" && refundAmount === undefined) {
      throw new ConvexError("Enter the amount to refund.");
    }
    if (outcome !== "partial_refund" && refundAmount !== undefined) {
      throw new ConvexError("Only a partial refund takes an amount.");
    }

    if (outcome === "refund" || outcome === "partial_refund") {
      if (refundAmount !== undefined) {
        const { remaining } = await ledgerTotals(ctx, order._id);

        // The machine's own check, with a message the admin gets to see.
        try {
          const { price, platformFee } = order;
          partialRefundSplit(price, platformFee, remaining, refundAmount);
        } catch (error) {
          throw new ConvexError((error as Error).message);
        }
      }
      await transition(
        ctx,
        order._id,
        "refunded",
        "admin",
        undefined,
        refundAmount,
      );
    } else if (outcome === "revision") {
      const latest = await latestDelivery(ctx, order._id);

      if (latest === undefined) {
        throw new ConvexError("There is no video to revise.");
      }
      await ctx.db.insert("revisions", {
        orderId: order._id,
        deliveryId: latest._id,
        feedback: note,
        createdAt: Date.now(),
      });
      await transition(ctx, order._id, "revision_requested", "admin");
    } else if (order.orderType === "deliver_to_brand") {
      await approveDelivered(ctx, order._id, "admin");
    } else {
      await transition(ctx, order._id, "draft_approved", "admin");
    }

    await ctx.db.patch("disputes", disputeId, {
      status: "resolved",
      resolution: note,
    });
  },
});

function eventsQuery(
  ctx: QueryCtx,
  orderId?: Id<"orders">,
  actor?: Doc<"orderEvents">["actor"],
) {
  const events = ctx.db.query("orderEvents");

  if (orderId !== undefined) {
    const ofOrder = events
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .order("desc");

    // The one allowed .filter: an order has few events.
    return actor === undefined
      ? ofOrder
      : ofOrder.filter((q) => q.eq(q.field("actor"), actor));
  }

  return actor === undefined
    ? events.order("desc")
    : events.withIndex("by_actor", (q) => q.eq("actor", actor)).order("desc");
}

/** Runs `load` only once for each key. */
function once<Key, Value>(load: (key: Key) => Promise<Value>) {
  const loaded = new Map<Key, Promise<Value>>();

  return (key: Key) => {
    const value = loaded.get(key) ?? load(key);
    loaded.set(key, value);
    return value;
  };
}

/**
 * Order status changes, newest first: all of them, one actor's or one order's.
 * An empty page if not admin, or if `orderId` is not an order ID.
 */
export const listEvents = query({
  args: {
    // A string, so a malformed ID gives an empty page instead of an error.
    orderId: v.optional(v.string()),
    actor: v.optional(
      v.union(
        v.literal("brand"),
        v.literal("creator"),
        v.literal("admin"),
        v.literal("system"),
      ),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { orderId, actor, paginationOpts }) => {
    if (!(await isAdmin(ctx))) {
      return EMPTY_PAGE;
    }

    const id =
      orderId === undefined ? undefined : ctx.db.normalizeId("orders", orderId);

    if (id === null) {
      return EMPTY_PAGE;
    }

    const result = await eventsQuery(ctx, id, actor).paginate(paginationOpts);
    const orderOf = once((key: Id<"orders">) => ctx.db.get("orders", key));
    const briefOf = once((key: Id<"briefs">) => ctx.db.get("briefs", key));
    const brandNameOf = once(
      async (key: Id<"users">) =>
        (await brandProfileOf(ctx, key))?.businessName ??
        (await fallbackName(ctx, key)),
    );
    const creatorNameOf = once(
      async (key: Id<"users">) =>
        (await creatorProfileOf(ctx, key))?.displayName ??
        (await fallbackName(ctx, key)),
    );
    const page = await Promise.all(
      result.page.map(async (event) => {
        const order = await orderOf(event.orderId);
        const brief = order && (await briefOf(order.briefId));

        return {
          _id: event._id,
          createdAt: event.createdAt,
          orderId: event.orderId,
          from: event.from,
          to: event.to,
          actor: event.actor,
          title: brief?.title ?? "",
          businessName: order ? await brandNameOf(order.brandId) : "No profile",
          displayName: order
            ? await creatorNameOf(order.creatorId)
            : "No profile",
        };
      }),
    );

    return { ...result, page };
  },
});

/**
 * The notes between an order's brand and creator, newest first, with who sent
 * each. Empty if `orderId` is not an order, null if not admin. No user IDs.
 */
export const listOrderNotes = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    const orderId = ctx.db.normalizeId("orders", args.orderId);
    const order = orderId && (await ctx.db.get("orders", orderId));

    if (!order) {
      return [];
    }

    const brandName =
      (await brandProfileOf(ctx, order.brandId))?.businessName ??
      (await fallbackName(ctx, order.brandId));
    const creatorName =
      (await creatorProfileOf(ctx, order.creatorId))?.displayName ??
      (await fallbackName(ctx, order.creatorId));
    // Not paginated: an order holds at most MAX_NOTES_PER_ORDER notes.
    const notes = await ctx.db
      .query("messages")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .order("desc")
      .collect();

    return notes.map(({ _id, body, createdAt, senderId }) => {
      const fromBrand = senderId === order.brandId;

      return {
        _id,
        body,
        createdAt,
        side: fromBrand ? ("brand" as const) : ("creator" as const),
        senderName: fromBrand ? brandName : creatorName,
      };
    });
  },
});

/** The part of a user's profile the admin list shows, or null. */
async function profileSummary(ctx: QueryCtx, { _id, role }: Doc<"users">) {
  if (role === "creator") {
    const profile = await creatorProfileOf(ctx, _id);

    return (
      profile && {
        displayName: profile.displayName,
        pricePerVideo: profile.pricePerVideo,
        approved: profile.approvedByAdmin,
      }
    );
  }

  if (role === "brand") {
    const profile = await brandProfileOf(ctx, _id);

    return profile && { businessName: profile.businessName };
  }

  return null;
}

/**
 * All users, or those with one role ("none" is no role yet), newest first. An
 * empty page if not admin.
 */
export const listUsers = query({
  args: {
    role: v.optional(
      v.union(
        v.literal("creator"),
        v.literal("brand"),
        v.literal("admin"),
        v.literal("none"),
      ),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { role, paginationOpts }) => {
    if (!(await isAdmin(ctx))) {
      return EMPTY_PAGE;
    }

    const users =
      role === undefined
        ? ctx.db.query("users")
        : ctx.db
            .query("users")
            .withIndex("by_role", (q) =>
              q.eq("role", role === "none" ? undefined : role),
            );
    const result = await users.order("desc").paginate(paginationOpts);
    const page = await Promise.all(
      result.page.map(async (user) => ({
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user._creationTime,
        profile: await profileSummary(ctx, user),
      })),
    );

    return { ...result, page };
  },
});

/** Creator profiles by approval state with ready samples, or null if not admin. */
export const listCreators = query({
  args: { approved: v.boolean() },
  handler: async (ctx, { approved }) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    const profiles = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_approved", (q) => q.eq("approvedByAdmin", approved))
      .collect();

    return await Promise.all(
      profiles.map(async (profile) => {
        const samples = await ctx.db
          .query("sampleVideos")
          .withIndex("by_creator", (q) => q.eq("creatorId", profile.userId))
          .order("desc")
          .collect();
        const ready = samples.filter((sample) => sample.status === "ready");

        return {
          _id: profile._id,
          displayName: profile.displayName,
          bio: profile.bio,
          categories: profile.categories,
          pricePerVideo: profile.pricePerVideo,
          socialAccounts: profile.socialAccounts,
          hasUnfinished: ready.length < samples.length,
          samples: ready.map((sample) => ({
            _id: sample._id,
            reviewStatus: sample.reviewStatus ?? "approved",
          })),
        };
      }),
    );
  },
});

/**
 * Uploaded samples of approved creators waiting for review, or null if not
 * admin.
 */
export const listSamplesForReview = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return null;
    }

    const samples = await ctx.db
      .query("sampleVideos")
      .withIndex("by_review", (q) =>
        q.eq("reviewStatus", "pending").eq("status", "ready"),
      )
      .collect();
    const waiting = await Promise.all(
      samples.map(async (sample) => {
        const profile = await ctx.db
          .query("creatorProfiles")
          .withIndex("by_user", (q) => q.eq("userId", sample.creatorId))
          .unique();

        return profile?.approvedByAdmin
          ? {
              _id: sample._id,
              profileId: profile._id,
              displayName: profile.displayName,
            }
          : null;
      }),
    );

    return waiting.filter((sample) => sample !== null);
  },
});

export const setSampleReview = mutation({
  args: {
    sampleId: v.id("sampleVideos"),
    decision: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, { sampleId, decision }) => {
    await requireRole(ctx, ["admin"]);

    const sample = await ctx.db.get("sampleVideos", sampleId);

    if (sample === null) {
      throw new ConvexError("Sample not found.");
    }

    await ctx.db.patch("sampleVideos", sampleId, { reviewStatus: decision });
    await notify(ctx, sample.creatorId, {
      kind: "sample_reviewed",
      outcome: decision,
    });
  },
});

export const setCreatorApproval = mutation({
  args: { profileId: v.id("creatorProfiles"), approved: v.boolean() },
  handler: async (ctx, { profileId, approved }) => {
    await requireRole(ctx, ["admin"]);

    const profile = await ctx.db.get("creatorProfiles", profileId);

    if (profile === null) {
      throw new ConvexError("Creator profile not found.");
    }

    await ctx.db.patch("creatorProfiles", profileId, {
      approvedByAdmin: approved,
    });

    if (approved && !profile.approvedByAdmin) {
      await notify(ctx, profile.userId, { kind: "profile_approved" });
    }

    // Approval covers the samples the creator has now; declined ones stay so.
    if (approved) {
      const samples = await ctx.db
        .query("sampleVideos")
        .withIndex("by_creator", (q) => q.eq("creatorId", profile.userId))
        .collect();

      for (const sample of samples) {
        if (sample.reviewStatus === "pending") {
          await ctx.db.patch("sampleVideos", sample._id, {
            reviewStatus: "approved",
          });
        }
      }
    }
  },
});
