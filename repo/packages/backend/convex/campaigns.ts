import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { checkTerms, holdFor } from "./lib/campaignTerms";
import {
  BRIEF_TITLE_MAX_CHARS,
  CAMPAIGN_MAX_SLOTS,
  CAMPAIGN_MIN_SLOTS,
} from "./lib/config";
import { requireRole } from "./lib/roles";
import { campaignTerms, payModel } from "./schema";

const DAY_MS = 24 * 60 * 60 * 1000;

const platform = v.union(v.literal("instagram"), v.literal("facebook"));

async function getBrandId(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);

  return user?.role === "brand" ? user._id : null;
}

/** The signed-in brand's open campaign, or throws. */
async function requireOwnOpenCampaign(
  ctx: MutationCtx,
  campaignId: Id<"campaigns">,
) {
  const user = await requireRole(ctx, ["brand"]);
  const campaign = await ctx.db.get("campaigns", campaignId);

  if (campaign === null || campaign.brandId !== user._id) {
    throw new ConvexError("Campaign not found.");
  }
  if (campaign.status !== "open") {
    throw new ConvexError("Only an open campaign can be changed.");
  }

  return campaign;
}

export const create = mutation({
  args: {
    briefId: v.id("briefs"),
    title: v.string(),
    platforms: v.array(platform),
    slots: v.number(),
    defaultPayModel: payModel,
    defaultTerms: campaignTerms,
    applyBy: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand"]);

    const brief = await ctx.db.get("briefs", args.briefId);
    if (brief === null || brief.brandId !== user._id) {
      throw new ConvexError("Brief not found.");
    }

    const title = args.title.trim();
    if (title.length < 1 || title.length > BRIEF_TITLE_MAX_CHARS) {
      throw new ConvexError(
        `Title must be 1 to ${BRIEF_TITLE_MAX_CHARS} characters.`,
      );
    }

    const platforms = [...new Set(args.platforms)];
    if (platforms.length < 1 || platforms.length !== args.platforms.length) {
      throw new ConvexError("Pick Instagram, Facebook or both, once each.");
    }

    if (!(
      Number.isInteger(args.slots) &&
      args.slots >= CAMPAIGN_MIN_SLOTS &&
      args.slots <= CAMPAIGN_MAX_SLOTS
    )) {
      throw new ConvexError(
        `Applications must be ${CAMPAIGN_MIN_SLOTS} to ${CAMPAIGN_MAX_SLOTS}.`,
      );
    }

    const now = Date.now();
    // Negated so that NaN is rejected too.
    if (!(args.applyBy >= now + DAY_MS && args.applyBy <= brief.deadline)) {
      throw new ConvexError(
        "Apply-by date must be at least 1 day away and no later than the brief's deadline.",
      );
    }

    const defaultTerms = checkTerms(args.defaultPayModel, args.defaultTerms);

    return await ctx.db.insert("campaigns", {
      brandId: user._id,
      briefId: brief._id,
      title,
      platforms,
      slots: args.slots,
      defaultPayModel: args.defaultPayModel,
      defaultTerms,
      applyBy: args.applyBy,
      status: "open",
      createdAt: now,
    });
  },
});

/** Stops new applications and invites. Orders already made carry on. */
export const close = mutation({
  args: { campaignId: v.id("campaigns") },
  handler: async (ctx, args) => {
    const campaign = await requireOwnOpenCampaign(ctx, args.campaignId);
    await ctx.db.patch("campaigns", campaign._id, { status: "closed" });
  },
});

/**
 * Cancels a campaign that has no orders. Campaign orders arrive in 10.5
 * (`orders.campaignId`); until then no campaign can have one.
 */
export const cancel = mutation({
  args: { campaignId: v.id("campaigns") },
  handler: async (ctx, args) => {
    const campaign = await requireOwnOpenCampaign(ctx, args.campaignId);
    await ctx.db.patch("campaigns", campaign._id, { status: "cancelled" });
  },
});

/**
 * The signed-in brand's campaigns, newest first, each with how many creators
 * have applied (withdrawn ones not counted), or null if not a brand.
 */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const brandId = await getBrandId(ctx);

    if (brandId === null) {
      return null;
    }

    const campaigns = await ctx.db
      .query("campaigns")
      .withIndex("by_brand", (q) => q.eq("brandId", brandId))
      .order("desc")
      .collect();

    return await Promise.all(
      campaigns.map(async (campaign) => {
        const applications = await ctx.db
          .query("applications")
          .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
          .collect();

        return {
          ...campaign,
          applied: applications.filter((row) => row.status !== "withdrawn")
            .length,
        };
      }),
    );
  },
});

/** One of the signed-in brand's campaigns with its hold, or null. */
export const getMine = query({
  args: { campaignId: v.string() },
  handler: async (ctx, args) => {
    const brandId = await getBrandId(ctx);
    const campaignId = ctx.db.normalizeId("campaigns", args.campaignId);

    if (brandId === null || campaignId === null) {
      return null;
    }

    const campaign = await ctx.db.get("campaigns", campaignId);

    if (campaign?.brandId !== brandId) {
      return null;
    }

    return {
      ...campaign,
      hold: holdFor(campaign.defaultPayModel, campaign.defaultTerms),
    };
  },
});
