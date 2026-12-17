import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { checkTerms, holdFor } from "./lib/campaignTerms";
import { ORDER_TEXT_MAX_CHARS } from "./lib/config";
import { notify } from "./lib/notify";
import { platformFeeFor } from "./lib/orderRules";
import { requireRole } from "./lib/roles";
import { isOpenStatus, transition } from "./orderMachine";
import { campaignTerms, payModel } from "./schema";

// Orders in these statuses no longer take a slot.
const FREED_SLOT: Doc<"orders">["status"][] = [
  "cancelled",
  "declined",
  "expired",
];

/** Campaign orders that still hold a slot. */
async function slotsTaken(ctx: QueryCtx, campaignId: Id<"campaigns">) {
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_campaign", (q) => q.eq("campaignId", campaignId))
    .collect();

  return orders.filter((order) => !FREED_SLOT.includes(order.status)).length;
}

/** The signed-in brand's own campaign, or null. */
async function getOwnCampaign(ctx: QueryCtx, campaignId: Id<"campaigns">) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);
  const campaign = await ctx.db.get("campaigns", campaignId);

  if (user?.role !== "brand" || campaign?.brandId !== user._id) {
    return null;
  }

  return campaign;
}

/**
 * Orders made through one of the signed-in brand's campaigns, newest first, or
 * null for anyone else.
 */
