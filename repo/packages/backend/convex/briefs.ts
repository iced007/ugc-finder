import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { mutation, query, type QueryCtx } from "./_generated/server";
import { BRIEF_TEMPLATES } from "./lib/briefTemplates";
import {
  BRIEF_MAX_LEAD_DAYS,
  BRIEF_MIN_LEAD_DAYS,
  BRIEF_TEXT_MAX_CHARS,
  BRIEF_TITLE_MAX_CHARS,
  DECLARED_VALUE_MAX_TAKA,
  DRAFT_DAYS_MAX,
  DRAFT_DAYS_MIN,
  MAX_REFERENCE_LINKS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "./lib/config";
import { isBrandProfileComplete } from "./lib/brandProfile";
import { requireRole } from "./lib/roles";
import { assertHttpsUrl, CATEGORIES } from "./lib/validation";

const DAY_MS = 24 * 60 * 60 * 1000;

function requiredText(value: string, label: string, max: number) {
  const text = value.trim();

  if (text.length < 1 || text.length > max) {
    throw new ConvexError(`${label} must be 1 to ${max} characters.`);
  }

  return text;
}

async function getBrandId(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);

  return user?.role === "brand" ? user._id : null;
}

export const create = mutation({
  args: {
    title: v.string(),
    product: v.string(),
    goals: v.string(),
    tone: v.string(),
    requirements: v.string(),
    referenceLinks: v.array(v.string()),
    deadline: v.number(),
    templateId: v.optional(v.string()),
    productType: v.union(
      v.literal("none"),
      v.literal("reimbursed"),
      v.literal("keep"),
      v.literal("return_required"),
    ),
    declaredValue: v.optional(v.number()),
    // Optional so older callers still work; the brief form always sends it.
    category: v.optional(v.string()),
    // Optional so older callers still work; the brief form always sends it.
    draftDays: v.optional(v.number()),
    // The brand's starting offer (NP.1); none means the creator's own price.
    price: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand"]);

    const profile = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .unique();

    if (!isBrandProfileComplete(profile)) {
      throw new ConvexError(
        "Complete your brand profile before posting a brief.",
      );
    }

    if (
      args.category !== undefined &&
      !(CATEGORIES as readonly string[]).includes(args.category)
    ) {
      throw new ConvexError("Choose a category.");
    }

    const title = requiredText(args.title, "Title", BRIEF_TITLE_MAX_CHARS);
    // Nothing is shipped for "none", so there is no product to name.
    const product =
      args.productType === "none" && args.product.trim() === ""
        ? ""
        : requiredText(args.product, "Product", BRIEF_TITLE_MAX_CHARS);
    const tone = requiredText(args.tone, "Tone", BRIEF_TITLE_MAX_CHARS);
    const goals = requiredText(args.goals, "Goals", BRIEF_TEXT_MAX_CHARS);
    const requirements = requiredText(
      args.requirements,
      "Requirements",
      BRIEF_TEXT_MAX_CHARS,
    );

    if (args.referenceLinks.length > MAX_REFERENCE_LINKS) {
      throw new ConvexError(
        `Add up to ${MAX_REFERENCE_LINKS} reference links.`,
      );
    }
    const referenceLinks = args.referenceLinks.map((link) => link.trim());
    for (const link of referenceLinks) {
      try {
        assertHttpsUrl(link, "Reference link");
      } catch (error) {
        // assertHttpsUrl throws a plain Error, which reaches the client only as
        // "Server Error"; rethrow its message as a ConvexError.
        throw new ConvexError((error as Error).message);
      }
    }

    const lead = args.deadline - Date.now();
    // Written as a negated range so that NaN is rejected too.
    if (!(
      lead >= BRIEF_MIN_LEAD_DAYS * DAY_MS &&
      lead <= BRIEF_MAX_LEAD_DAYS * DAY_MS
    )) {
      throw new ConvexError(
        `Deadline must be ${BRIEF_MIN_LEAD_DAYS} to ${BRIEF_MAX_LEAD_DAYS} days from now.`,
      );
    }

    if (
      args.draftDays !== undefined &&
      !(
        Number.isInteger(args.draftDays) &&
        args.draftDays >= DRAFT_DAYS_MIN &&
        args.draftDays <= DRAFT_DAYS_MAX
      )
    ) {
      throw new ConvexError(
        `Days for the first draft must be a whole number from ${DRAFT_DAYS_MIN} to ${DRAFT_DAYS_MAX}.`,
      );
    }

    if (
      args.price !== undefined &&
      !(
        Number.isInteger(args.price) &&
        args.price >= PRICE_MIN_TAKA &&
        args.price <= PRICE_MAX_TAKA
      )
    ) {
      throw new ConvexError(
        `Price must be a whole number from ${PRICE_MIN_TAKA} to ${PRICE_MAX_TAKA} taka.`,
      );
    }

    if (
      args.templateId !== undefined &&
      !BRIEF_TEMPLATES.some((template) => template.id === args.templateId)
    ) {
      throw new ConvexError(`Unknown template: ${args.templateId}.`);
    }

    const { declaredValue, productType } = args;
    if (productType === "keep" || productType === "return_required") {
      if (
        declaredValue === undefined ||
        !Number.isInteger(declaredValue) ||
        declaredValue < 1 ||
        declaredValue > DECLARED_VALUE_MAX_TAKA
      ) {
        throw new ConvexError(
          `Declared value must be a whole number from 1 to ${DECLARED_VALUE_MAX_TAKA} taka.`,
        );
      }
    } else if (declaredValue !== undefined) {
      throw new ConvexError(
        "Declared value only applies to products the creator receives.",
      );
    }

    return await ctx.db.insert("briefs", {
      ...args,
      brandId: user._id,
      title,
      product,
      goals,
      tone,
      requirements,
      referenceLinks,
    });
  },
});

/** The signed-in brand's briefs, newest first, or null if not a brand. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const brandId = await getBrandId(ctx);

    if (brandId === null) {
      return null;
    }

    return await ctx.db
      .query("briefs")
      .withIndex("by_brand", (q) => q.eq("brandId", brandId))
      .order("desc")
      .collect();
  },
});

/** One of the signed-in brand's briefs, or null if it is not theirs to read. */
export const getMine = query({
  args: { briefId: v.string() },
  handler: async (ctx, args) => {
    const brandId = await getBrandId(ctx);
    const briefId = ctx.db.normalizeId("briefs", args.briefId);

    if (brandId === null || briefId === null) {
      return null;
    }

    const brief = await ctx.db.get("briefs", briefId);

    return brief?.brandId === brandId ? brief : null;
  },
});
