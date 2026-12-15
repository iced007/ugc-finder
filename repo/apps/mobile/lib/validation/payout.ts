import { normalizeBdPhone } from "@jora/backend/convex/lib/couriers";
import { PAYOUT_METHODS, type PayoutMethod } from "@jora/backend/convex/lib/validation";
import { z } from "zod";

/** The payout number form, with the same rules as wallet.setPayout. */
export const payoutSchema = z.object({
  method: z.enum(PAYOUT_METHODS),
  number: z
    .string()
    .trim()
    .refine((value) => normalizeBdPhone(value) !== null, {
      message: "Enter a Bangladesh mobile number, for example 01712345678.",
    }),
});

export type PayoutInput = z.infer<typeof payoutSchema>;

export const PAYOUT_LABELS: Record<PayoutMethod, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};
