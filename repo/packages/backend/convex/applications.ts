import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { holdFor } from "./lib/campaignTerms";
import {
  APPLICATION_PITCH_MAX_CHARS,
  CAMPAIGN_PAGE_SIZE,
  MAX_APPLICATIONS_PER_DAY,
} from "./lib/config";
import { requireRole } from "./lib/roles";
import { isPublicSample } from "./samples";

const DAY_MS = 24 * 60 * 60 * 1000;

async function isApprovedCreator(ctx: QueryCtx, userId: Id<"users">) {
  const profile = await ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();

  return profile?.approvedByAdmin === true;
}

/** The signed-in approved creator's ID, or null. */
async function getApprovedCreatorId(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);

  if (user?.role !== "creator" || !(await isApprovedCreator(ctx, user._id))) {
    return null;
  }

  return user._id;
}

/** The creator's live application (anything but withdrawn), or null. */
async function liveApplication(
  ctx: QueryCtx,
  campaignId: Id<"campaigns">,
  creatorId: Id<"users">,
) {
  const rows = await ctx.db
    .query("applications")
    .withIndex("by_campaign_and_creator", (q) =>
      q.eq("campaignId", campaignId).eq("creatorId", creatorId),
    )
    .collect();

  return rows.find((row) => row.status !== "withdrawn") ?? null;
}

/**
 * Applications holding a place on the campaign. `slots` caps applications
 * (owner decision 2026-12-03); withdrawing frees a place. Rejections only
 * happen after `applyBy`, so they never free one.
 */
async function placesTaken(ctx: QueryCtx, campaignId: Id<"campaigns">) {
  const rows = await ctx.db
    .query("applications")
    .withIndex("by_campaign", (q) => q.eq("campaignId", campaignId))
    .collect();

  return rows.filter((row) => row.status !== "withdrawn").length;
}

/** The business name a campaign is shown under. */
async function brandName(ctx: QueryCtx, brandId: Id<"users">) {
  const profile = await ctx.db
    .query("brandProfiles")
    .withIndex("by_user", (q) => q.eq("userId", brandId))
    .unique();

  return profile?.businessName ?? (await missingName(ctx, brandId));
}

/** Open campaigns the signed-in approved creator can apply to, or null. */
export const listOpen = query({
  args: { page: v.number() },
  handler: async (ctx, args) => {
    const creatorId = await getApprovedCreatorId(ctx);

    if (creatorId === null) {
      return null;
    }

    const page = Number.isInteger(args.page) && args.page >= 0 ? args.page : 0;
    const start = page * CAMPAIGN_PAGE_SIZE;
    const now = Date.now();

    const campaigns = await ctx.db
      .query("campaigns")
      .withIndex("by_status_and_applyBy", (q) =>
        q.eq("status", "open").gt("applyBy", now),
      )
      .take(start + CAMPAIGN_PAGE_SIZE + 1);

    const pageRows = campaigns.slice(start, start + CAMPAIGN_PAGE_SIZE);

    const rows = await Promise.all(
      pageRows.map(async (campaign) => {
        const brief = await ctx.db.get("briefs", campaign.briefId);
        const applied =
          (await liveApplication(ctx, campaign._id, creatorId)) !== null;

        return {
          _id: campaign._id,
          title: campaign.title,
          businessName: await brandName(ctx, campaign.brandId),
          fixedPrice: campaign.defaultTerms.fixedPrice ?? null,
          bonus: campaign.defaultTerms.bonus ?? null,
          product: brief?.product ?? "",
          category: brief?.category ?? null,
          platforms: campaign.platforms,
          defaultPayModel: campaign.defaultPayModel,
          payDays: campaign.defaultTerms.payDays,
          maxEarning: holdFor(campaign.defaultPayModel, campaign.defaultTerms),
          placesLeft: Math.max(
            0,
            campaign.slots - (await placesTaken(ctx, campaign._id)),
          ),
          applyBy: campaign.applyBy,
          applied,
        };
      }),
    );

    return {
      campaigns: rows,
      hasMore: campaigns.length > start + CAMPAIGN_PAGE_SIZE,
    };
  },
});

