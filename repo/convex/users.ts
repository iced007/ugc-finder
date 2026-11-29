import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { components, internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { requireUser } from "./lib/roles";

/** Creates the application user row for a new username-password account. */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    const userId = await ctx.db.insert("users", {});
    // The username is not passed in here. It is readable once sign-up commits.
    await ctx.scheduler.runAfter(0, internal.users.syncUsername, { userId });
    return userId;
  },
});

/** Copies the username from the auth component onto the user row. */
export const syncUsername = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }): Promise<null> => {
    const user = await ctx.db.get("users", userId);

    if (user === null || user.username !== undefined) {
      return null;
    }

    const username = await ctx.runQuery(
      components.authUsername.public.getUsername,
      { userId },
    );

    if (username !== null) {
      await ctx.db.patch("users", userId, { username });
    }

    return null;
  },
});

/** One-off: fills username for accounts created before the column existed. */
export const backfillUsernames = internalMutation({
  args: { cursor: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { cursor }): Promise<null> => {
    const { page, isDone, continueCursor } = await ctx.db
      .query("users")
      .paginate({ numItems: 100, cursor: cursor ?? null });

    for (const { _id: userId } of page) {
      await ctx.scheduler.runAfter(0, internal.users.syncUsername, { userId });
    }

    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.users.backfillUsernames, {
        cursor: continueCursor,
      });
    }

    return null;
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    // The token can outlive its session during sign-out, so check the session.
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    return user === null ? null : { _id: user._id, role: user.role };
  },
});

export const setRole = mutation({
  args: { role: v.union(v.literal("creator"), v.literal("brand")) },
  handler: async (ctx, { role }) => {
    const user = await requireUser(ctx);

    if (user.role !== undefined) {
      throw new Error("Your role has already been set.");
    }

    await ctx.db.patch(user._id, { role });
  },
});
