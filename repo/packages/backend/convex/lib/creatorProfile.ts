import type { Doc } from "../_generated/dataModel";

/**
 * The only creator completeness check for profile fields: at least one social
 * account. Samples and admin approval are checked separately.
 */
export function isCreatorProfileComplete<
  T extends Pick<Doc<"creatorProfiles">, "socialAccounts">,
>(profile: T | null): profile is T {
  return profile !== null && profile.socialAccounts.length > 0;
}
