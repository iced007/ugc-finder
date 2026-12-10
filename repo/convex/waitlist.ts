import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { WAITLIST_EMAIL_MAX_LENGTH } from "./lib/config";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public: records whether a waitlist email belongs to a brand or a creator.
 * No sign-in, because sign-up is closed. Clerk holds the waitlist itself, whose
 * entries have no room for this. The first answer for an email is kept, and
 * nothing about any entry is returned.
 */
export const join = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("creator"), v.literal("brand")),
  },
  returns: v.null(),
  handler: async (ctx, { email, role }) => {
    const normalized = email.trim().toLowerCase();
    if (normalized.length > WAITLIST_EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(normalized)) {
      throw new ConvexError("Enter a valid email address.");
    }

    const existing = await ctx.db
      .query("waitlist")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();
    if (!existing) {
      await ctx.db.insert("waitlist", { email: normalized, role, createdAt: Date.now() });
    }
    return null;
  },
});
