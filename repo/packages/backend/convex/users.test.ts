/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";
import { asUser as signedInAs } from "./test/identity";

// Includes _generated (convex-test uses it to find the functions root).
const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) => ctx.db.insert("users", {}));
  const asUser = await signedInAs(t, userId);
  const getUser = () => t.run((ctx) => ctx.db.get("users", userId));

  return { t, userId, asUser, getUser };
}

describe("usernames", () => {
  test("setUsername saves lowercase", async () => {
    const { asUser, getUser } = await setup();

    await asUser.mutation(api.users.setUsername, { username: "Rahim_01" });

    expect((await getUser())?.username).toBe("rahim_01");
  });

  test("setUsername rejects a taken name in any case", async () => {
    const { t, asUser, getUser } = await setup();
    await t.run((ctx) => ctx.db.insert("users", { username: "rahim" }));

    await expect(
      asUser.mutation(api.users.setUsername, { username: "RaHiM" }),
    ).rejects.toThrow("That username is taken.");
    expect((await getUser())?.username).toBeUndefined();
  });

  test.each(["ab", "a".repeat(31), "has space", "dash-ed"])(
    "setUsername rejects %j",
    async (username) => {
      const { asUser } = await setup();

      await expect(
        asUser.mutation(api.users.setUsername, { username }),
      ).rejects.toThrow("Use 3 to 30 letters, digits or _.");
    },
  );

  test("setUsername rejects a second call", async () => {
    const { asUser, getUser } = await setup();
    await asUser.mutation(api.users.setUsername, { username: "first" });

    await expect(
      asUser.mutation(api.users.setUsername, { username: "second" }),
    ).rejects.toThrow("Your username has already been set.");
    expect((await getUser())?.username).toBe("first");
  });

  test("setUsername rejects a signed-out caller", async () => {
    const { t } = await setup();

    await expect(
      t.mutation(api.users.setUsername, { username: "rahim" }),
    ).rejects.toThrow("You must be signed in to do that.");
  });

  test("isUsernameAvailable is false for a taken name", async () => {
    const { t } = await setup();
    await t.run((ctx) => ctx.db.insert("users", { username: "rahim" }));
    const check = (username: string) =>
      t.query(api.users.isUsernameAvailable, { username });

    expect(await check("rahim")).toBe(false);
    expect(await check("RAHIM")).toBe(false);
    expect(await check("ab")).toBe(false);
    expect(await check("karim")).toBe(true);
  });
});

describe("myEmail", () => {
  test("is null for an account without an email", async () => {
    const { asUser } = await setup();

    expect(await asUser.query(api.users.myEmail, {})).toEqual({ email: null });
  });

  test("returns the account's email", async () => {
    const { t, userId, asUser } = await setup();
    await t.run((ctx) =>
      ctx.db.patch("users", userId, { email: "me@example.com" }),
    );

    expect(await asUser.query(api.users.myEmail, {})).toEqual({
      email: "me@example.com",
    });
  });

  test("a signed-out caller gets nothing", async () => {
    const { t } = await setup();

    expect(await t.query(api.users.myEmail, {})).toBeNull();
  });
});

describe("profileStatus", () => {
  async function setupRole(role: "creator" | "brand") {
    const context = await setup();
    const { t, userId, asUser } = context;
    await t.run((ctx) => ctx.db.patch("users", userId, { role }));
    const status = async () =>
      (await asUser.query(api.users.profileStatus, {}))?.status;

    return { ...context, status };
  }

  test("a signed-out caller gets null", async () => {
    const { t } = await setup();

    expect(await t.query(api.users.profileStatus, {})).toBeNull();
  });

  test("a user without a role is incomplete", async () => {
    const { asUser } = await setup();

    expect(await asUser.query(api.users.profileStatus, {})).toEqual({
      status: "incomplete",
      missing: "role",
    });
  });

  test("a brand is complete once the profile is saved", async () => {
    const { t, userId, asUser, status } = await setupRole("brand");

    expect(await status()).toBe("incomplete");
    await t.run((ctx) =>
      ctx.db.insert("brandProfiles", {
        userId,
        businessName: "Rahim Foods",
        facebookPageUrl: "https://facebook.com/rahimfoods",
        category: "food",
      }),
    );

    expect(await asUser.query(api.users.profileStatus, {})).toEqual({
      status: "complete",
      role: "brand",
    });
  });

  test("a creator needs a profile, a ready sample and approval", async () => {
    const { t, userId, asUser, status } = await setupRole("creator");
    const addSample = (creatorId: typeof userId, state: "pending" | "ready") =>
      t.run((ctx) =>
        ctx.db.insert("sampleVideos", {
          creatorId,
          key: `samples/${creatorId}/${state}`,
          contentType: "video/mp4",
          sizeBytes: 1000,
          durationSeconds: 10,
          status: state,
          createdAt: 0,
        }),
      );

    const missing = async () => {
      const result = await asUser.query(api.users.profileStatus, {});
      return result !== null && "missing" in result
        ? result.missing
        : undefined;
    };

    expect(await status()).toBe("incomplete");
    expect(await missing()).toBe("creator_profile");
    const profileId = await t.run((ctx) =>
      ctx.db.insert("creatorProfiles", {
        userId,
        displayName: "Rahim",
        bio: "Food videos",
        categories: ["food"],
        pricePerVideo: 1000,
        socialAccounts: [],
        approvedByAdmin: false,
      }),
    );
    expect(await missing()).toBe("social_account");
    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", profileId, {
        socialAccounts: [
          {
            platform: "instagram",
            pageUrl: "https://instagram.com/test",
            followerCount: 1000,
            avgViews: 500,
          },
        ],
      }),
    );
    expect(await missing()).toBe("sample");

    // Neither an unfinished upload nor another creator's sample counts.
    await addSample(userId, "pending");
    await addSample(await t.run((ctx) => ctx.db.insert("users", {})), "ready");
    expect(await status()).toBe("incomplete");

    await addSample(userId, "ready");
    expect(await status()).toBe("pending_review");

    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", profileId, { approvedByAdmin: true }),
    );
    expect(await status()).toBe("complete");
  });
});
