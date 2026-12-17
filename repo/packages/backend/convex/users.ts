import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { deleteSignIn } from "./lib/accounts";
import {
  UPLOAD_URL_TTL_SECONDS,
  USERNAME_MAX_CHARS,
  USERNAME_MIN_CHARS,
} from "./lib/config";
import { requireRole, requireUser } from "./lib/roles";
import { isBrandProfileComplete } from "./lib/brandProfile";
import { isCreatorProfileComplete } from "./lib/creatorProfile";
import { isOpenStatus } from "./orderMachine";

const USERNAME_PATTERN = new RegExp(
  `^[A-Za-z0-9_]{${USERNAME_MIN_CHARS},${USERNAME_MAX_CHARS}}$`,
);

/**
 * The caller's own email, or `email: null` when the account has none.
 */
export const myEmail = query({
  args: {},
  returns: v.union(
    v.object({
      email: v.union(v.string(), v.null()),
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    return {
      email: user.email ?? null,
    };
  },
});

/** Public: says only whether a username is valid and not taken. */
export const isUsernameAvailable = query({
  args: { username: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { username }) => {
    if (!USERNAME_PATTERN.test(username)) {
      return false;
    }

    // first(), not unique(): the index does not enforce uniqueness.
    const owner = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", username.toLowerCase()))
      .first();

    return owner === null;
  },
});

/** Sets the signed-in user's handle, once. */
export const setUsername = mutation({
  args: { username: v.string() },
  returns: v.null(),
  handler: async (ctx, { username }) => {
    const user = await requireUser(ctx);

    if (user.username !== undefined) {
      throw new ConvexError("Your username has already been set.");
    }

    if (!USERNAME_PATTERN.test(username)) {
      throw new ConvexError(
        `Use ${USERNAME_MIN_CHARS} to ${USERNAME_MAX_CHARS} letters, digits or _.`,
      );
    }

    const handle = username.toLowerCase();
    const owner = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", handle))
      .first();

    if (owner !== null) {
      throw new ConvexError("That username is taken.");
    }

    await ctx.db.patch("users", user._id, { username: handle });
    return null;
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    // The token can outlive its session during sign-out, so check the session.
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    return user === null
      ? null
      : { _id: user._id, role: user.role, username: user.username };
  },
});

/** The caller's own profile completeness, for the badge shown across the site. */
export const profileStatus = query({
  args: {},
  returns: v.union(
    v.object({
      status: v.union(
        v.literal("incomplete"),
        v.literal("pending_review"),
        v.literal("complete"),
      ),
      role: v.optional(
        v.union(v.literal("creator"), v.literal("brand"), v.literal("admin")),
      ),
      // The first thing still to do, when the status is "incomplete".
      missing: v.optional(
        v.union(
          v.literal("role"),
          v.literal("brand_profile"),
          v.literal("creator_profile"),
          v.literal("social_account"),
          v.literal("sample"),
        ),
      ),
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    const { role } = user;
    const incomplete = (
      missing:
        | "role"
        | "brand_profile"
        | "creator_profile"
        | "social_account"
        | "sample",
    ) => ({ status: "incomplete" as const, role, missing });
    const complete = { status: "complete" as const, role };

    if (role === undefined) {
      return incomplete("role");
    }

    // Admins have no profile to fill in.
    if (role === "admin") {
      return complete;
    }

    if (role === "brand") {
      const brand = await ctx.db
        .query("brandProfiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      return isBrandProfileComplete(brand)
        ? complete
        : incomplete("brand_profile");
    }

    const creator = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (creator === null) {
      return incomplete("creator_profile");
    }
    if (!isCreatorProfileComplete(creator)) {
      return incomplete("social_account");
    }

    const readySample = await ctx.db
      .query("sampleVideos")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .filter((q) => q.eq(q.field("status"), "ready"))
      .first();

    if (readySample === null) {
      return incomplete("sample");
    }

    return creator.approvedByAdmin
      ? complete
      : { status: "pending_review" as const, role };
  },
});

export const setRole = mutation({
  args: { role: v.union(v.literal("creator"), v.literal("brand")) },
  handler: async (ctx, { role }) => {
    const user = await requireUser(ctx);

    if (user.role !== undefined) {
      throw new ConvexError("Your role has already been set.");
    }

    await ctx.db.patch(user._id, { role });
  },
});

/**
 * Permanently deletes the caller's account, profile, samples, unpaid orders and
 * unused briefs. Finished orders stay, since they are also the other side's
 * money record. Rejected while a paid order is still open.
 */
export const deleteMine = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { _id: userId } = await requireRole(ctx, ["creator", "brand"]);
    const orders = [
      ...(await ctx.db
        .query("orders")
        .withIndex("by_brand", (q) => q.eq("brandId", userId))
        .collect()),
      ...(await ctx.db
        .query("orders")
        .withIndex("by_creator", (q) => q.eq("creatorId", userId))
        .collect()),
    ];
    const unpaid = orders.filter(
      ({ status }) =>
        status === "draft" ||
        status === "offered" ||
        status === "awaiting_payment",
    );

    if (
      orders.some(
        (order) => isOpenStatus(order.status) && !unpaid.includes(order),
      )
    ) {
      throw new ConvexError(
        "You have a paid order in progress. Finish it, then delete your profile.",
      );
    }

    // No money has moved on these, so nothing needs keeping.
    for (const order of unpaid) {
      for (const table of ["orderEvents", "messages"] as const) {
        const rows = await ctx.db
          .query(table)
          .withIndex("by_order", (q) => q.eq("orderId", order._id))
          .collect();
        for (const row of rows) {
          await ctx.db.delete(row._id);
        }
      }
      await ctx.db.delete("orders", order._id);
    }

    const samples = await ctx.db
      .query("sampleVideos")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .collect();
    for (const { _id, key, createdAt } of samples) {
      await ctx.db.delete("sampleVideos", _id);
      await ctx.scheduler.runAfter(
        0,
        internal.sampleActions.deleteStoredObject,
        { key },
      );
      // An upload URL that still works could put the file back.
      const uploadExpiresAt = createdAt + UPLOAD_URL_TTL_SECONDS * 1000;
      if (uploadExpiresAt > Date.now()) {
        await ctx.scheduler.runAt(
          uploadExpiresAt,
          internal.sampleActions.deleteStoredObject,
          { key },
        );
      }
    }

    const briefs = await ctx.db
      .query("briefs")
      .withIndex("by_brand", (q) => q.eq("brandId", userId))
      .collect();
    for (const { _id } of briefs) {
      const kept = await ctx.db
        .query("orders")
        .withIndex("by_brief", (q) => q.eq("briefId", _id))
        .first();
      if (kept === null) {
        await ctx.db.delete("briefs", _id);
      }
    }

    for (const table of ["creatorProfiles", "brandProfiles"] as const) {
      const profiles = await ctx.db
        .query(table)
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const { _id } of profiles) {
        await ctx.db.delete(_id);
      }
    }

    await deleteSignIn(ctx, userId);
    await ctx.db.delete("users", userId);
    return null;
  },
});
