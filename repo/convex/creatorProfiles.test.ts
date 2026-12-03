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

// Includes _generated (convex-test uses it to find the functions root).
const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

describe("creatorProfiles", () => {
  test("getMine returns null when signed out", async () => {
    const t = convexTest(schema, modules);

    expect(await t.query(api.creatorProfiles.getMine, {})).toBeNull();
  });

  test("upsertMine rejects a brand", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "brand" }),
    );

    await expect(
      t.withIdentity({ subject: userId }).mutation(api.creatorProfiles.upsertMine, {
        displayName: "Test Brand",
        bio: "Not a creator.",
        categories: ["food"],
        pricePerVideo: 1000,
        socialAccounts: [],
      }),
    ).rejects.toThrow("You do not have permission to do that.");
  });

  const profileArgs = {
    displayName: "Test Creator",
    bio: "I make videos.",
    categories: ["food"],
    pricePerVideo: 1000,
    socialAccounts: [],
  };

  test("upsertMine saves pay_per_view and getMine returns it", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "creator" }),
    );
    const creator = t.withIdentity({ subject: userId });

    await creator.mutation(api.creatorProfiles.upsertMine, {
      ...profileArgs,
      preferredPayModel: "pay_per_view",
    });

    const profile = await creator.query(api.creatorProfiles.getMine, {});
    expect(profile?.preferredPayModel).toBe("pay_per_view");

    // An update without the field keeps the saved choice.
    await creator.mutation(api.creatorProfiles.upsertMine, profileArgs);
    const again = await creator.query(api.creatorProfiles.getMine, {});
    expect(again?.preferredPayModel).toBe("pay_per_view");
  });

  test("a profile saved before 10.3 returns either", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", { role: "creator" });
      await ctx.db.insert("creatorProfiles", {
        userId: id,
        ...profileArgs,
        approvedByAdmin: true,
      });
      return id;
    });

    const profile = await t
      .withIdentity({ subject: userId })
      .query(api.creatorProfiles.getMine, {});
    expect(profile?.preferredPayModel).toBe("either");

    const { creators } = await t.query(api.creators.listPublic, { page: 0 });
    expect(creators[0]?.preferredPayModel).toBe("either");
  });

  test("upsertMine rejects an unknown pay model", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "creator" }),
    );

    await expect(
      t.withIdentity({ subject: userId }).mutation(api.creatorProfiles.upsertMine, {
        ...profileArgs,
        // @ts-expect-error testing a value the validator must reject
        preferredPayModel: "per_like",
      }),
    ).rejects.toThrow();
  });
});
