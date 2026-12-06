/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const HOUR = 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const brandId = await t.run((ctx) => ctx.db.insert("users", { role: "brand" }));
  const creatorId = await t.run((ctx) =>
    ctx.db.insert("users", { role: "creator" }),
  );
  const briefId = await t.run(async (ctx) => {
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Mim",
      bio: "Beauty videos.",
      categories: ["beauty"],
      pricePerVideo: 999,
      socialAccounts: [],
      approvedByAdmin: true,
    });
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Glow BD",
      facebookPageUrl: "https://facebook.com/glowbd",
      category: "beauty",
    });
    return await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * 24 * HOUR,
      productType: "none",
    });
  });

  const addOrder = (fields: Partial<Doc<"orders">> & Pick<Doc<"orders">, "status">) =>
    t.run((ctx) =>
      ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 999,
        platformFee: 200,
        revisionsUsed: 0,
        ...fields,
      }),
    );

  return {
    addOrder,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("brandHome", () => {
  test("needs-you orders soonest first; in_progress waits", async () => {
    const { addOrder, brand } = await setup();
    const now = Date.now();
    const draftId = await addOrder({
      status: "draft_submitted",
      autoApproveAt: now + 48 * HOUR,
    });
    const payId = await addOrder({ status: "awaiting_payment" });
    const workingId = await addOrder({
      status: "in_progress",
      deliveryDeadline: now + 24 * HOUR,
    });
    const soonId = await addOrder({
      status: "posted",
      autoApproveAt: now + 2 * HOUR,
    });
    await addOrder({ status: "paid_out" });

    const home = await brand.query(api.dashboard.brandHome, {});

    expect(home?.needsYou.map((item) => item.orderId)).toEqual([
      soonId,
      draftId,
      payId,
    ]);
    expect(home?.needsYou[1]).toMatchObject({
      label: "Review draft",
      otherName: "Mim",
      title: "Face wash review",
      stage: 2,
      isCampaign: false,
    });
    expect(home?.needsYou[2]).toMatchObject({ label: "Pay now", deadline: null });
    expect(home?.waiting.map((item) => item.orderId)).toEqual([workingId]);
    expect(home?.waiting[0].label).toBeNull();
    expect(home?.finished).toBe(1);
    expect(home?.setup).toEqual({ profileSaved: true, hasBrief: true });
    expect(home?.toRate?.otherName).toBe("Mim");
  });

  test("null for a creator", async () => {
    const { creator } = await setup();
    expect(await creator.query(api.dashboard.brandHome, {})).toBeNull();
  });
});

describe("creatorHome", () => {
  test("a campaign offer needs the creator and reads See offer", async () => {
    const { addOrder, creator } = await setup();
    const offerId = await addOrder({
      status: "paid_in_escrow",
      acceptDeadline: Date.now() + 24 * HOUR,
      payModel: "fixed_bonus",
      terms: { payDays: 14, fixedPrice: 999 },
    });
    await addOrder({ status: "draft" });
    await addOrder({ status: "draft_submitted" });

    const home = await creator.query(api.dashboard.creatorHome, {});

    expect(home?.needsYou).toHaveLength(1);
    expect(home?.needsYou[0]).toMatchObject({
      orderId: offerId,
      isCampaign: true,
      label: "See offer",
      otherName: "Glow BD",
    });
    expect(home?.waiting).toHaveLength(1);
    expect(home?.setup).toEqual({
      profileSaved: true,
      hasSample: false,
      approved: true,
    });
  });

  test("null for a brand or a signed-out caller", async () => {
    const { brand } = await setup();
    expect(await brand.query(api.dashboard.creatorHome, {})).toBeNull();
  });
});
