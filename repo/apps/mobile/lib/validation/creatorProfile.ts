import { z } from "zod";

import { normalizeBdPhone } from "@jora/backend/convex/lib/couriers";
import {
  BIO_MAX_CHARS,
  DISPLAY_NAME_MAX_CHARS,
  DISPLAY_NAME_MIN_CHARS,
  MAX_SOCIAL_ACCOUNTS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "@jora/backend/convex/lib/config";
import { CATEGORIES, PLATFORMS, PLATFORM_HOSTS, type Platform } from "@jora/backend/convex/lib/validation";

export const PREFERRED_PAY_MODELS = ["fixed_bonus", "pay_per_view", "either"] as const;
export type PreferredPayModel = (typeof PREFERRED_PAY_MODELS)[number];

export const PAY_MODEL_CHOICES: Record<PreferredPayModel, string> = {
  fixed_bonus: "Fixed price + bonus",
  pay_per_view: "Pay per view",
  either: "Either",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};

/** True for an https link on one of the platform's hosts (same rule as convex/lib/validation.ts). */
function isPlatformUrl(value: string, platform: Platform) {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
    return url.protocol === "https:" && PLATFORM_HOSTS[platform].includes(host);
  } catch {
    return false;
  }
}

const count = (error: string) =>
  z.number({ error }).int("Use a whole number.").min(0, "Use 0 or more.");

const socialAccountSchema = z
  .object({
    platform: z.enum(PLATFORMS),
    pageUrl: z.string().trim(),
    followerCount: count("Enter a number."),
    avgViews: count("Enter a number."),
  })
  .superRefine((account, ctx) => {
    if (!isPlatformUrl(account.pageUrl, account.platform)) {
      ctx.addIssue({
        code: "custom",
        path: ["pageUrl"],
        message: `That link is not a ${PLATFORM_LABELS[account.platform]} link.`,
      });
    }
  });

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
    .max(BIO_MAX_CHARS, `Keep your bio to ${BIO_MAX_CHARS.toLocaleString("en-US")} characters or fewer.`),
  categories: z.array(z.enum(CATEGORIES)).min(1, "Choose at least one category."),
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
      (accounts) => new Set(accounts.map((account) => account.platform)).size === accounts.length,
      "Add each platform once.",
    ),
  preferredPayModel: z.enum(PREFERRED_PAY_MODELS, { error: "Choose how you prefer to be paid." }),
  contactPhone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || normalizeBdPhone(value) !== null,
      "Enter a Bangladesh mobile number, for example 01712345678.",
    ),
});

export type CreatorProfileInput = z.infer<typeof creatorProfileSchema>;
