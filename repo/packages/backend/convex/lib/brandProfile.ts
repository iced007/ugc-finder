import type { Doc } from "../_generated/dataModel";

/** The brand profile fields that hold a business social link. */
export const BRAND_LINK_FIELDS = [
  "facebookPageUrl",
  "instagramUrl",
  "tiktokUrl",
  "youtubeUrl",
] as const;

/**
 * The only brand completeness check: a business name and at least one social
 * link. The category is required by the schema.
 */
export function isBrandProfileComplete(
  profile: Doc<"brandProfiles"> | null,
): boolean {
  if (profile === null || profile.businessName.trim() === "") {
    return false;
  }

  return BRAND_LINK_FIELDS.some((field) => (profile[field] ?? "").trim() !== "");
}