export const listOrders = query({
  args: { campaignId: v.id("campaigns") },
  handler: async (ctx, args) => {
    const campaign = await getOwnCampaign(ctx, args.campaignId);

    if (campaign === null) {
      return null;
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .order("desc")
      .collect();

    return await Promise.all(
      orders.map(async (order) => {
        const profile = await ctx.db
          .query("creatorProfiles")
          .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
          .unique();

        return {
          _id: order._id,
          status: order.status,
          price: order.price,
          displayName:
            profile?.displayName ?? (await missingName(ctx, order.creatorId)),
        };
      }),
    );
  },
});

/**
 * Applied and accepted applicants for one of the signed-in brand's campaigns,
 * most completed orders first, then oldest application first, or null for
 * anyone else.
 */
export const listApplicants = query({
  args: { campaignId: v.id("campaigns") },
  handler: async (ctx, args) => {
    const campaign = await getOwnCampaign(ctx, args.campaignId);

    if (campaign === null) {
      return null;
    }

    const applications = await ctx.db
      .query("applications")
      .withIndex("by_campaign", (q) => q.eq("campaignId", campaign._id))
      .collect();

    const rows = await Promise.all(
      applications
        .filter(
          (application) =>
            application.status === "applied" ||
            application.status === "accepted",
        )
        .map(async (application) => {
          const profile = await ctx.db
            .query("creatorProfiles")
            .withIndex("by_user", (q) => q.eq("userId", application.creatorId))
            .unique();

          if (profile === null) {
            return null;
          }

          return {
            _id: application._id,
            status: application.status,
            profileId: profile._id,
            displayName: profile.displayName,
            preferredPayModel: profile.preferredPayModel ?? "either",
            completedOrders: profile.completedOrders ?? 0,
            pitch: application.pitch,
            sampleId: application.sampleId ?? null,
            orderId: application.orderId ?? null,
            createdAt: application.createdAt,
          };
        }),
    );

    return rows
      .filter((row) => row !== null)
      .sort(
        (a, b) =>
          b.completedOrders - a.completedOrders || a.createdAt - b.createdAt,
      );
  },
});

/**
 * Makes a campaign order waiting for payment: accepts an application, or
 * invites a creator when `applicationId` is missing. `profileId` is a string
 * so a pasted profile link's ID can be checked here.
 */
export const offer = mutation({
  args: {
    campaignId: v.id("campaigns"),
    profileId: v.string(),
    payModel,
    terms: campaignTerms,
    applicationId: v.optional(v.id("applications")),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand"]);
    const campaign = await ctx.db.get("campaigns", args.campaignId);

    if (campaign === null || campaign.brandId !== user._id) {
      throw new ConvexError("Campaign not found.");
    }
    if (campaign.status !== "open") {
      throw new ConvexError("Only an open campaign can make offers.");
    }
    if ((await slotsTaken(ctx, campaign._id)) >= campaign.slots) {
      throw new ConvexError("This campaign has no slots left.");
    }

    const profileId = ctx.db.normalizeId("creatorProfiles", args.profileId);
    const profile =
      profileId === null
        ? null
        : await ctx.db.get("creatorProfiles", profileId);

    if (profile === null || !profile.approvedByAdmin) {
      throw new ConvexError("This creator is not available.");
    }

    const existing = await ctx.db
      .query("orders")
      .withIndex("by_brief", (q) => q.eq("briefId", campaign.briefId))
      .collect();

    if (
      existing.some(
        (order) =>
          order.creatorId === profile.userId && isOpenStatus(order.status),
      )
    ) {
      throw new ConvexError(
        "This creator already has an open order for this brief.",
      );
    }

    const application =
      args.applicationId === undefined
        ? null
        : await ctx.db.get("applications", args.applicationId);

    if (
      args.applicationId !== undefined &&
      (application === null ||
        application.campaignId !== campaign._id ||
        application.creatorId !== profile.userId ||
        application.status !== "applied")
    ) {
      throw new ConvexError("This application can't be accepted.");
    }

    const terms = checkTerms(args.payModel, args.terms);
    const price = holdFor(args.payModel, terms);
    const orderId = await ctx.db.insert("orders", {
      briefId: campaign.briefId,
      brandId: user._id,
      creatorId: profile.userId,
      orderType: "post_on_page",
      price,
      platformFee: platformFeeFor(price),
      status: "draft",
      revisionsUsed: 0,
      campaignId: campaign._id,
      payModel: args.payModel,
      terms,
    });
    await transition(ctx, orderId, "awaiting_payment", "brand");

    if (application !== null) {
      await ctx.db.patch("applications", application._id, {
        status: "accepted",
        orderId,
      });
    }

    return orderId;
  },
});

export const reject = mutation({
  args: {
    applicationId: v.id("applications"),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand"]);
    const application = await ctx.db.get("applications", args.applicationId);
    const campaign =
      application === null
        ? null
        : await ctx.db.get("campaigns", application.campaignId);

    if (application === null || campaign?.brandId !== user._id) {
      throw new ConvexError("Application not found.");
    }
    if (application.status !== "applied") {
      throw new ConvexError("Only a pending application can be rejected.");
    }
    // Owner decision (2026-12-03): applicants are rejected only once
    // applications close, so a rejection never frees a place.
    if (Date.now() < campaign.applyBy) {
      throw new ConvexError(
        "You can reject applicants once applications close.",
      );
    }

    const note = args.note?.trim() ?? "";
    if (note.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `Note must be at most ${ORDER_TEXT_MAX_CHARS} characters.`,
      );
    }

    await ctx.db.patch("applications", application._id, {
      status: "rejected",
      ...(note === "" ? {} : { rejectNote: note }),
    });
    await notify(ctx, application.creatorId, {
      kind: "application_rejected",
      campaignId: campaign._id,
    });
  },
});

/**
 * The campaign offer on an order, for that order's brand or creator, or null
 * for anyone else, a malformed ID or a direct-hire order.
 */
export const getOffer = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const order = await ctx.db.get("orders", orderId);

    if (
      order === null ||
      (order.brandId !== userId && order.creatorId !== userId) ||
      order.payModel === undefined ||
      order.terms === undefined
    ) {
      return null;
    }

    const campaign =
      order.campaignId === undefined
        ? null
        : await ctx.db.get("campaigns", order.campaignId);

    return {
      campaignTitle: campaign?.title ?? "Campaign",
      payModel: order.payModel,
      terms: order.terms,
      maxEarning: holdFor(order.payModel, order.terms),
    };
  },
});
