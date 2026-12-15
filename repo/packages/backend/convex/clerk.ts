import { v } from "convex/values";

import { internalMutation } from "./_generated/server";

/** The part of a Clerk webhook `user.*` payload that JORA reads. */
export type ClerkUserData = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  primary_email_address_id?: string | null;
  email_addresses?: {
    id: string;
    email_address: string;
    verification?: { status: string } | null;
  }[];
};

/**
 * The fields copied to `users`. The primary email is copied only when Clerk
 * marks it verified, because an unverified address may belong to someone else.
 */
export function clerkUserFields(data: ClerkUserData) {
  const primary = data.email_addresses?.find(
    (address) => address.id === data.primary_email_address_id,
  );
  const email =
    primary?.verification?.status === "verified"
      ? primary.email_address.toLowerCase()
      : undefined;
  const name =
    [data.first_name, data.last_name]
      .filter((part) => typeof part === "string" && part.trim() !== "")
      .join(" ")
      .trim() || undefined;

  return { clerkId: data.id, email, name };
}

/** Links a Clerk user to its `users` row, creating the row on first sight. */
export const upsertFromClerk = internalMutation({
  args: {
    clerkId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
  },
  returns: v.id("users"),
  handler: async (ctx, { clerkId, email, name }) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
      .unique();

    if (existing === null) {
      // No role and no username: both are picked on /onboarding.
      return await ctx.db.insert("users", { clerkId, email, name });
    }

    const changes: { email?: string; name?: string } = {};

    if (email !== undefined && email !== existing.email) {
      changes.email = email;
    }

    if (name !== undefined && name !== existing.name) {
      changes.name = name;
    }

    if (Object.keys(changes).length > 0) {
      await ctx.db.patch("users", existing._id, changes);
    }

    return existing._id;
  },
});

/**
 * Unlinks a deleted Clerk user. The profile itself is removed only through
 * DeleteProfile, so nothing else is deleted here.
 */
export const deleteFromClerk = internalMutation({
  args: { clerkId: v.string() },
  returns: v.null(),
  handler: async (ctx, { clerkId }) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
      .unique();

    if (existing !== null) {
      await ctx.db.patch("users", existing._id, { clerkId: undefined });
    }

    return null;
  },
});
