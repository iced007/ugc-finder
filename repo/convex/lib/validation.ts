// Plain TypeScript, so the browser can import it too. The only Convex import is
// ConvexError from "convex/values", which is safe in the browser.
import { ConvexError } from "convex/values";

export const CATEGORIES = [
  "beauty",
  "food",
  "fashion",
  "gadgets",
  "baby",
] as const;
export const PLATFORMS = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
] as const;
export const PAYOUT_METHODS = ["bkash", "nagad", "rocket"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Platform = (typeof PLATFORMS)[number];
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

/** Hosts each platform's links may use, with or without `www.` or `m.`. */
export const PLATFORM_HOSTS: Record<Platform, readonly string[]> = {
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
};

const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};

/** Throws a readable ConvexError unless `value` is an https link on the platform's hosts. */
export function assertPlatformUrl(value: string, platform: Platform): void {
  const label = PLATFORM_LABELS[platform];
  const message = `That link is not ${/^[AEIOU]/.test(label) ? "an" : "a"} ${label} link.`;
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    throw new ConvexError(message);
  }

  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");

  if (url.protocol !== "https:" || !PLATFORM_HOSTS[platform].includes(host)) {
    throw new ConvexError(message);
  }
}

export function assertHttpsUrl(value: string, label = "Link"): void {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new ConvexError(`${label} must be a valid https:// link.`);
  }

  if (url.protocol !== "https:") {
    throw new ConvexError(`${label} must start with https://.`);
  }
}

export function assertNonNegativeInt(value: number, label = "Value"): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new ConvexError(`${label} must be a whole number, 0 or more.`);
  }
}
