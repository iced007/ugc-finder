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

const PPV_TERMS = { payDays: 14, maxPrice: 5000, viewTarget: 100000 };
const FIXED_TERMS = {
  payDays: 14,
  fixedPrice: 7000,
  bonus: 3000,
  viewTarget: 50000,
};

async function setup() {
  const t = convexTest(schema, modules);

  const addBrand = async () => {
    const brandId = await t.run(async (ctx) =>
      ctx.db.insert("users", { role: "brand" }),
    );
    const briefId = await t.run(async (ctx) =>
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
    const campaignId = await t.run(async (ctx) =>
      ctx.db.insert("campaigns", {
        brandId,
        briefId,
        title: "Summer launch",
        platforms: ["instagram"],
        slots: 2,
        defaultPayModel: "fixed_bonus",
        defaultTerms: FIXED_TERMS,
        applyBy: inDays(7),
        status: "open",
        createdAt: Date.now(),
      }),
    );
    return { as: t.withIdentity({ subject: brandId }), campaignId };
  };

  const addCreator = async () => {
    const userId = await t.run(async (ctx) =>
      ctx.db.insert("users", { role: "creator" }),
    );
    const profileId = await t.run(async (ctx) =>
      ctx.db.insert("creatorProfiles", {
        userId,
        displayName: "Rina",
        bio: "Beauty creator",
        categories: ["beauty"],
        pricePerVideo: 2000,
        socialAccounts: [],
        approvedByAdmin: true,
        preferredPayModel: "fixed_bonus",
      }),
    );
    return { userId, profileId, as: t.withIdentity({ subject: userId }) };
  };

  return { t, addBrand, addCreator };
}

const ledgerOf = (
  t: Awaited<ReturnType<typeof setup>>["t"],
  orderId: Id<"orders">,
) =>
  t.run(async (ctx) =>
    ctx.db
      .query("ledgerEntries")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .collect(),
  );

describe("campaignOrders", () => {
  test("accepting an application with pay_per_view 5,000 makes an awaiting_payment order", async () => {
    const { t, addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const creator = await addCreator();

    const applicationId = await creator.as.mutation(api.applications.apply, {
      campaignId: brand.campaignId,
      pitch: "I post skincare reels.",
      agreedToTerms: true,
    });

    const applicants = await brand.as.query(
      api.campaignOrders.listApplicants,
      { campaignId: brand.campaignId },
    );
    expect(applicants).toHaveLength(1);
    expect(applicants?.[0]).toMatchObject({
      profileId: creator.profileId,
      preferredPayModel: "fixed_bonus",
      completedOrders: 0,
      pitch: "I post skincare reels.",
    });

    const orderId = await brand.as.mutation(api.campaignOrders.offer, {
      campaignId: brand.campaignId,
      profileId: creator.profileId,
      payModel: "pay_per_view",
      terms: PPV_TERMS,
      applicationId,
    });

    const order = await t.run(async (ctx) => ctx.db.get("orders", orderId));
    expect(order).toMatchObject({
      status: "awaiting_payment",
      orderType: "post_on_page",
      price: 5000,
      platformFee: 1000,
      campaignId: brand.campaignId,
      payModel: "pay_per_view",
      terms: { ...PPV_TERMS, ratePer1k: 50 },
    });

    const application = await t.run(async (ctx) =>
      ctx.db.get("applications", applicationId),
    );
    expect(application).toMatchObject({ status: "accepted", orderId });

    const offer = await creator.as.query(api.campaignOrders.getOffer, {
      orderId,
    });
    expect(offer).toMatchObject({ payModel: "pay_per_view", maxEarning: 5000 });

    // After pay, the ledger hold equals the price.
    await brand.as.mutation(api.orders.pay, { orderId });
    const holds = (await ledgerOf(t, orderId)).filter(
      (entry) => entry.type === "hold",
    );
    expect(holds.map((entry) => entry.amount)).toEqual([5000]);
  });

  test("an invite with fixed_bonus 7,000 + 3,000 gives price 10,000", async () => {
    const { t, addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const creator = await addCreator();

    const orderId = await brand.as.mutation(api.campaignOrders.offer, {
      campaignId: brand.campaignId,
      profileId: creator.profileId,
      payModel: "fixed_bonus",
      terms: FIXED_TERMS,
    });

    const order = await t.run(async (ctx) => ctx.db.get("orders", orderId));
    expect(order).toMatchObject({ price: 10000, platformFee: 2000 });
  });

  test("an offer past slots and a second offer to the same creator are rejected", async () => {
    const { addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const first = await addCreator();
    const second = await addCreator();
    const third = await addCreator();
    const invite = (profileId: Id<"creatorProfiles">) =>
      brand.as.mutation(api.campaignOrders.offer, {
        campaignId: brand.campaignId,
        profileId,
        payModel: "fixed_bonus",
        terms: FIXED_TERMS,
      });

    await invite(first.profileId);
    await expect(invite(first.profileId)).rejects.toThrow(
      "already has an open order",
    );
    await invite(second.profileId);
    await expect(invite(third.profileId)).rejects.toThrow("no slots left");
  });

  test("a cancelled order frees its slot", async () => {
    const { addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const creators = [await addCreator(), await addCreator(), await addCreator()];
    const invite = (profileId: Id<"creatorProfiles">) =>
      brand.as.mutation(api.campaignOrders.offer, {
        campaignId: brand.campaignId,
        profileId,
        payModel: "fixed_bonus",
        terms: FIXED_TERMS,
      });

    const orderId = await invite(creators[0].profileId);
    await invite(creators[1].profileId);
    await brand.as.mutation(api.orders.cancel, { orderId });
    await invite(creators[2].profileId);
  });

  test("listOrders returns only the campaign's orders, to its brand only", async () => {
    const { t, addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const otherBrand = await addBrand();
    const creator = await addCreator();
    const args = { campaignId: brand.campaignId };
    const offerTo = (owner: typeof brand) =>
      owner.as.mutation(api.campaignOrders.offer, {
        campaignId: owner.campaignId,
        profileId: creator.profileId,
        payModel: "fixed_bonus",
        terms: FIXED_TERMS,
      });

    const orderId = await offerTo(brand);
    await offerTo(otherBrand);

    const { listOrders } = api.campaignOrders;
    expect(await brand.as.query(listOrders, args)).toEqual([
      {
        _id: orderId,
        status: "awaiting_payment",
        price: 10000,
        displayName: "Rina",
      },
    ]);
    expect(await otherBrand.as.query(listOrders, args)).toBeNull();
    expect(await creator.as.query(listOrders, args)).toBeNull();
    expect(await t.query(listOrders, args)).toBeNull();
  });

  test("another brand's campaign is rejected", async () => {
    const { addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const otherBrand = await addBrand();
    const creator = await addCreator();

    await expect(
      otherBrand.as.mutation(api.campaignOrders.offer, {
        campaignId: brand.campaignId,
        profileId: creator.profileId,
        payModel: "fixed_bonus",
        terms: FIXED_TERMS,
      }),
    ).rejects.toThrow("Campaign not found.");
    expect(
      await otherBrand.as.query(api.campaignOrders.listApplicants, {
        campaignId: brand.campaignId,
      }),
    ).toBeNull();
  });

  test("reject waits for apply-by, then marks the application with its note", async () => {
    const { t, addBrand, addCreator } = await setup();
    const brand = await addBrand();
    const creator = await addCreator();

    const applicationId = await creator.as.mutation(api.applications.apply, {
      campaignId: brand.campaignId,
      pitch: "Pick me.",
      agreedToTerms: true,
    });
    await expect(
      brand.as.mutation(api.campaignOrders.reject, { applicationId }),
    ).rejects.toThrow("once applications close");

    await t.run(async (ctx) =>
      ctx.db.patch("campaigns", brand.campaignId, {
        applyBy: Date.now() - 1000,
      }),
    );
    await brand.as.mutation(api.campaignOrders.reject, {
      applicationId,
      note: "  Not the right fit.  ",
    });

    const application = await t.run(async (ctx) =>
      ctx.db.get("applications", applicationId),
    );
    expect(application).toMatchObject({
      status: "rejected",
      rejectNote: "Not the right fit.",
    });
    await expect(
      brand.as.mutation(api.campaignOrders.reject, { applicationId }),
    ).rejects.toThrow("Only a pending application");
  });
});
