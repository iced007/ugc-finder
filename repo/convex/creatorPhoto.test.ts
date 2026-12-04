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

const image = { contentType: "image/jpeg", sizeBytes: 1000 };

async function setup(approved = false) {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator" | "admin") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const creatorId = await addUser("creator");
  const profileId = await t.run((ctx) =>
    ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima Akter",
      bio: "I make videos.",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: approved,
    }),
  );
  const as = (userId: Id<"users">) => t.withIdentity({ subject: userId });

  return { t, addUser, as, profileId, creator: as(creatorId) };
}

beforeEach(() => {
  r2.sizeBytes = 1000;
  r2.deleteObject.mockClear();
});

describe("creatorPhoto", () => {
  test("a creator uploads, replaces and removes a photo", async () => {
    const { creator, profileId } = await setup();
    const urls = () =>
      creator.action(api.creatorPhoto.getUrls, { profileIds: [profileId] });

    const first = await creator.action(api.creatorPhoto.createUpload, image);
    expect(first.key).toMatch(/^creators\/.+\/photo\/.+\.jpg$/);
    await creator.action(api.creatorPhoto.confirm, { key: first.key });
    expect((await urls())[0]?.url).toContain(first.key);

    const second = await creator.action(api.creatorPhoto.createUpload, image);
    await creator.action(api.creatorPhoto.confirm, { key: second.key });
    expect(r2.deleteObject).toHaveBeenCalledWith(first.key);

    await creator.action(api.creatorPhoto.remove, {});
    expect(r2.deleteObject).toHaveBeenCalledWith(second.key);
    expect(await urls()).toEqual([]);
  });

  test("confirm rejects and deletes a 2 MB file", async () => {
    const { creator } = await setup();
    const { key } = await creator.action(api.creatorPhoto.createUpload, image);

    r2.sizeBytes = 2 * 1024 * 1024;
    await expect(
      creator.action(api.creatorPhoto.confirm, { key }),
    ).rejects.toThrow("Your photo must be 1 MB or smaller.");
    expect(r2.deleteObject).toHaveBeenCalledWith(key);
  });

  test("a brand cannot upload a photo", async () => {
    const { addUser, as } = await setup();
    const brand = as(await addUser("brand"));

    await expect(
      brand.action(api.creatorPhoto.createUpload, image),
    ).rejects.toThrow("You do not have permission to do that.");
  });

  test("getUrls hides an unapproved creator's photo from others", async () => {
    const { t, addUser, as, creator, profileId } = await setup(false);
    const { key } = await creator.action(api.creatorPhoto.createUpload, image);
    await creator.action(api.creatorPhoto.confirm, { key });
    const args = { profileIds: [profileId, "bad-id"] };

    expect(await t.action(api.creatorPhoto.getUrls, args)).toEqual([]);
    expect(
      await as(await addUser("brand")).action(api.creatorPhoto.getUrls, args),
    ).toEqual([]);
    expect(await creator.action(api.creatorPhoto.getUrls, args)).toEqual([
      { profileId, url: expect.stringContaining(key) },
    ]);
    expect(
      await as(await addUser("admin")).action(api.creatorPhoto.getUrls, args),
    ).toHaveLength(1);

    await t.run((ctx) => ctx.db.patch(profileId, { approvedByAdmin: true }));
    const result = await t.action(api.creatorPhoto.getUrls, args);
    expect(result).toHaveLength(1);
    expect(JSON.stringify(result)).not.toMatch(/"key"|userId/);
  });
});
