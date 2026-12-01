import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { components, internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { USERNAME_MAX_CHARS, USERNAME_MIN_CHARS } from "./lib/config";
import { requireUser } from "./lib/roles";

const USERNAME_PATTERN = new RegExp(
  `^[A-Za-z0-9_]{${USERNAME_MIN_CHARS},${USERNAME_MAX_CHARS}}$`,
);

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

/** Creates the application user row for a new email-password account. */
export const createUserEmail = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailPassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    const userId = await ctx.db.insert("users", {});
    // The address is not verified yet, so onEmailSignIn syncs it again.
    await ctx.scheduler.runAfter(0, internal.users.syncEmail, { userId });
    return userId;
  },
});

/** Creates the application user row for a new Google account. */
export const createUserGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: vGoogleProfile,
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const { email, emailVerified, name } = method.profile;

    // An unverified address may belong to someone else, so it is not stored.
    return await ctx.db.insert("users", {
      email: emailVerified ? email : undefined,
      name,
    });
  },
});

/** Runs on each email sign-in. The first one follows email validation. */
export const onEmailSignIn = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailPassword"),
      profile: v.object({}),
    }),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, { userId }): Promise<null> => {
    // Scheduled so a failed copy cannot reject the sign-in.
    await ctx.scheduler.runAfter(0, internal.users.syncEmail, { userId });
    return null;
  },
});

/** Copies the verified email from the email component onto the user row. */
export const syncEmail = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }): Promise<null> => {
    const user = await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    );

    if (email !== null && email !== user.email) {
      await ctx.db.patch("users", userId, { email });
    }

    return null;
  },
});

/** The caller's own email, or `email: null` when the account has none. */
export const myEmail = query({
  args: {},
  returns: v.union(
    v.object({ email: v.union(v.string(), v.null()) }),
    v.null(),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    const verified = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId },
    );

    return { email: verified ?? user.email ?? null };
  },
});

/** Copies the caller's new email onto their row after they confirm it. */
export const syncMyEmail = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx): Promise<null> => {
    const user = await requireUser(ctx);
    await ctx.scheduler.runAfter(0, internal.users.syncEmail, {
      userId: user._id,
    });
    return null;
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

    // first(), not unique(): legacy sign-up does not check this column.
    const owner = await ctx.db
      .query("users")
      .withIndex("by_username", (q) =>
        q.eq("username", username.toLowerCase()),
      )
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
      throw new Error("Your username has already been set.");
    }

    if (!USERNAME_PATTERN.test(username)) {
      throw new Error(
        `Use ${USERNAME_MIN_CHARS} to ${USERNAME_MAX_CHARS} letters, digits or _.`,
      );
    }

    const handle = username.toLowerCase();
    const owner = await ctx.db
      .query("users")
      .withIndex("by_username", (q) => q.eq("username", handle))
      .first();

    if (owner !== null) {
      throw new Error("That username is taken.");
    }

    await ctx.db.patch("users", user._id, { username: handle });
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
    }),
    v.null(),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user === null) {
      return null;
    }

    const { role } = user;
    const incomplete = { status: "incomplete" as const, role };
    const complete = { status: "complete" as const, role };

    if (role === undefined) {
      return incomplete;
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
      return brand === null ? incomplete : complete;
    }

    const creator = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (creator === null) {
      return incomplete;
    }

    const readySample = await ctx.db
      .query("sampleVideos")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .filter((q) => q.eq(q.field("status"), "ready"))
      .first();

    if (readySample === null) {
      return incomplete;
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
      throw new Error("Your role has already been set.");
    }

    await ctx.db.patch(user._id, { role });
  },
});
