// Fee and payout math. Plain TypeScript; the only Convex import is ConvexError.
// See docs/v2/tech-stack.md section 7, "Money rules".

import { ConvexError } from "convex/values";
import {
  DRAFT_DAYS_DEFAULT,
  PLATFORM_FEE_PERCENT,
  UPFRONT_PERCENT,
} from "./config";

export function platformFeeFor(price: number) {
  return Math.round((price * PLATFORM_FEE_PERCENT) / 100);
}

/** Upfront and final shares of the creator's payout and of the fee. */
export function splitPayout(price: number, platformFee: number) {
  const payout = price - platformFee;
  const upfrontRelease = Math.floor((payout * UPFRONT_PERCENT) / 100);
  const upfrontFee = Math.floor((platformFee * UPFRONT_PERCENT) / 100);

  return {
    upfrontRelease,
    upfrontFee,
    finalRelease: payout - upfrontRelease,
    finalFee: platformFee - upfrontFee,
  };
}

/**
 * A partial refund of a disputed order: the admin's refund, then the fee and the
 * creator's release out of the rest of what is held. Throws unless the refund is
 * a whole amount that leaves at least ৳1 of the rest.
 */
export function partialRefundSplit(
  price: number,
  platformFee: number,
  remaining: number,
  refundAmount: number,
) {
  if (
    !Number.isInteger(refundAmount) ||
    refundAmount < 1 ||
    refundAmount > remaining - 1
  ) {
    throw new ConvexError(
      `The refund must be a whole amount from 1 to ${remaining - 1} taka.`,
    );
  }

  const rest = remaining - refundAmount;
  const fee = Math.round((rest * platformFee) / price);

  return { refund: refundAmount, release: rest - fee, fee };
}

/**
 * `startAt` plus the brief's draft days (DRAFT_DAYS_DEFAULT when it has none).
 * The brief's own deadline is not used. See docs/v2/tech-stack.md section 7,
 * "Delivery deadline".
 */
export function deliveryDeadlineFrom(
  startAt: number,
  draftDays: number | undefined,
) {
  return startAt + (draftDays ?? DRAFT_DAYS_DEFAULT) * 24 * 60 * 60 * 1000;
}

type CampaignPayModel = "fixed_bonus" | "pay_per_view";

type CampaignTerms = {
  payDays: number;
  viewTarget?: number;
  fixedPrice?: number;
  bonus?: number;
  maxPrice?: number;
  ratePer1k?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The whole-taka gross a campaign order has earned so far.
 * See docs/v2/tech-stack.md section 7, "Earning in the live period".
 */
export function campaignEarned(
  payModel: CampaignPayModel,
  terms: CampaignTerms,
  post: {
    postedAt: number;
    liveUntil: number;
    lastSeenAt: number;
    views: number;
  },
) {
  const reachedTarget =
    terms.viewTarget !== undefined && post.views >= terms.viewTarget;

  if (payModel === "pay_per_view") {
    const maxPrice = terms.maxPrice ?? 0;

    if (reachedTarget) {
      return maxPrice;
    }
    return Math.min(
      maxPrice,
      Math.floor((post.views * (terms.ratePer1k ?? 0)) / 1000),
    );
  }

  const end = Math.min(post.lastSeenAt, post.liveUntil);
  const daysLive = Math.min(
    terms.payDays,
    Math.max(0, Math.floor((end - post.postedAt) / DAY_MS)),
  );
  const fixed = Math.floor(
    ((terms.fixedPrice ?? 0) * daysLive) / terms.payDays,
  );

  return fixed + (reachedTarget ? (terms.bonus ?? 0) : 0);
}

/** One campaign payment's release and fee out of `gross`. */
export function campaignTranche(
  gross: number,
  price: number,
  platformFee: number,
) {
  const fee = Math.round((gross * platformFee) / price);

  return { release: gross - fee, fee };
}
