/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { engagementReason } from "./campaignSuggestions";
import { rankFor } from "./lib/ranks";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

type Creator = {
  category?: string;
  completedOrders?: number;
  platform?: string;
  followers?: number;
  avgViews?: number;
  preferredPayModel?: Doc<"creatorProfiles">["preferredPayModel"];
};

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const campaignId = await t.run(async (ctx) => {
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Glow BD",
      facebookPageUrl: "https://facebook.com/glowbd",
      category: "beauty",
    });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now(),
      productType: "none",
    });
    return await ctx.db.insert("campaigns", {
      brandId,
      briefId,
      title: "Glow launch",
      platforms: ["instagram"],
      slots: 3,
      defaultPayModel: "fixed_bonus",
      defaultTerms: { payDays: 14, fixedPrice: 7000 },
      applyBy: Date.now() + 7 * 24 * 60 * 60 * 1000,
      status: "open",
      createdAt: Date.now(),
    });
  });
  const addCreator = (name: string, creator: Creator = {}) =>
    t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", { role: "creator" });
      await ctx.db.insert("creatorProfiles", {
        userId,
        displayName: name,
        bio: "",
        categories: [creator.category ?? "beauty"],
        pricePerVideo: 999,
        socialAccounts: [
          {
            platform: creator.platform ?? "instagram",
            pageUrl: "https://instagram.com/x",
            followerCount: creator.followers ?? 1000,
            avgViews: creator.avgViews ?? 100,
          },
        ],
        approvedByAdmin: true,
        completedOrders: creator.completedOrders,
        preferredPayModel: creator.preferredPayModel,
      });
      return userId;
    });
  const brand = t.withIdentity({ subject: brandId });
  const list = () =>
    brand.query(api.campaignSuggestions.listForCampaign, { campaignId });
  const names = async () =>
    (await list())?.creators.map((creator) => creator.displayName);

  return { t, addUser, addCreator, brand, brandId, campaignId, list, names };
}

describe("listForCampaign", () => {
  test("a category match with 3 orders comes before a mismatch with 30", async () => {
    const { addCreator, names } = await setup();
    await addCreator("Food 30", { category: "food", completedOrders: 30 });
    await addCreator("Beauty 3", { completedOrders: 3 });

    expect(await names()).toEqual(["Beauty 3", "Food 30"]);
  });

  test("among matches, 20 completed orders come before 5", async () => {
    const { addCreator, names } = await setup();
    await addCreator("Five", { completedOrders: 5 });
    await addCreator("Twenty", { completedOrders: 20 });

    expect(await names()).toEqual(["Twenty", "Five"]);
  });

  test("at equal rank, higher engagement comes first", async () => {
    const { addCreator, names } = await setup();
    await addCreator("Low", { avgViews: 20 });
    await addCreator("High", { avgViews: 300 });

    expect(await names()).toEqual(["High", "Low"]);
  });

  test("leaves out applicants, ordered creators and other platforms", async () => {
    const { t, addCreator, brandId, campaignId, names, list } = await setup();
    const applied = await addCreator("Applied");
    const ordered = await addCreator("Ordered");
    await addCreator("Facebook only", { platform: "facebook" });
    await addCreator("Free");
    await t.run(async (ctx) => {
      await ctx.db.insert("applications", {
        campaignId,
        creatorId: applied,
        pitch: "Hi",
        status: "applied",
        createdAt: Date.now(),
      });
      const campaign = await ctx.db.get("campaigns", campaignId);
      await ctx.db.insert("orders", {
        briefId: campaign!.briefId,
        brandId,
        creatorId: ordered,
        orderType: "post_on_page",
        price: 7000,
        platformFee: 1400,
        status: "awaiting_payment",
        revisionsUsed: 0,
        campaignId,
      });
    });

    expect(await names()).toEqual(["Free"]);
    expect((await list())?.slotsLeft).toBe(2);
  });

  test("another brand and a creator get null", async () => {
    const { t, addUser, addCreator, campaignId } = await setup();
    const otherBrand = t.withIdentity({ subject: await addUser("brand") });
    const creator = t.withIdentity({ subject: await addCreator("Rima") });

    for (const caller of [otherBrand, creator, t]) {
      expect(
        await caller.query(api.campaignSuggestions.listForCampaign, {
          campaignId,
        }),
      ).toBeNull();
    }
  });

  test("every reason matches the row's own data", async () => {
    const { addCreator, list } = await setup();
    await addCreator("Rima", {
      completedOrders: 12,
      avgViews: 41,
      preferredPayModel: "fixed_bonus",
    });
    await addCreator("Sadia", {
      category: "food",
      preferredPayModel: "pay_per_view",
    });

    const result = await list();
    expect(result?.creators).toHaveLength(2);

    for (const row of result?.creators ?? []) {
      const expected = [
        ...(row.displayName === "Rima" ? ["Makes beauty content"] : []),
        rankFor(row.completedOrders).label,
        ...(row.engagement ? [engagementReason(row.engagement)] : []),
        ...(row.preferredPayModel === "fixed_bonus"
          ? ["Prefers fixed price"]
          : []),
      ];
      expect(row.reasons).toEqual(expected);
    }
    expect(result?.creators[0].reasons).toEqual([
      "Makes beauty content",
      "Rank 1",
      "4.1% engagement (self-reported)",
      "Prefers fixed price",
    ]);
  });
});
