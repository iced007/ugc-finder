/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const inDays = (days: number) => Date.now() + days * 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = async (role: "brand" | "creator") => {
    const userId = await t.run(async (ctx) => ctx.db.insert("users", { role }));
    return { userId, as: t.withIdentity({ subject: userId }) };
  };
  const addBrief = (brandId: Id<"users">) =>
    t.run(async (ctx) =>
      ctx.db.insert("briefs", {
        brandId,
        title: "Face wash review",
        product: "Face wash",
        goals: "Show daily use.",
        tone: "Friendly",
        requirements: "Show the bottle.",
        referenceLinks: [],
        deadline: inDays(30),
        productType: "none",
      }),
    );
  const brand = await addUser("brand");
  const briefId = await addBrief(brand.userId);
  return { t, addUser, addBrief, brand: brand.as, briefId };
}

const fixedArgs = (briefId: Id<"briefs">) => ({
  briefId,
  title: "  Summer launch  ",
  platforms: ["instagram" as const],
  slots: 3,
  defaultPayModel: "fixed_bonus" as const,
  defaultTerms: {
    payDays: 14,
    fixedPrice: 7000,
    bonus: 3000,
    viewTarget: 50000,
  },
  applyBy: inDays(7),
});

describe("campaigns", () => {
  test("fixed_bonus holds fixed price plus bonus; a bonus needs a target", async () => {
    const { brand, briefId } = await setup();
    const args = fixedArgs(briefId);

    await expect(
      brand.mutation(api.campaigns.create, {
        ...args,
        defaultTerms: { payDays: 14, fixedPrice: 7000, bonus: 3000 },
      }),
    ).rejects.toThrow("A bonus needs a view target.");

    const campaignId = await brand.mutation(api.campaigns.create, args);
    const campaign = await brand.query(api.campaigns.getMine, { campaignId });
    expect(campaign).toMatchObject({
      title: "Summer launch",
      status: "open",
      slots: 3,
      hold: 10000,
    });
    expect(await brand.query(api.campaigns.listMine, {})).toHaveLength(1);
  });

  test("pay_per_view sets the rate from the target, and needs a rate or target", async () => {
    const { brand, briefId } = await setup();
    const base = {
      ...fixedArgs(briefId),
      defaultPayModel: "pay_per_view" as const,
    };

    const campaignId = await brand.mutation(api.campaigns.create, {
      ...base,
      defaultTerms: { payDays: 14, maxPrice: 5000, viewTarget: 100000 },
    });
    const campaign = await brand.query(api.campaigns.getMine, { campaignId });
    expect(campaign?.defaultTerms).toEqual({
      payDays: 14,
      maxPrice: 5000,
      viewTarget: 100000,
      ratePer1k: 50,
    });
    expect(campaign?.hold).toBe(5000);

    await expect(
      brand.mutation(api.campaigns.create, {
        ...base,
        defaultTerms: { payDays: 14, maxPrice: 5000 },
      }),
    ).rejects.toThrow("Set a rate per 1,000 views or a view target.");

    // ৳100,000 at 1,000 views gives ৳100,000 per 1,000, over the ৳1,000 cap.
    await expect(
      brand.mutation(api.campaigns.create, {
        ...base,
        defaultTerms: { payDays: 14, maxPrice: 100000, viewTarget: 1000 },
      }),
    ).rejects.toThrow("It must be ৳10 to ৳1000.");
    // Exactly at the cap is allowed: ৳1,000 at 1,000 views.
    await expect(
      brand.mutation(api.campaigns.create, {
        ...base,
        defaultTerms: { payDays: 14, maxPrice: 1000, viewTarget: 1000 },
      }),
    ).resolves.toBeDefined();
  });

  test.each([
    [
      "too few pay days",
      { defaultTerms: { payDays: 6, fixedPrice: 7000 } },
      "Pay days must be",
    ],
    [
      "too many pay days",
      { defaultTerms: { payDays: 61, fixedPrice: 7000 } },
      "Pay days must be",
    ],
    ["two slots", { slots: 2 }, "Applications must be 3 to 20."],
    ["too many slots", { slots: 21 }, "Applications must be 3 to 20."],
    [
      "a low price",
      { defaultTerms: { payDays: 14, fixedPrice: 499 } },
      "Fixed price must be",
    ],
    [
      "a high price",
      { defaultTerms: { payDays: 14, fixedPrice: 100001 } },
      "Fixed price must be",
    ],
    [
      "a fractional price",
      { defaultTerms: { payDays: 14, fixedPrice: 700.5 } },
      "Fixed price must be",
    ],
    [
      "a small view target",
      { defaultTerms: { payDays: 14, fixedPrice: 7000, viewTarget: 999 } },
      "View target must be",
    ],
    [
      "an apply-by date under a day away",
      { applyBy: inDays(1) - 3600000 },
      "Apply-by date",
    ],
    [
      "an apply-by date after the deadline",
      { applyBy: inDays(31) },
      "Apply-by date",
    ],
    ["no platforms", { platforms: [] }, "Pick Instagram, Facebook or both"],
  ])("create rejects %s", async (_name, change, message) => {
    const { brand, briefId } = await setup();

    await expect(
      brand.mutation(api.campaigns.create, {
        ...fixedArgs(briefId),
        ...change,
      }),
    ).rejects.toThrow(message);
  });

  test("create rejects another brand's brief and a creator", async () => {
    const { addUser, addBrief, brand, briefId } = await setup();
    const other = await addUser("brand");
    const otherBriefId = await addBrief(other.userId);
    const creator = await addUser("creator");

    await expect(
      brand.mutation(api.campaigns.create, fixedArgs(otherBriefId)),
    ).rejects.toThrow("Brief not found.");
    await expect(
      creator.as.mutation(api.campaigns.create, fixedArgs(briefId)),
    ).rejects.toThrow("You do not have permission to do that.");
  });

  test("cancel works on a new campaign; close twice is rejected", async () => {
    const { addUser, brand, briefId } = await setup();
    const first = await brand.mutation(
      api.campaigns.create,
      fixedArgs(briefId),
    );
    const second = await brand.mutation(
      api.campaigns.create,
      fixedArgs(briefId),
    );
    const other = await addUser("brand");

    await expect(
      other.as.mutation(api.campaigns.cancel, { campaignId: first }),
    ).rejects.toThrow("Campaign not found.");

    await brand.mutation(api.campaigns.cancel, { campaignId: first });
    expect(
      (await brand.query(api.campaigns.getMine, { campaignId: first }))?.status,
    ).toBe("cancelled");

    await brand.mutation(api.campaigns.close, { campaignId: second });
    await expect(
      brand.mutation(api.campaigns.close, { campaignId: second }),
    ).rejects.toThrow("Only an open campaign can be changed.");
  });

  test("queries return null to anyone who may not read", async () => {
    const { t, addUser, brand, briefId } = await setup();
    const campaignId = await brand.mutation(
      api.campaigns.create,
      fixedArgs(briefId),
    );
    const other = await addUser("brand");
    const creator = await addUser("creator");

    expect(
      await other.as.query(api.campaigns.getMine, { campaignId }),
    ).toBeNull();
    expect(await creator.as.query(api.campaigns.listMine, {})).toBeNull();
    expect(await t.query(api.campaigns.listMine, {})).toBeNull();
    expect(
      await brand.query(api.campaigns.getMine, { campaignId: "bad-id" }),
    ).toBeNull();
  });
});
