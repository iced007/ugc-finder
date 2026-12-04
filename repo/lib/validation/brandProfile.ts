import { z } from "zod";

import {
  BUSINESS_NAME_MAX_CHARS,
  BUSINESS_NAME_MIN_CHARS,
} from "@/convex/lib/config";
import { normalizeBdPhone } from "@/convex/lib/couriers";
import {
  CATEGORIES,
  assertPlatformUrl,
  type Platform,
} from "@/convex/lib/validation";

const LINK_FIELDS = {
  facebookPageUrl: "facebook",
  instagramUrl: "instagram",
  tiktokUrl: "tiktok",
  youtubeUrl: "youtube",
} as const satisfies Record<string, Platform>;

const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "a Facebook",
  instagram: "an Instagram",
  tiktok: "a TikTok",
  youtube: "a YouTube",
};

function isPlatformUrl(value: string, platform: Platform) {
  try {
    assertPlatformUrl(value, platform);
    return true;
  } catch {
    return false;
  }
}

function link(platform: Platform) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isPlatformUrl(value, platform),
      `That link is not ${PLATFORM_LABELS[platform]} link.`,
    );
}

export const brandProfileSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(BUSINESS_NAME_MIN_CHARS, `Use at least ${BUSINESS_NAME_MIN_CHARS} characters.`)
      .max(BUSINESS_NAME_MAX_CHARS, `Use ${BUSINESS_NAME_MAX_CHARS} characters or fewer.`),
    category: z.enum(CATEGORIES, { error: "Choose a category." }),
    facebookPageUrl: link("facebook"),
    instagramUrl: link("instagram"),
    tiktokUrl: link("tiktok"),
    youtubeUrl: link("youtube"),
    brandEmail: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || z.email().safeParse(value).success,
        "Enter a valid email address.",
      )
      .transform((value) => value.toLowerCase()),
    contactPhone: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || normalizeBdPhone(value) !== null,
        "Enter a Bangladesh mobile number, for example 01712345678.",
      ),
  })
  .refine(
    (profile) =>
      Object.keys(LINK_FIELDS).some(
        (field) => profile[field as keyof typeof LINK_FIELDS] !== "",
      ),
    { message: "Add at least one social link for your business.", path: ["links"] },
  );

export type BrandProfileInput = z.infer<typeof brandProfileSchema>;
