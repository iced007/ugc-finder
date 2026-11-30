// Fee and payout math. Plain TypeScript, no Convex imports.
// See docs/v2/tech-stack.md section 7, "Money rules".

import {
  MIN_DELIVERY_DAYS,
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
    throw new Error(
      `The refund must be a whole amount from 1 to ${remaining - 1} taka.`,
    );
  }

  const rest = remaining - refundAmount;
  const fee = Math.round((rest * platformFee) / price);

  return { refund: refundAmount, release: rest - fee, fee };
}

/**
 * The brief's deadline, or `startAt` plus MIN_DELIVERY_DAYS if that is later.
 * See docs/v2/tech-stack.md section 7, "Delivery deadline".
 */
export function deliveryDeadlineFrom(briefDeadline: number, startAt: number) {
  return Math.max(
    briefDeadline,
    startAt + MIN_DELIVERY_DAYS * 24 * 60 * 60 * 1000,
  );
}
