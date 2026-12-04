/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";

// Convex Auth runs as a component that convex-test does not load, so the user
// lookup is mocked: the identity's subject (set by withIdentity) is the user ID.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup(role: "brand" | "creator" = "brand") {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { role, email: "owner@example.com" }),
  );
  const asUser = t.withIdentity({ subject: userId });
  const getProfile = () =>
    t.run((ctx) =>
      ctx.db
        .query("brandProfiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique(),
    );

  return { asUser, getProfile };
}

const base = { businessName: "Shop BD", category: "beauty" };

describe("brandProfiles.upsertMine", () => {
  test("saves with only an Instagram link", async () => {
    const { asUser, getProfile } = await setup();

    await asUser.mutation(api.brandProfiles.upsertMine, {
      ...base,
      instagramUrl: " https://www.instagram.com/shopbd ",
      facebookPageUrl: "",
    });

    const profile = await getProfile();
    expect(profile?.instagramUrl).toBe("https://www.instagram.com/shopbd");
    expect(profile?.facebookPageUrl).toBeUndefined();
  });

  test("rejects a profile with no social link", async () => {
    const { asUser } = await setup();

    await expect(
      asUser.mutation(api.brandProfiles.upsertMine, base),
    ).rejects.toThrow("Add at least one social link for your business.");
  });

  test("rejects a YouTube link in the Instagram field", async () => {
    const { asUser } = await setup();

    await expect(
      asUser.mutation(api.brandProfiles.upsertMine, {
        ...base,
        instagramUrl: "https://youtube.com/@shopbd",
      }),
    ).rejects.toThrow("That link is not an Instagram link.");
  });

  test("saves brandEmail lowercase and normalizes the phone", async () => {
    const { asUser, getProfile } = await setup();

    await asUser.mutation(api.brandProfiles.upsertMine, {
      ...base,
      tiktokUrl: "https://tiktok.com/@shopbd",
      brandEmail: "Hello@ShopBD.com",
      contactPhone: "+8801712345678",
    });

    const profile = await getProfile();
    expect(profile?.brandEmail).toBe("hello@shopbd.com");
    expect(profile?.contactPhone).toBe("01712345678");
  });

  test("rejects a creator", async () => {
    const { asUser } = await setup("creator");

    await expect(
      asUser.mutation(api.brandProfiles.upsertMine, {
        ...base,
        youtubeUrl: "https://youtu.be/abc",
      }),
    ).rejects.toThrow("You do not have permission to do that.");
  });
});

describe("brandProfiles.getMine", () => {
  test("returns the account email while brandEmail is missing", async () => {
    const { asUser } = await setup();

    await asUser.mutation(api.brandProfiles.upsertMine, {
      ...base,
      facebookPageUrl: "https://fb.com/shopbd",
    });

    const profile = await asUser.query(api.brandProfiles.getMine, {});
    expect(profile?.accountEmail).toBe("owner@example.com");
  });
});
