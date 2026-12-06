/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

// R2 is never called in tests: HEAD reports whatever size the test sets.
const r2 = vi.hoisted(() => ({
  sizeBytes: 1000,
  deleteObject: vi.fn(async (key: string) => void key),
}));
vi.mock("./lib/r2", () => ({
  presignPut: async (key: string) => `https://r2.test/${key}?put`,
  presignGet: async (key: string) => `https://r2.test/${key}?get`,
  headObject: async () => ({ status: 200, sizeBytes: r2.sizeBytes }),
  deleteObject: r2.deleteObject,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const image = { contentType: "image/png", sizeBytes: 1000 };

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  await t.run((ctx) =>
    ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Shop BD",
      category: "beauty",
      facebookPageUrl: "https://facebook.com/shop",
    }),
  );
  const as = (userId: Id<"users">) => t.withIdentity({ subject: userId });

  return { t, addUser, brandId, brand: as(brandId), as };
}

beforeEach(() => {
  r2.sizeBytes = 1000;
  r2.deleteObject.mockClear();
});

describe("brandLogo", () => {
  test("a brand uploads, replaces and removes its logo", async () => {
    const { brand } = await setup();

    const first = await brand.action(api.brandLogo.createUpload, image);
    expect(first.key).toMatch(/^brands\/.+\/logo\/.+\.png$/);
    await brand.action(api.brandLogo.confirm, { key: first.key });
    expect((await brand.action(api.brandLogo.getUrl, {}))?.url).toContain(
      first.key,
    );

    const second = await brand.action(api.brandLogo.createUpload, image);
    await brand.action(api.brandLogo.confirm, { key: second.key });
    expect(r2.deleteObject).toHaveBeenCalledWith(first.key);

    await brand.action(api.brandLogo.remove, {});
    expect(r2.deleteObject).toHaveBeenCalledWith(second.key);
    expect(await brand.action(api.brandLogo.getUrl, {})).toBeNull();
  });

  test("confirm rejects and deletes a 2 MB file", async () => {
    const { brand } = await setup();
    const { key } = await brand.action(api.brandLogo.createUpload, image);

    r2.sizeBytes = 2 * 1024 * 1024;
    await expect(brand.action(api.brandLogo.confirm, { key })).rejects.toThrow(
      "Your logo must be 1 MB or smaller.",
    );
    expect(r2.deleteObject).toHaveBeenCalledWith(key);
    expect(await brand.action(api.brandLogo.getUrl, {})).toBeNull();
  });

  test("createUpload rejects a creator and a large or wrong file", async () => {
    const { addUser, brand, as } = await setup();
    const creator = as(await addUser("creator"));

    await expect(
      creator.action(api.brandLogo.createUpload, image),
    ).rejects.toThrow("You do not have permission to do that.");
    await expect(
      brand.action(api.brandLogo.createUpload, {
        ...image,
        sizeBytes: 2 * 1024 * 1024,
      }),
    ).rejects.toThrow("Your logo must be 1 MB or smaller.");
    await expect(
      brand.action(api.brandLogo.createUpload, {
        contentType: "image/gif",
        sizeBytes: 1000,
      }),
    ).rejects.toThrow("Upload a JPG, PNG or WebP image.");
  });

  test("getUrl serves a creator only on an order with that brand", async () => {
    const { t, addUser, brandId, brand, as } = await setup();
    const { key } = await brand.action(api.brandLogo.createUpload, image);
    await brand.action(api.brandLogo.confirm, { key });

    const creatorId = await addUser("creator");
    const strangerId = await addUser("creator");
    const orderId = await t.run(async (ctx) => {
      const briefId = await ctx.db.insert("briefs", {
        brandId,
        title: "Serum",
        product: "Serum",
        goals: "Show it.",
        tone: "Friendly",
        requirements: "Show the box.",
        referenceLinks: [],
        deadline: Date.now(),
        productType: "none",
      });
      return ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 1000,
        platformFee: 200,
        status: "in_progress",
        revisionsUsed: 0,
      });
    });

    expect(
      (await as(creatorId).action(api.brandLogo.getUrl, { orderId }))?.url,
    ).toContain(key);
    await expect(
      as(strangerId).action(api.brandLogo.getUrl, { orderId }),
    ).rejects.toThrow("This logo is not available.");
    await expect(
      as(strangerId).action(api.brandLogo.getUrl, {}),
    ).rejects.toThrow("This logo is not available.");
  });

  test("confirm rejects a key outside the brand's logo folder", async () => {
    const { brand } = await setup();

    await expect(
      brand.action(api.brandLogo.confirm, { key: "brands/other/logo/x.png" }),
    ).rejects.toThrow("This logo does not belong to you.");
  });
});
