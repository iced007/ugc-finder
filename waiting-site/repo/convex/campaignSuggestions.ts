import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import {
  CAMPAIGN_SUGGESTION_COUNT,
  CAMPAIGN_SUGGESTION_SCAN_LIMIT,
} from "./lib/config";
import { rankFor } from "./lib/ranks";

// Orders in these statuses no longer take a slot (as in campaignOrders.ts).
const FREED_SLOT: Doc<"orders">["status"][] = [
  "cancelled",
  "declined",
  "expired",
];

const MODEL_LABELS = {
  fixed_bonus: "fixed price",
  pay_per_view: "pay per view",
} as const;

/** Self-reported views per follower across all the creator's accounts. */
function selfReportedEngagement(profile: Doc<"creatorProfiles">) {
  const followers = profile.socialAccounts.reduce(
    (sum, account) => sum + account.followerCount,
    0,
  );
  const views = profile.socialAccounts.reduce(
    (sum, account) => sum + account.avgViews,
    0,
  );

  return followers > 0 ? { rate: views / followers, verified: false } : null;
}

/** "4.1% engagement (self-reported)", or "(verified)" once Phase 9 checks it. */
export function engagementReason(engagement: {
  rate: number;
  verified: boolean;
}) {
  return `${(engagement.rate * 100).toFixed(1)}% engagement (${
    engagement.verified ? "verified" : "self-reported"
  })`;
}

/**
 * The signed-in brand's best-matched creators for one of its open campaigns,
 * best first, with the reasons each was picked and the open slots left. Null
 * for anyone else or a campaign that is not open. Sorted by category match
 * with the brand profile, then completed orders, then engagement, then a
 * preferred pay model that fits the campaign. Engagement is self-reported
 * until Phase 9 verifies it. Looks at no more than
 * CAMPAIGN_SUGGESTION_SCAN_LIMIT approved profiles.
 */
export const listForCampaign = query({
  args: { campaignId: v.id("campaigns") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId<"users">(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);
    const campaign = await ctx.db.get("campaigns", args.campaignId);

    if (
      user?.role !== "brand" ||
      campaign === null ||
      campaign.brandId !== user._id ||
      campaign.status !== "open"
    ) {
      return null;
    }

    const brand = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();
    const category = brand?.category;
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .collect();
    const applications = await ctx.db
      .query("applications")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .collect();
    const taken = new Set<string>([
      ...orders.map((order) => order.creatorId),
      ...applications.map((application) => application.creatorId),
    ]);
    const slotsLeft = Math.max(
      0,
      campaign.slots -
        orders.filter((order) => !FREED_SLOT.includes(order.status)).length,
    );

    const profiles = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_approved", (q) => q.eq("approvedByAdmin", true))
      .take(CAMPAIGN_SUGGESTION_SCAN_LIMIT);

    const allowed = new Set<string>(campaign.platforms);
    const scored = profiles
      .filter(
        (profile) =>
          !taken.has(profile.userId) &&
          profile.socialAccounts.some((account) =>
            allowed.has(account.platform),
          ),
      )
      .map((profile) => {
        const preferredPayModel = profile.preferredPayModel ?? "either";
        const completedOrders = profile.completedOrders ?? 0;
        const engagement = selfReportedEngagement(profile);
        const categoryMatch =
          category !== undefined && profile.categories.includes(category);
        const payFit =
          preferredPayModel === "either" ||
          preferredPayModel === campaign.defaultPayModel;
        const reasons = [
          ...(categoryMatch ? [`Makes ${category} content`] : []),
          rankFor(completedOrders).label,
          ...(engagement ? [engagementReason(engagement)] : []),
          ...(preferredPayModel === campaign.defaultPayModel
            ? [`Prefers ${MODEL_LABELS[preferredPayModel]}`]
            : []),
        ];

        return {
          categoryMatch,
          payFit,
          row: {
            profileId: profile._id,
            displayName: profile.displayName,
            completedOrders,
            preferredPayModel,
            engagement,
            reasons,
          },
        };
      });

    scored.sort(
      (a, b) =>
        Number(b.categoryMatch) - Number(a.categoryMatch) ||
        b.row.completedOrders - a.row.completedOrders ||
        (b.row.engagement?.rate ?? -1) - (a.row.engagement?.rate ?? -1) ||
        Number(b.payFit) - Number(a.payFit),
    );

    return {
      slotsLeft,
      creators: scored
        .slice(0, CAMPAIGN_SUGGESTION_COUNT)
        .map((item) => item.row),
    };
  },
});
