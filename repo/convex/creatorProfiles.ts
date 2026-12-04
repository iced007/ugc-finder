import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  BIO_MAX_CHARS,
  DISPLAY_NAME_MAX_CHARS,
  DISPLAY_NAME_MIN_CHARS,
  MAX_SOCIAL_ACCOUNTS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
  SHIPPING_ADDRESS_MAX_CHARS,
} from "./lib/config";
import { normalizeBdPhone } from "./lib/couriers";
import { requireRole } from "./lib/roles";
import { preferredPayModel } from "./schema";
import {
  CATEGORIES,
  PLATFORMS,
  assertPlatformUrl,
  type Platform,
} from "./lib/validation";

/** A whole number, 0 or more, or a readable ConvexError. */
function assertCount(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new ConvexError(`${label} must be a whole number, 0 or more.`);
  }
}

const socialAccountValidator = v.object({
  platform: v.string(),
  pageUrl: v.string(),
  followerCount: v.number(),
  avgViews: v.number(),
});

/**
 * The signed-in creator's own profile, or null if not saved or not a creator.
 * Includes the private contactPhone.
 */
export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "creator") {
      return null;
    }

    const profile = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (profile === null) {
      return null;
    }

    return {
      ...profile,
      preferredPayModel: profile.preferredPayModel ?? ("either" as const),
    };
  },
});

export const upsertMine = mutation({
  args: {
    displayName: v.string(),
    bio: v.string(),
    categories: v.array(v.string()),
    pricePerVideo: v.number(),
    socialAccounts: v.array(socialAccountValidator),
    preferredPayModel: v.optional(preferredPayModel),
    contactPhone: v.optional(v.string()),
    shippingAddress: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["creator"]);

    const displayName = args.displayName.trim();
    const bio = args.bio.trim();

    if (
      displayName.length < DISPLAY_NAME_MIN_CHARS ||
      displayName.length > DISPLAY_NAME_MAX_CHARS
    ) {
      throw new ConvexError(
        `Display name must be ${DISPLAY_NAME_MIN_CHARS} to ${DISPLAY_NAME_MAX_CHARS} characters.`,
      );
    }
    if (bio.length === 0 || bio.length > BIO_MAX_CHARS) {
      throw new ConvexError(
        `Bio must be 1 to ${BIO_MAX_CHARS.toLocaleString("en-US")} characters.`,
      );
    }
    if (args.categories.length === 0) {
      throw new ConvexError("Choose at least one category.");
    }
    for (const category of args.categories) {
      if (!(CATEGORIES as readonly string[]).includes(category)) {
        throw new ConvexError(`Unknown category: ${category}.`);
      }
    }
    if (new Set(args.categories).size !== args.categories.length) {
      throw new ConvexError("Categories must not repeat.");
    }

    assertCount(args.pricePerVideo, "Price");
    if (
      args.pricePerVideo < PRICE_MIN_TAKA ||
      args.pricePerVideo > PRICE_MAX_TAKA
    ) {
      throw new ConvexError(
        `Price must be between ${PRICE_MIN_TAKA} and ${PRICE_MAX_TAKA} taka.`,
      );
    }

    if (args.socialAccounts.length === 0) {
      throw new ConvexError("Add at least one social account.");
    }
    if (args.socialAccounts.length > MAX_SOCIAL_ACCOUNTS) {
      throw new ConvexError(
        `Add up to ${MAX_SOCIAL_ACCOUNTS} social accounts.`,
      );
    }
    const socialAccounts = args.socialAccounts.map((account) => {
      if (!(PLATFORMS as readonly string[]).includes(account.platform)) {
        throw new ConvexError(`Unknown platform: ${account.platform}.`);
      }
      const pageUrl = account.pageUrl.trim();
      assertPlatformUrl(pageUrl, account.platform as Platform);
      assertCount(account.followerCount, "Followers");
      assertCount(account.avgViews, "Average views");
      return { ...account, pageUrl };
    });
    const platforms = socialAccounts.map((account) => account.platform);
    if (new Set(platforms).size !== platforms.length) {
      throw new ConvexError("Add each platform once.");
    }

    const phoneInput = args.contactPhone?.trim() ?? "";
    const contactPhone =
      phoneInput === "" ? undefined : normalizeBdPhone(phoneInput);
    if (contactPhone === null) {
      throw new ConvexError(
        "Enter a Bangladesh mobile number, for example 01712345678.",
      );
    }

    const shippingAddress = args.shippingAddress?.trim() || undefined;
    if (
      shippingAddress !== undefined &&
      shippingAddress.length > SHIPPING_ADDRESS_MAX_CHARS
    ) {
      throw new ConvexError(
        `Keep your address to ${SHIPPING_ADDRESS_MAX_CHARS} characters or fewer.`,
      );
    }

    const fields = {
      displayName,
      bio,
      categories: args.categories,
      pricePerVideo: args.pricePerVideo,
      socialAccounts,
      // undefined removes a cleared phone on patch.
      contactPhone,
      shippingAddress,
      // Left out when not sent, so an update keeps the saved choice.
      ...(args.preferredPayModel !== undefined && {
        preferredPayModel: args.preferredPayModel,
      }),
    };

    const existing = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (existing === null) {
      await ctx.db.insert("creatorProfiles", {
        userId: user._id,
        ...fields,
        approvedByAdmin: false,
      });
    } else {
      // approvedByAdmin is deliberately left untouched on update.
      await ctx.db.patch(existing._id, fields);
    }
  },
});
