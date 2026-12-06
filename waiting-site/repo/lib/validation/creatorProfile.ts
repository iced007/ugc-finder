import { ConvexError } from "convex/values";
import { z } from "zod";

import {
  BIO_MAX_CHARS,
  DISPLAY_NAME_MAX_CHARS,
  DISPLAY_NAME_MIN_CHARS,
  MAX_SOCIAL_ACCOUNTS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "@/convex/lib/config";
import { normalizeBdPhone } from "@/convex/lib/couriers";
import {
  CATEGORIES,
  PLATFORMS,
  assertPlatformUrl,
} from "@/convex/lib/validation";

const wholeNumber = (label: string) =>
  z
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(0, `${label} cannot be negative.`);

export const socialAccountSchema = z
  .object({
    platform: z.enum(PLATFORMS, { error: "Choose a platform." }),
    pageUrl: z.string().trim(),
    followerCount: wholeNumber("Followers"),
    avgViews: wholeNumber("Average views"),
  })
  .superRefine((account, ctx) => {
    try {
      assertPlatformUrl(account.pageUrl, account.platform);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        path: ["pageUrl"],
        message:
          error instanceof ConvexError ? String(error.data) : "Check this link.",
      });
    }
  });

// Same literals as `preferredPayModel` in convex/schema.ts (10.3).
export const PREFERRED_PAY_MODELS = [
  "fixed_bonus",
  "pay_per_view",
  "either",
] as const;
export type PreferredPayModel = (typeof PREFERRED_PAY_MODELS)[number];

/** The form's option text for each pay model. */
export const PAY_MODEL_CHOICES: Record<PreferredPayModel, string> = {
  fixed_bonus: "Fixed price + bonus",
  pay_per_view: "Pay per view",
  either: "Either",
};

/** The small label brands see on the profile and directory cards. */
export function preferredPayModelLabel(model: PreferredPayModel) {
  return `Preferred pay model: ${
    model === "either" ? "Open to either" : PAY_MODEL_CHOICES[model]
  }`;
}

export const creatorProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(DISPLAY_NAME_MIN_CHARS, `Use at least ${DISPLAY_NAME_MIN_CHARS} characters.`)
    .max(DISPLAY_NAME_MAX_CHARS, `Use ${DISPLAY_NAME_MAX_CHARS} characters or fewer.`),
  bio: z
    .string()
    .trim()
    .min(1, "Add a short bio.")
    .max(
      BIO_MAX_CHARS,
      `Keep your bio to ${BIO_MAX_CHARS.toLocaleString("en-US")} characters or fewer.`,
    ),
  categories: z
    .array(z.enum(CATEGORIES))
    .min(1, "Choose at least one category."),
  pricePerVideo: z
    .number({ error: "Enter a price in taka." })
    .int("Price must be a whole number of taka.")
    .min(PRICE_MIN_TAKA, `Minimum price is ${PRICE_MIN_TAKA} taka.`)
    .max(PRICE_MAX_TAKA, `Maximum price is ${PRICE_MAX_TAKA} taka.`),
  socialAccounts: z
    .array(socialAccountSchema)
    .min(1, "Add at least one social account.")
    .max(MAX_SOCIAL_ACCOUNTS, `Add up to ${MAX_SOCIAL_ACCOUNTS} accounts.`)
    .refine(
      (accounts) =>
        new Set(accounts.map((account) => account.platform)).size ===
        accounts.length,
      "Add each platform once.",
    ),
  preferredPayModel: z.enum(PREFERRED_PAY_MODELS, {
    error: "Choose how you prefer to be paid.",
  }),
  contactPhone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || normalizeBdPhone(value) !== null,
      "Enter a Bangladesh mobile number, for example 01712345678.",
    ),
});

export type CreatorProfileInput = z.infer<typeof creatorProfileSchema>;
