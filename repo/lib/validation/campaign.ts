import { z } from "zod";

import {
  BRIEF_TITLE_MAX_CHARS,
  CAMPAIGN_MAX_SLOTS,
  CAMPAIGN_MIN_SLOTS,
  CAMPAIGN_PAY_DAYS_MAX,
  CAMPAIGN_PAY_DAYS_MIN,
  CAMPAIGN_PRICE_MAX_TAKA,
  CAMPAIGN_PRICE_MIN_TAKA,
  CAMPAIGN_RATE_PER_1K_MAX_TAKA,
  CAMPAIGN_RATE_PER_1K_MIN_TAKA,
  CAMPAIGN_VIEW_TARGET_MAX,
  CAMPAIGN_VIEW_TARGET_MIN,
} from "@/convex/lib/config";

// Mirrors checkTerms in convex/lib/campaignTerms.ts, which the server runs too.

export const DAY_MS = 24 * 60 * 60 * 1000;

export const PAY_MODELS = [
  {
    id: "fixed_bonus",
    label: "Fixed price + bonus",
    hint: "Paid day by day while the video is up",
  },
  {
    id: "pay_per_view",
    label: "Pay per view",
    hint: "Paid for every 1,000 views",
  },
] as const;

export type PayModelId = (typeof PAY_MODELS)[number]["id"];

export const PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
] as const;

/** The pay-per-view rate a target gives, in whole taka per 1,000 views. */
export function rateFromTarget(maxPrice: number, viewTarget: number) {
  return Math.floor((maxPrice * 1000) / viewTarget);
}

function whole(label: string, min: number, max: number) {
  const message = `${label} must be a whole number from ${min} to ${max}.`;
  // An empty field arrives as NaN, which z.number() rejects.
  return z
    .number({ error: message })
    .int(message)
    .min(min, message)
    .max(max, message);
}

const money = (label: string) =>
  whole(label, CAMPAIGN_PRICE_MIN_TAKA, CAMPAIGN_PRICE_MAX_TAKA);

const termsSchema = z.object({
  payDays: whole("Pay days", CAMPAIGN_PAY_DAYS_MIN, CAMPAIGN_PAY_DAYS_MAX),
  viewTarget: whole(
    "View target",
    CAMPAIGN_VIEW_TARGET_MIN,
    CAMPAIGN_VIEW_TARGET_MAX,
  ).optional(),
  fixedPrice: money("Fixed price").optional(),
  bonus: money("Bonus").optional(),
  maxPrice: money("Max price").optional(),
  ratePer1k: whole(
    "Rate per 1,000 views",
    CAMPAIGN_RATE_PER_1K_MIN_TAKA,
    CAMPAIGN_RATE_PER_1K_MAX_TAKA,
  ).optional(),
});

const titleMessage = `Title must be 1 to ${BRIEF_TITLE_MAX_CHARS} characters.`;

const detailsSchema = z.object({
  briefId: z.string({ error: "Choose a brief." }).min(1, "Choose a brief."),
  title: z
    .string()
    .trim()
    .min(1, titleMessage)
    .max(BRIEF_TITLE_MAX_CHARS, titleMessage),
  platforms: z
    .array(z.enum(["instagram", "facebook"]))
    .min(1, "Pick at least one platform."),
  slots: whole("Applications", CAMPAIGN_MIN_SLOTS, CAMPAIGN_MAX_SLOTS),
  // An empty date input arrives as NaN.
  applyBy: z
    .number({ error: "Choose an apply-by date." })
    .refine(
      (value) => value >= Date.now() + DAY_MS,
      "Apply-by date must be at least 1 day away.",
    ),
});

// Its own schema, so its rules run even when another field above is invalid.
const termsRulesSchema = z
  .object({
    defaultPayModel: z.enum(["fixed_bonus", "pay_per_view"]),
    defaultTerms: termsSchema,
  })
  .superRefine((campaign, ctx) => {
    const terms = campaign.defaultTerms;
    const issue = (field: string, message: string) =>
      ctx.addIssue({ code: "custom", path: ["defaultTerms", field], message });

    if (campaign.defaultPayModel === "fixed_bonus") {
      if (terms.fixedPrice === undefined) {
        issue("fixedPrice", "Set a fixed price.");
      }
      if (terms.bonus !== undefined && terms.viewTarget === undefined) {
        issue("viewTarget", "Set a view target for the bonus.");
      }
      return;
    }

    if (terms.maxPrice === undefined) {
      issue("maxPrice", "Set a max price.");
      return;
    }
    if (terms.viewTarget !== undefined) {
      const rate = rateFromTarget(terms.maxPrice, terms.viewTarget);
      if (
        rate < CAMPAIGN_RATE_PER_1K_MIN_TAKA ||
        rate > CAMPAIGN_RATE_PER_1K_MAX_TAKA
      ) {
        issue(
          "viewTarget",
          `This target gives ৳${rate} per 1,000 views. It must be ৳${CAMPAIGN_RATE_PER_1K_MIN_TAKA} to ৳${CAMPAIGN_RATE_PER_1K_MAX_TAKA}.`,
        );
      }
    } else if (terms.ratePer1k === undefined) {
      issue("ratePer1k", "Set a rate per 1,000 views or a view target.");
    }
  });

export const campaignSchema = z.intersection(detailsSchema, termsRulesSchema);

export type CampaignInput = z.infer<typeof campaignSchema>;
