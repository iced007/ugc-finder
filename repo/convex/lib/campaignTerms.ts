// Campaign terms rules (10.1). Pure: no database access.
// See docs/v2/tech-stack.md sections 5 ("campaignTerms") and 7 ("Campaign orders").

import { ConvexError, type Infer } from "convex/values";

import type { campaignTerms, payModel } from "../schema";
import {
  CAMPAIGN_PAY_DAYS_MAX,
  CAMPAIGN_PAY_DAYS_MIN,
  CAMPAIGN_PRICE_MAX_TAKA,
  CAMPAIGN_PRICE_MIN_TAKA,
  CAMPAIGN_RATE_PER_1K_MAX_TAKA,
  CAMPAIGN_RATE_PER_1K_MIN_TAKA,
  CAMPAIGN_VIEW_TARGET_MAX,
  CAMPAIGN_VIEW_TARGET_MIN,
} from "./config";

export type PayModel = Infer<typeof payModel>;
export type CampaignTerms = Infer<typeof campaignTerms>;

function inRange(value: number, label: string, min: number, max: number) {
  // Negated so that NaN is rejected too.
  if (!(Number.isInteger(value) && value >= min && value <= max)) {
    throw new ConvexError(
      `${label} must be a whole number from ${min} to ${max}.`,
    );
  }
  return value;
}

// Leaves the key out rather than storing undefined.
const withTarget = (viewTarget: number | undefined) =>
  viewTarget === undefined ? {} : { viewTarget };

const money = (value: number, label: string) =>
  inRange(value, label, CAMPAIGN_PRICE_MIN_TAKA, CAMPAIGN_PRICE_MAX_TAKA);

/** Returns the clean terms for the pay model, or throws a readable error. */
export function checkTerms(
  model: PayModel,
  terms: CampaignTerms,
): CampaignTerms {
  const payDays = inRange(
    terms.payDays,
    "Pay days",
    CAMPAIGN_PAY_DAYS_MIN,
    CAMPAIGN_PAY_DAYS_MAX,
  );
  const viewTarget =
    terms.viewTarget === undefined
      ? undefined
      : inRange(
          terms.viewTarget,
          "View target",
          CAMPAIGN_VIEW_TARGET_MIN,
          CAMPAIGN_VIEW_TARGET_MAX,
        );

  if (model === "fixed_bonus") {
    if (terms.maxPrice !== undefined || terms.ratePer1k !== undefined) {
      throw new ConvexError("A fixed price campaign has no max price or rate.");
    }
    if (terms.fixedPrice === undefined) {
      throw new ConvexError("Set a fixed price.");
    }
    const fixedPrice = money(terms.fixedPrice, "Fixed price");
    if (terms.bonus === undefined) {
      return { payDays, ...withTarget(viewTarget), fixedPrice };
    }
    if (viewTarget === undefined) {
      throw new ConvexError("A bonus needs a view target.");
    }
    const bonus = money(terms.bonus, "Bonus");
    return { payDays, viewTarget, fixedPrice, bonus };
  }

  if (terms.fixedPrice !== undefined || terms.bonus !== undefined) {
    throw new ConvexError(
      "A pay per view campaign has no fixed price or bonus.",
    );
  }
  if (terms.maxPrice === undefined) {
    throw new ConvexError("Set a max price.");
  }
  const maxPrice = money(terms.maxPrice, "Max price");

  if (viewTarget !== undefined) {
    const ratePer1k = Math.floor((maxPrice * 1000) / viewTarget);
    if (
      ratePer1k < CAMPAIGN_RATE_PER_1K_MIN_TAKA ||
      ratePer1k > CAMPAIGN_RATE_PER_1K_MAX_TAKA
    ) {
      throw new ConvexError(
        `The max price and view target give ৳${ratePer1k} per 1,000 views. It must be ৳${CAMPAIGN_RATE_PER_1K_MIN_TAKA} to ৳${CAMPAIGN_RATE_PER_1K_MAX_TAKA}.`,
      );
    }
    return { payDays, viewTarget, maxPrice, ratePer1k };
  }

  if (terms.ratePer1k === undefined) {
    throw new ConvexError("Set a rate per 1,000 views or a view target.");
  }
  const ratePer1k = inRange(
    terms.ratePer1k,
    "Rate per 1,000 views",
    CAMPAIGN_RATE_PER_1K_MIN_TAKA,
    CAMPAIGN_RATE_PER_1K_MAX_TAKA,
  );
  return { payDays, maxPrice, ratePer1k };
}

/** The amount a campaign order holds: fixed price plus bonus, or the max price. */
export function holdFor(model: PayModel, terms: CampaignTerms) {
  return model === "fixed_bonus"
    ? (terms.fixedPrice ?? 0) + (terms.bonus ?? 0)
    : (terms.maxPrice ?? 0);
}
