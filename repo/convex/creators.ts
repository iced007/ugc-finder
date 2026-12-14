import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { internalMutation, query } from "./_generated/server";
import {
  DIRECTORY_PAGE_SIZE,
  DIRECTORY_SCAN_LIMIT,
  SITEMAP_MAX_CREATORS,
} from "./lib/config";
import { publicTrackRecord } from "./lib/trackRecord";
import { isPublicSample } from "./samples";

// Fields are listed one by one so new columns stay private by default.
function publicFields(profile: Doc<"creatorProfiles">) {
  return {
    displayName: profile.displayName,
    bio: profile.bio,
    categories: profile.categories,
    pricePerVideo: profile.pricePerVideo,
    socialAccounts: profile.socialAccounts.map((account) => ({
      platform: account.platform,
      pageUrl: account.pageUrl,
      followerCount: account.followerCount,
      avgViews: account.avgViews,
    })),
    // Rates and totals only; the stored counts stay private.
    trackRecord: publicTrackRecord(profile.trackRecord),
    preferredPayModel: profile.preferredPayModel ?? ("either" as const),
    completedOrders: profile.completedOrders ?? 0,
  };
}

/**
 * Public: one approved creator's profile and public sample IDs, or null if the
 * ID is malformed, unknown or not approved. Never returns user IDs or keys.
 */
export const getPublic = query({
  args: { profileId: v.string() },
  handler: async (ctx, args) => {
    const profileId = ctx.db.normalizeId("creatorProfiles", args.profileId);

    if (profileId === null) {
      return null;
    }

    const profile = await ctx.db.get("creatorProfiles", profileId);

    if (profile === null || !profile.approvedByAdmin) {
      return null;
    }

    const samples = await ctx.db
      .query("sampleVideos")
      .withIndex("by_creator", (q) => q.eq("creatorId", profile.userId))
      .collect();

    return {
      ...publicFields(profile),
      sampleIds: samples.filter(isPublicSample).map((sample) => sample._id),
    };
  },
});

/**
 * Public: the profile IDs of up to SITEMAP_MAX_CREATORS approved creators, for
 * sitemap.xml (S.2). Returns nothing else: no names, user IDs or keys.
 */
export const listForSitemap = query({
  args: {},
  handler: async (ctx) => {
    const profiles = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_approved", (q) => q.eq("approvedByAdmin", true))
      .take(SITEMAP_MAX_CREATORS);

    return profiles.map((profile) => ({ profileId: profile._id }));
  },
});

/**
 * Public: one page (counted from 0) of approved creators matching the filters,
 * most completed orders first, then newest profile first (10.12). Looks at no
 * more than DIRECTORY_SCAN_LIMIT profiles and sorts them in memory. Never returns user IDs,
 * sample IDs or keys.
 */
export const listPublic = query({
  args: {
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    platform: v.optional(v.string()),
    minPrice: v.optional(v.number()),
    maxPrice: v.optional(v.number()),
    minFollowers: v.optional(v.number()),
    page: v.number(),
  },
  handler: async (ctx, args) => {
    const { category, platform, minPrice, maxPrice, minFollowers } = args;
    const search = args.search?.trim();
    const profiles = ctx.db.query("creatorProfiles");
    const scanned = await (
      search
        ? profiles.withSearchIndex("search_name", (q) =>
            q.search("displayName", search).eq("approvedByAdmin", true),
          )
        : profiles.withIndex("by_approved", (q) =>
            q.eq("approvedByAdmin", true),
          )
    ).take(DIRECTORY_SCAN_LIMIT);

    const matches = scanned.filter(
      (profile) =>
        (category === undefined || profile.categories.includes(category)) &&
        (platform === undefined ||
          profile.socialAccounts.some(
            (account) => account.platform === platform,
          )) &&
        (minPrice === undefined || profile.pricePerVideo >= minPrice) &&
        (maxPrice === undefined || profile.pricePerVideo <= maxPrice) &&
        (minFollowers === undefined ||
          profile.socialAccounts.some(
            (account) => account.followerCount >= minFollowers,
          )),
    );
    matches.sort(
      (a, b) =>
        (b.completedOrders ?? 0) - (a.completedOrders ?? 0) ||
        b._creationTime - a._creationTime,
    );
    const start = Math.max(0, Math.floor(args.page)) * DIRECTORY_PAGE_SIZE;
    const end = start + DIRECTORY_PAGE_SIZE;

    return {
      creators: await Promise.all(
        matches.slice(start, end).map(async (profile) => ({
          profileId: profile._id,
          ...publicFields(profile),
          // The public app handle; never the user ID.
          handle:
            (await ctx.db.get("users", profile.userId))?.username ?? null,
        })),
      ),
      hasMore: matches.length > end,
    };
  },
});

/**
 * Sets every creator's `completedOrders` from their `completed` and `paid_out`
 * orders. Safe to run again. Run once after deploying 10.12:
 * `npx convex run creators:backfillCompletedOrders`.
 */
export const backfillCompletedOrders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const profiles = await ctx.db.query("creatorProfiles").collect();

    for (const profile of profiles) {
      const orders = await ctx.db
        .query("orders")
        .withIndex("by_creator", (q) => q.eq("creatorId", profile.userId))
        .collect();
      const completedOrders = orders.filter(
        (order) => order.status === "completed" || order.status === "paid_out",
      ).length;

      await ctx.db.patch("creatorProfiles", profile._id, { completedOrders });
    }

    return profiles.length;
  },
});
