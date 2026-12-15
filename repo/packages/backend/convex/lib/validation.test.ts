import { ConvexError } from "convex/values";
import { describe, expect, test } from "vitest";
import { assertPlatformUrl, type Platform } from "./validation";

describe("assertPlatformUrl", () => {
  const valid: Array<[Platform, string]> = [
    ["facebook", "https://facebook.com/shop"],
    ["facebook", "https://www.facebook.com/shop"],
    ["facebook", "https://m.facebook.com/shop"],
    ["facebook", "https://fb.com/shop"],
    ["instagram", "https://instagram.com/shop"],
    ["instagram", "https://www.instagram.com/shop"],
    ["tiktok", "https://www.tiktok.com/@shop"],
    ["tiktok", "https://m.tiktok.com/@shop"],
    ["youtube", "https://youtube.com/@shop"],
    ["youtube", "https://m.youtube.com/@shop"],
    ["youtube", "https://youtu.be/abc123"],
  ];

  test.each(valid)("accepts a %s link: %s", (platform, url) => {
    expect(() => assertPlatformUrl(url, platform)).not.toThrow();
  });

  test("rejects http:// links", () => {
    expect(() => assertPlatformUrl("http://facebook.com/shop", "facebook")).toThrow(
      "That link is not a Facebook link.",
    );
  });

  test("rejects a link on another platform's host", () => {
    expect(() => assertPlatformUrl("https://instagram.com/shop", "tiktok")).toThrow(
      "That link is not a TikTok link.",
    );
  });

  test("rejects a host that only ends with the platform name", () => {
    expect(() => assertPlatformUrl("https://notyoutube.com/x", "youtube")).toThrow(
      "That link is not a YouTube link.",
    );
  });

  test("rejects a link with no host", () => {
    expect(() => assertPlatformUrl("instagram.com/shop", "instagram")).toThrow(
      "That link is not an Instagram link.",
    );
    expect(() => assertPlatformUrl("https://", "instagram")).toThrow(ConvexError);
  });

  test("throws a ConvexError so the message reaches the client", () => {
    expect(() => assertPlatformUrl("https://example.com", "facebook")).toThrow(ConvexError);
  });
});
