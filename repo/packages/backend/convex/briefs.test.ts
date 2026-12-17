/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import { DRAFT_DAYS_MAX, PRICE_MAX_TAKA, PRICE_MIN_TAKA } from "./lib/config";
import schema from "./schema";
import { asUser } from "./test/identity";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const inDays = (days: number) => Date.now() + days * 24 * 60 * 60 * 1000;

const validBrief = () => ({
  title: "  Face wash review  ",
  product: "Face wash",
  goals: "Show daily use.",
  tone: "Friendly",
  requirements: "Show the bottle.",
  referenceLinks: [" https://example.com/a "],
  deadline: inDays(10),
  templateId: "product_review",
  productType: "none" as const,
});

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = async (role: "brand" | "creator", withProfile = false) => {
    const userId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", { role });
      if (withProfile) {
        await ctx.db.insert("brandProfiles", {
          userId: id,
          businessName: "Test Brand",
          facebookPageUrl: "https://facebook.com/test",
          category: "beauty",
        });
      }
      return id;
    });
    return await asUser(t, userId);
  };
  return { t, addUser, brand: await addUser("brand", true) };
}

describe("briefs", () => {
  test("a brand saves briefs and reads them back, newest first", async () => {
    const { brand } = await setup();

    const first = await brand.mutation(api.briefs.create, validBrief());
    const second = await brand.mutation(api.briefs.create, {
      ...validBrief(),
      productType: "keep",
      declaredValue: 800,
    });

    const list = await brand.query(api.briefs.listMine, {});
    expect(list?.map((brief) => brief._id)).toEqual([second, first]);
    expect(
      await brand.query(api.briefs.getMine, { briefId: first }),
    ).toMatchObject({
      title: "Face wash review",
      referenceLinks: ["https://example.com/a"],
    });
  });

  test("a none brief saves with no product; a keep brief needs one", async () => {
    const { brand } = await setup();

    const id = await brand.mutation(api.briefs.create, {
      ...validBrief(),
      product: "  ",
    });
    expect(
      await brand.query(api.briefs.getMine, { briefId: id }),
    ).toMatchObject({ product: "" });
    await expect(
      brand.mutation(api.briefs.create, {
        ...validBrief(),
        product: "",
        productType: "keep",
        declaredValue: 800,
      }),
    ).rejects.toThrow("Product must be");
  });

  test("create rejects a creator and a brand without a complete profile", async () => {
    const { t, addUser } = await setup();
    const noProfile = await addUser("brand");
    const creator = await addUser("creator");
    const noLinkId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "brand" }),
    );
    await t.run((ctx) =>
      ctx.db.insert("brandProfiles", {
        userId: noLinkId,
        businessName: "No Link Brand",
        category: "beauty",
      }),
    );
    const noLink = await asUser(t, noLinkId);

    await expect(
      noProfile.mutation(api.briefs.create, validBrief()),
    ).rejects.toThrow("Complete your brand profile before posting a brief.");
    await expect(
      noLink.mutation(api.briefs.create, validBrief()),
    ).rejects.toThrow("Complete your brand profile before posting a brief.");
    expect(await noLink.query(api.users.profileStatus, {})).toMatchObject({
      status: "incomplete",
    });
    await expect(
      creator.mutation(api.briefs.create, validBrief()),
    ).rejects.toThrow("You do not have permission to do that.");
  });

  test.each([
    [
      "keep without a value",
      { productType: "keep" as const },
      "Declared value must be",
    ],
    [
      "none with a value",
      { declaredValue: 500 },
      "Declared value only applies",
    ],
    [
      "a fractional value",
      { productType: "return_required" as const, declaredValue: 1.5 },
      "Declared value must be",
    ],
    [
      "a past deadline",
      { deadline: inDays(-1) },
      "Deadline must be 3 to 60 days",
    ],
    [
      "a distant deadline",
      { deadline: inDays(61) },
      "Deadline must be 3 to 60 days",
    ],
    [
      "an http link",
      { referenceLinks: ["http://example.com"] },
      "must start with https://",
    ],
    [
      "six links",
      { referenceLinks: Array(6).fill("https://example.com") },
      "up to 5 reference links",
    ],
    ["an unknown template", { templateId: "nope" }, "Unknown template: nope."],
    ["a blank title", { title: "   " }, "Title must be 1 to 80 characters."],
    [
      "long goals",
      { goals: "a".repeat(2001) },
      "Goals must be 1 to 2000 characters.",
    ],
  ])("create rejects %s", async (_name, change, message) => {
    const { brand } = await setup();

    await expect(
      brand.mutation(api.briefs.create, { ...validBrief(), ...change }),
    ).rejects.toThrow(message);
  });

  test("draftDays is saved, optional, and checked against the range", async () => {
    const { t, brand } = await setup();

    const withDays = await brand.mutation(api.briefs.create, {
      ...validBrief(),
      draftDays: 5,
    });
    const withoutDays = await brand.mutation(api.briefs.create, validBrief());

    await t.run(async (ctx) => {
      expect((await ctx.db.get("briefs", withDays))?.draftDays).toBe(5);
      expect(
        (await ctx.db.get("briefs", withoutDays))?.draftDays,
      ).toBeUndefined();
    });

    for (const draftDays of [0, 2.5, DRAFT_DAYS_MAX + 1]) {
      await expect(
        brand.mutation(api.briefs.create, { ...validBrief(), draftDays }),
      ).rejects.toThrow("Days for the first draft");
    }
  });

  test("price is saved, optional, and checked against the creator price limits", async () => {
    const { t, brand } = await setup();

    const withPrice = await brand.mutation(api.briefs.create, {
      ...validBrief(),
      price: 3000,
    });
    const withoutPrice = await brand.mutation(api.briefs.create, validBrief());

    await t.run(async (ctx) => {
      expect((await ctx.db.get("briefs", withPrice))?.price).toBe(3000);
      expect((await ctx.db.get("briefs", withoutPrice))?.price).toBeUndefined();
    });
    expect((await brand.query(api.briefs.listMine, {}))?.[1]?.price).toBe(3000);

    for (const price of [PRICE_MIN_TAKA - 1, PRICE_MAX_TAKA + 1, 2500.5]) {
      await expect(
        brand.mutation(api.briefs.create, { ...validBrief(), price }),
      ).rejects.toThrow("Price must be a whole number");
    }
  });

  test("queries return null to anyone who may not read", async () => {
    const { t, addUser, brand } = await setup();
    const briefId = await brand.mutation(api.briefs.create, validBrief());
    const otherBrand = await addUser("brand", true);
    const creator = await addUser("creator");

    expect(await otherBrand.query(api.briefs.getMine, { briefId })).toBeNull();
    expect(await creator.query(api.briefs.getMine, { briefId })).toBeNull();
    expect(await creator.query(api.briefs.listMine, {})).toBeNull();
    expect(await t.query(api.briefs.getMine, { briefId })).toBeNull();
    expect(await t.query(api.briefs.listMine, {})).toBeNull();
    expect(
      await brand.query(api.briefs.getMine, { briefId: "bad-id" }),
    ).toBeNull();
  });
});
