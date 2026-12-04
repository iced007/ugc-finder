/// <reference types="vite/client" />
import { defineSchema, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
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

async function setup() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) => ctx.db.insert("users", {}));
  const asUser = t.withIdentity({ subject: userId });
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

describe("email sync", () => {
  /** Sets up a stand-in email component that reports `verified`. */
  async function setupWithEmail(verified: string | null) {
    const context = await setup();
    context.t.registerComponent("authEmail", defineSchema({}), {
      "./_generated/api.js": async () => ({}),
      "./verifiedEmails.js": async () => ({
        getPrimaryEmail: queryGeneric({
          args: { userId: v.string() },
          returns: v.union(v.string(), v.null()),
          handler: async () => verified,
        }),
      }),
    });

    return context;
  }

  test("syncEmail keeps the email when none is verified", async () => {
    const { t, userId, getUser } = await setupWithEmail(null);
    await t.run((ctx) =>
      ctx.db.patch("users", userId, { email: "set@example.com" }),
    );

    await t.mutation(internal.users.syncEmail, { userId });

    expect((await getUser())?.email).toBe("set@example.com");
  });

  test("syncEmail replaces an old email with the verified one", async () => {
    const { t, userId, getUser } = await setupWithEmail("new@example.com");
    await t.run((ctx) =>
      ctx.db.patch("users", userId, { email: "old@example.com" }),
    );

    await t.mutation(internal.users.syncEmail, { userId });

    expect((await getUser())?.email).toBe("new@example.com");
  });

  test("myEmail is null for an account without an email", async () => {
    const { asUser } = await setupWithEmail(null);

    expect(await asUser.query(api.users.myEmail, {})).toEqual({
      email: null,
      managedByGoogle: false,
    });
  });

  test("myEmail returns the verified email", async () => {
    const { asUser } = await setupWithEmail("me@example.com");

    expect(await asUser.query(api.users.myEmail, {})).toEqual({
      email: "me@example.com",
      managedByGoogle: false,
    });
  });

  test("myEmail marks a Google account as managed by Google", async () => {
    const { t, userId, asUser } = await setupWithEmail(null);
    await t.run((ctx) =>
      ctx.db.patch("users", userId, {
        email: "g@example.com",
        signedUpWith: "google",
      }),
    );

    expect(await asUser.query(api.users.myEmail, {})).toEqual({
      email: "g@example.com",
      managedByGoogle: true,
    });
  });

  test("markGoogleSignups marks an email with no verified email", async () => {
    const { t, userId, getUser } = await setupWithEmail(null);
    await t.run((ctx) =>
      ctx.db.patch("users", userId, { email: "g@example.com" }),
    );

    expect(await t.mutation(internal.users.markGoogleSignups, {})).toBe(1);
    expect((await getUser())?.signedUpWith).toBe("google");
  });

  test("markGoogleSignups skips an account with a verified email", async () => {
    const { t, userId, getUser } = await setupWithEmail("me@example.com");
    await t.run((ctx) =>
      ctx.db.patch("users", userId, { email: "me@example.com" }),
    );

    expect(await t.mutation(internal.users.markGoogleSignups, {})).toBe(0);
    expect((await getUser())?.signedUpWith).toBeUndefined();
  });

  test("a signed-out caller gets no email and cannot sync", async () => {
    const { t } = await setup();

    expect(await t.query(api.users.myEmail, {})).toBeNull();
    await expect(t.mutation(api.users.syncMyEmail, {})).rejects.toThrow(
      "You must be signed in to do that.",
    );
  });
});

describe("Google sign-up", () => {
  async function createWithGoogle(emailVerified: boolean) {
    const { t } = await setup();
    const userId = await t.mutation(internal.users.createUserGoogle, {
      method: {
        name: "google",
        profile: {
          id: "google-1",
          email: "rahim@example.com",
          emailVerified,
          name: "Rahim Uddin",
        },
      },
    });

    return t.run((ctx) => ctx.db.get("users", userId));
  }

  test("a verified email is stored with the name", async () => {
    const user = await createWithGoogle(true);

    expect(user).toMatchObject({
      email: "rahim@example.com",
      name: "Rahim Uddin",
      signedUpWith: "google",
    });
    expect(user?.role).toBeUndefined();
    expect(user?.username).toBeUndefined();
  });

  test("an unverified email is not stored", async () => {
    const user = await createWithGoogle(false);

    expect(user?.name).toBe("Rahim Uddin");
    expect(user?.email).toBeUndefined();
    expect(user?.role).toBeUndefined();
    expect(user?.username).toBeUndefined();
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
    const { t, userId, status } = await setupRole("creator");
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

    expect(await status()).toBe("incomplete");
    const profileId = await t.run((ctx) =>
      ctx.db.insert("creatorProfiles", {
        userId,
        displayName: "Rahim",
        bio: "Food videos",
        categories: ["food"],
        pricePerVideo: 1000,
        socialAccounts: [
          { platform: "instagram", pageUrl: "https://instagram.com/test", followerCount: 1000, avgViews: 500 },
        ],
        approvedByAdmin: false,
      }),
    );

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
