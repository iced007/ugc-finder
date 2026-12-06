import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { BUSINESS_NAME_MAX_CHARS, BUSINESS_NAME_MIN_CHARS } from "./lib/config";
import { normalizeBdPhone } from "./lib/couriers";
import { requireRole } from "./lib/roles";
import {
  CATEGORIES,
  assertPlatformUrl,
  type Platform,
} from "./lib/validation";

/**
 * The signed-in brand's own profile, or null if not saved or not a brand.
 * Includes the private brandEmail and contactPhone. When brandEmail is missing,
 * `accountEmail` carries the account's email for the form's pre-fill.
 */
export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "brand") {
      return null;
    }

    const profile = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (profile === null) {
      return null;
    }

    return {
      ...profile,
      accountEmail: profile.brandEmail === undefined ? user.email : undefined,
    };
  },
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed text, or undefined when empty. */
function optionalText(value: string | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? undefined : trimmed;
}

function optionalLink(value: string | undefined, platform: Platform) {
  const link = optionalText(value);

  if (link !== undefined) {
    assertPlatformUrl(link, platform);
  }
  return link;
}

export const upsertMine = mutation({
  args: {
    businessName: v.string(),
    category: v.string(),
    facebookPageUrl: v.optional(v.string()),
    instagramUrl: v.optional(v.string()),
    tiktokUrl: v.optional(v.string()),
    youtubeUrl: v.optional(v.string()),
    brandEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand"]);

    const businessName = args.businessName.trim();

    if (
      businessName.length < BUSINESS_NAME_MIN_CHARS ||
      businessName.length > BUSINESS_NAME_MAX_CHARS
    ) {
      throw new ConvexError(
        `Business name must be ${BUSINESS_NAME_MIN_CHARS} to ${BUSINESS_NAME_MAX_CHARS} characters.`,
      );
    }
    if (!(CATEGORIES as readonly string[]).includes(args.category)) {
      throw new ConvexError("Choose a category.");
    }

    const facebookPageUrl = optionalLink(args.facebookPageUrl, "facebook");
    const instagramUrl = optionalLink(args.instagramUrl, "instagram");
    const tiktokUrl = optionalLink(args.tiktokUrl, "tiktok");
    const youtubeUrl = optionalLink(args.youtubeUrl, "youtube");

    if (!facebookPageUrl && !instagramUrl && !tiktokUrl && !youtubeUrl) {
      throw new ConvexError("Add at least one social link for your business.");
    }

    let brandEmail = optionalText(args.brandEmail);
    if (brandEmail !== undefined) {
      if (!EMAIL_PATTERN.test(brandEmail)) {
        throw new ConvexError("Enter a valid email address.");
      }
      brandEmail = brandEmail.toLowerCase();
    }

    const phoneInput = optionalText(args.contactPhone);
    let contactPhone: string | undefined;
    if (phoneInput !== undefined) {
      contactPhone = normalizeBdPhone(phoneInput) ?? undefined;
      if (contactPhone === undefined) {
        throw new ConvexError(
          "Enter a Bangladesh mobile number, for example 01712345678.",
        );
      }
    }

    const fields = {
      businessName,
      category: args.category,
      facebookPageUrl,
      instagramUrl,
      tiktokUrl,
      youtubeUrl,
      brandEmail,
      contactPhone,
    };

    const existing = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (existing === null) {
      await ctx.db.insert("brandProfiles", { userId: user._id, ...fields });
    } else {
      // patch removes a field whose value is undefined, so cleared links go away.
      await ctx.db.patch(existing._id, fields);
    }
  },
});
