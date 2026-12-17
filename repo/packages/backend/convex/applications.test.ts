/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { MAX_APPLICATIONS_PER_DAY } from "./lib/config";
import schema from "./schema";
import { asUser } from "./test/identity";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const inDays = (days: number) => Date.now() + days * 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);

  const brandId = await t.run(async (ctx) =>
    ctx.db.insert("users", { role: "brand" }),
  );
  const brand = await asUser(t, brandId);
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
      category: "beauty",
    }),
  );

  const addCampaign = (
    overrides: Partial<{ applyBy: number; status: "open" | "closed" }> = {},
  ) =>
    t.run(async (ctx) =>
      ctx.db.insert("campaigns", {
        brandId,
        briefId,
        title: "Summer launch",
        platforms: ["instagram"],
        slots: 3,
        defaultPayModel: "fixed_bonus",
        defaultTerms: { payDays: 14, fixedPrice: 7000 },
        applyBy: inDays(7),
        status: "open",
        createdAt: Date.now(),
        ...overrides,
      }),
    );

  const addCreator = async (approved: boolean) => {
    const userId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", { role: "creator" });
      await ctx.db.insert("creatorProfiles", {
        userId: id,
        displayName: "Rina",
        bio: "Beauty creator",
        categories: ["beauty"],
        pricePerVideo: 2000,
        socialAccounts: [],
        approvedByAdmin: approved,
      });
      return id;
    });
    return { userId, as: await asUser(t, userId) };
  };

  const addSample = (creatorId: Id<"users">) =>
    t.run(async (ctx) =>
      ctx.db.insert("sampleVideos", {
        creatorId,
        key: `samples/${creatorId}/1.mp4`,
        contentType: "video/mp4",
        sizeBytes: 1000,
        durationSeconds: 20,
        status: "ready",
        reviewStatus: "approved",
        createdAt: Date.now(),
      }),
    );

  return { t, brand, addCampaign, addCreator, addSample };
}

const applyArgs = (campaignId: Id<"campaigns">) => ({
  campaignId,
  pitch: "  I post skincare reels every week.  ",
  agreedToTerms: true,
});