export const apply = mutation({
  args: {
    campaignId: v.id("campaigns"),
    pitch: v.string(),
    sampleId: v.optional(v.id("sampleVideos")),
    agreedToTerms: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["creator"]);

    if (args.agreedToTerms !== true) {
      throw new ConvexError("Please agree to keep the video up.");
    }
    if (!(await isApprovedCreator(ctx, user._id))) {
      throw new ConvexError("Your profile must be approved before you apply.");
    }

    const campaign = await ctx.db.get("campaigns", args.campaignId);
    const now = Date.now();

    if (campaign === null) {
      throw new ConvexError("Campaign not found.");
    }
    if (campaign.status !== "open" || campaign.applyBy <= now) {
      throw new ConvexError("This campaign is no longer taking applications.");
    }
    if ((await liveApplication(ctx, campaign._id, user._id)) !== null) {
      throw new ConvexError("You have already applied to this campaign.");
    }
    if ((await placesTaken(ctx, campaign._id)) >= campaign.slots) {
      throw new ConvexError("This campaign has no places left.");
    }

    const recent = await ctx.db
      .query("applications")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .order("desc")
      .take(MAX_APPLICATIONS_PER_DAY * 2);
    const inLastDay = recent.filter((row) => row.createdAt > now - DAY_MS);
    if (inLastDay.length >= MAX_APPLICATIONS_PER_DAY) {
      throw new ConvexError(
        `You can apply to at most ${MAX_APPLICATIONS_PER_DAY} campaigns in 24 hours.`,
      );
    }

    const pitch = args.pitch.trim();
    if (pitch.length < 1 || pitch.length > APPLICATION_PITCH_MAX_CHARS) {
      throw new ConvexError(
        `Pitch must be 1 to ${APPLICATION_PITCH_MAX_CHARS} characters.`,
      );
    }

    if (args.sampleId !== undefined) {
      const sample = await ctx.db.get("sampleVideos", args.sampleId);
      if (
        sample === null ||
        sample.creatorId !== user._id ||
        !isPublicSample(sample)
      ) {
        throw new ConvexError("Pick one of your approved samples.");
      }
    }

    return await ctx.db.insert("applications", {
      campaignId: campaign._id,
      creatorId: user._id,
      pitch,
      ...(args.sampleId === undefined ? {} : { sampleId: args.sampleId }),
      status: "applied",
      createdAt: now,
    });
  },
});

export const withdraw = mutation({
  args: { applicationId: v.id("applications") },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["creator"]);
    const application = await ctx.db.get("applications", args.applicationId);

    if (application === null || application.creatorId !== user._id) {
      throw new ConvexError("Application not found.");
    }
    if (application.status !== "applied") {
      throw new ConvexError("Only a pending application can be withdrawn.");
    }

    await ctx.db.patch("applications", application._id, {
      status: "withdrawn",
    });
  },
});

/** The signed-in creator's applications, newest first, or null. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "creator") {
      return null;
    }

    const applications = await ctx.db
      .query("applications")
      .withIndex("by_creator", (q) => q.eq("creatorId", user._id))
      .order("desc")
      .collect();

    return await Promise.all(
      applications.map(async (application) => {
        const campaign = await ctx.db.get("campaigns", application.campaignId);
        const order = application.orderId
          ? await ctx.db.get("orders", application.orderId)
          : null;

        return {
          _id: application._id,
          campaignId: application.campaignId,
          title: campaign?.title ?? "Campaign removed",
          businessName:
            campaign === null ? null : await brandName(ctx, campaign.brandId),
          campaignStatus: campaign?.status ?? null,
          status: application.status,
          applyBy: campaign?.applyBy ?? null,
          orderId: order?._id ?? null,
          orderStatus: order?.status ?? null,
          rejectNote: application.rejectNote ?? null,
          pitch: application.pitch,
          createdAt: application.createdAt,
        };
      }),
    );
  },
});
