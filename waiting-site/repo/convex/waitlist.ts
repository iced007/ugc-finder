import { ConvexError, v } from "convex/values";
import { mutation } from "./_generated/server";
import { WAITLIST_EMAIL_MAX_LENGTH } from "./lib/config";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Public: adds an email to the waitlist. No sign-in, because sign-up is closed.
 * Returns only whether the email was new; never reveals other entries.
 */
export const join = mutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("creator"), v.literal("brand")),
  },
  handler: async (ctx, { email, role }) => {
    const normalized = email.trim().toLowerCase();
    if (normalized.length > WAITLIST_EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(normalized)) {
      throw new ConvexError("Enter a valid email address.");
    }

    const existing = await ctx.db
      .query("waitlist")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .unique();
    if (existing) return { alreadyJoined: true };

    await ctx.db.insert("waitlist", { email: normalized, role, createdAt: Date.now() });
    return { alreadyJoined: false };
  },
});