describe("applications", () => {
  test("an unapproved creator and a brand get null from listOpen", async () => {
    const { brand, addCampaign, addCreator } = await setup();
    await addCampaign();
    const unapproved = await addCreator(false);
    const approved = await addCreator(true);

    expect(await unapproved.as.query(api.applications.listOpen, { page: 0 }))
      .toBeNull();
    expect(await brand.query(api.applications.listOpen, { page: 0 }))
      .toBeNull();

    const open = await approved.as.query(api.applications.listOpen, {
      page: 0,
    });
    expect(open?.campaigns).toHaveLength(1);
    expect(open?.campaigns[0]).toMatchObject({
      title: "Summer launch",
      product: "Face wash",
      category: "beauty",
      maxEarning: 7000,
      placesLeft: 3,
      applied: false,
    });
  });

  test("a second application is rejected; after withdraw a new one is allowed", async () => {
    const { addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const creator = await addCreator(true);

    const first = await creator.as.mutation(
      api.applications.apply,
      applyArgs(campaignId),
    );
    await expect(
      creator.as.mutation(api.applications.apply, applyArgs(campaignId)),
    ).rejects.toThrow("already applied");

    const open = await creator.as.query(api.applications.listOpen, { page: 0 });
    expect(open?.campaigns[0]?.applied).toBe(true);

    await creator.as.mutation(api.applications.withdraw, {
      applicationId: first,
    });
    await creator.as.mutation(api.applications.apply, applyArgs(campaignId));

    const mine = await creator.as.query(api.applications.listMine, {});
    expect(mine?.map((row) => row.status)).toEqual(["applied", "withdrawn"]);
    expect(mine?.[0]).toMatchObject({
      title: "Summer launch",
      pitch: "I post skincare reels every week.",
    });
  });

  test("only the owner withdraws, and only an applied application", async () => {
    const { addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const creator = await addCreator(true);
    const other = await addCreator(true);

    const applicationId = await creator.as.mutation(
      api.applications.apply,
      applyArgs(campaignId),
    );
    await expect(
      other.as.mutation(api.applications.withdraw, { applicationId }),
    ).rejects.toThrow("Application not found.");

    await creator.as.mutation(api.applications.withdraw, { applicationId });
    await expect(
      creator.as.mutation(api.applications.withdraw, { applicationId }),
    ).rejects.toThrow("Only a pending application");
  });

  test("the eleventh application in 24 hours is rejected", async () => {
    const { addCampaign, addCreator } = await setup();
    const creator = await addCreator(true);

    for (let i = 0; i < MAX_APPLICATIONS_PER_DAY; i += 1) {
      const campaignId = await addCampaign();
      await creator.as.mutation(api.applications.apply, applyArgs(campaignId));
    }

    const eleventh = await addCampaign();
    await expect(
      creator.as.mutation(api.applications.apply, applyArgs(eleventh)),
    ).rejects.toThrow(`at most ${MAX_APPLICATIONS_PER_DAY} campaigns`);
  });

  test("applying after applyBy or to a closed campaign is rejected", async () => {
    const { t, addCampaign, addCreator } = await setup();
    const creator = await addCreator(true);

    const closed = await addCampaign({ status: "closed" });
    await expect(
      creator.as.mutation(api.applications.apply, applyArgs(closed)),
    ).rejects.toThrow("no longer taking applications");

    const late = await addCampaign();
    await t.run(async (ctx) =>
      ctx.db.patch("campaigns", late, { applyBy: Date.now() - 1000 }),
    );
    await expect(
      creator.as.mutation(api.applications.apply, applyArgs(late)),
    ).rejects.toThrow("no longer taking applications");

    const open = await creator.as.query(api.applications.listOpen, { page: 0 });
    expect(open?.campaigns).toHaveLength(0);
  });

  test("agreedToTerms false is rejected", async () => {
    const { addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const creator = await addCreator(true);

    await expect(
      creator.as.mutation(api.applications.apply, {
        ...applyArgs(campaignId),
        agreedToTerms: false,
      }),
    ).rejects.toThrow("agree to keep the video up");
  });

  test("another creator's sample is rejected; the creator's own is accepted", async () => {
    const { addCampaign, addCreator, addSample } = await setup();
    const campaignId = await addCampaign();
    const creator = await addCreator(true);
    const other = await addCreator(true);
    const otherSample = await addSample(other.userId);
    const ownSample = await addSample(creator.userId);

    await expect(
      creator.as.mutation(api.applications.apply, {
        ...applyArgs(campaignId),
        sampleId: otherSample,
      }),
    ).rejects.toThrow("approved samples");

    await creator.as.mutation(api.applications.apply, {
      ...applyArgs(campaignId),
      sampleId: ownSample,
    });
  });

  test("applications stop at slots; a withdrawal frees a place", async () => {
    const { addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const creators = [];
    for (let i = 0; i < 4; i += 1) {
      creators.push(await addCreator(true));
    }

    const first = await creators[0].as.mutation(
      api.applications.apply,
      applyArgs(campaignId),
    );
    await creators[1].as.mutation(api.applications.apply, applyArgs(campaignId));
    await creators[2].as.mutation(api.applications.apply, applyArgs(campaignId));
    await expect(
      creators[3].as.mutation(api.applications.apply, applyArgs(campaignId)),
    ).rejects.toThrow("no places left");

    const open = await creators[3].as.query(api.applications.listOpen, {
      page: 0,
    });
    expect(open?.campaigns[0]?.placesLeft).toBe(0);

    await creators[0].as.mutation(api.applications.withdraw, {
      applicationId: first,
    });
    await creators[3].as.mutation(api.applications.apply, applyArgs(campaignId));
  });

  test("an empty pitch and an unapproved creator are rejected", async () => {
    const { addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const approved = await addCreator(true);
    const unapproved = await addCreator(false);

    await expect(
      approved.as.mutation(api.applications.apply, {
        ...applyArgs(campaignId),
        pitch: "   ",
      }),
    ).rejects.toThrow("Pitch must be");
    await expect(
      unapproved.as.mutation(api.applications.apply, applyArgs(campaignId)),
    ).rejects.toThrow("must be approved");
  });

  test("listMine returns the offer's order and its status", async () => {
    const { t, addCampaign, addCreator } = await setup();
    const campaignId = await addCampaign();
    const creator = await addCreator(true);
    const applicationId = await creator.as.mutation(
      api.applications.apply,
      applyArgs(campaignId),
    );

    const orderId = await t.run(async (ctx) => {
      const campaign = await ctx.db.get("campaigns", campaignId);
      const brandId = campaign!.brandId;
      const orderId = await ctx.db.insert("orders", {
        briefId: campaign!.briefId,
        brandId,
        creatorId: creator.userId,
        orderType: "post_on_page",
        price: 999,
        platformFee: 200,
        status: "awaiting_payment",
        revisionsUsed: 0,
      });
      await ctx.db.patch("applications", applicationId, {
        status: "accepted",
        orderId,
      });
      return orderId;
    });

    expect(await creator.as.query(api.applications.listMine)).toMatchObject([
      { status: "accepted", orderId, orderStatus: "awaiting_payment" },
    ]);
  });
});
