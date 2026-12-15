import { z } from "zod";

import { PRICE_MAX_TAKA, PRICE_MIN_TAKA } from "@/convex/lib/config";

// Mirrors checkPrice in convex/orders.ts, which the server runs too.

const priceMessage = `Enter a whole number from ${PRICE_MIN_TAKA} to ${PRICE_MAX_TAKA} taka.`;

export const offerPriceSchema = z
  .number({ error: priceMessage })
  .int(priceMessage)
  .min(PRICE_MIN_TAKA, priceMessage)
  .max(PRICE_MAX_TAKA, priceMessage);

/** The typed price, or the message to show under the field. */
export function parseOfferPrice(text: string) {
  const result = offerPriceSchema.safeParse(
    text.trim() === "" ? NaN : Number(text),
  );

  return result.success
    ? { price: result.data, error: null }
    : { price: null, error: result.error.issues[0]?.message ?? priceMessage };
}
