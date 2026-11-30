/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { PROOF_MAX_BYTES } from "./lib/config";
import { ledgerTotals } from "./lib/ledger";
import { confirmPost } from "./posts";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const briefId = await t.run(async (ctx) => {
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 999,
      socialAccounts: ["facebook", "youtube"].map((platform) => ({
        platform,
        pageUrl: `https://${platform}.com/rima`,
        followerCount: 10,
        avgViews: 5,
      })),
      approvedByAdmin: true,
    });
    return await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * DAY,
      productType: "none",
    });
  });
  // A paid order, with the escrow hold that releases are taken from.
  const addOrder = (status: Doc<"orders">["status"] = "draft_approved") =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 999,
        platformFee: 200,
        status,
        revisionsUsed: 0,
      });
      await ctx.db.insert("ledgerEntries", {
        orderId,
        type: "hold",
        amount: 999,
        createdAt: Date.now(),
      });
      return orderId;
    });
  const orderId = await addOrder();

  return {
    t,
    addUser,
    addOrder,
    orderId,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
    post: {
      orderId,
      platform: "facebook",
      postUrl: "https://www.facebook.com/rima/posts/1",
      proofKeys: [
        `orders/${orderId}/proof/a.jpg`,
        `orders/${orderId}/proof/b.png`,
      ],
    },
    posts: () => t.run((ctx) => ctx.db.query("posts").collect()),
    order: () => t.run((ctx) => ctx.db.get("orders", orderId)),
  };
}

describe("insertPost", () => {
  test("stores the creator's post and moves the order to posted", async () => {
    const { creator, post, posts, order } = await setup();

    await creator.mutation(internal.posts.insertPost, {
      ...post,
      postUrl: ` ${post.postUrl} `,
    });

    expect(await posts()).toMatchObject([
      { ...post, status: "live", postedAt: expect.any(Number) },
    ]);
    expect((await posts())[0].liveUntil).toBeUndefined();
    expect((await order())?.status).toBe("posted");
  });

  test.each([
    ["facebook", "https://fb.watch/abc"],
    ["facebook", "https://m.facebook.com/story/1"],
    ["youtube", "https://youtu.be/abc"],
  ])("accepts a %s link at %s", async (platform, postUrl) => {
    const { creator, post, order } = await setup();

    await creator.mutation(internal.posts.insertPost, {
      ...post,
      platform,
      postUrl,
    });

    expect((await order())?.status).toBe("posted");
  });

  test("rejects other callers, platforms, links, keys and statuses", async () => {
    const { t, addUser, addOrder, brand, creator, post, posts } = await setup();
    const other = t.withIdentity({ subject: await addUser("creator") });
    const unapproved = await addOrder("draft_submitted");
    const insert = internal.posts.insertPost;
    const [key] = post.proofKeys;
    const badLink = "The post link must be on facebook.com or fb.watch.";

    await expect(brand.mutation(insert, post)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(insert, post)).rejects.toThrow(
      "Order not found.",
    );
    const rejected = [
      [{ platform: "instagram" }, "Choose a platform from your profile."],
      [{ postUrl: "https://instagram.com/p/1" }, badLink],
      [{ postUrl: "https://notfacebook.com/p/1" }, badLink],
      [{ postUrl: "https://facebook.com.example.com/p/1" }, badLink],
      [{ postUrl: "http://facebook.com/p/1" }, "must start with https://"],
      [{ postUrl: "my post" }, "must be a valid https:// link"],
      [{ proofKeys: [] }, "Add 1 to 3 screenshots."],
      [{ proofKeys: [1, 2, 3, 4].map((n) => `${key}${n}`) }, "Add 1 to 3"],
      [{ proofKeys: [key, key] }, "Add each screenshot only once."],
      [{ proofKeys: [`orders/${unapproved}/proof/a.jpg`] }, "does not belong"],
      [{ orderId: unapproved }, "This order is not waiting for a post."],
    ] as const;
    for (const [change, message] of rejected) {
      const args = { ...post, ...change };
      await expect(
        creator.mutation(insert, {
          ...args,
          proofKeys: [...args.proofKeys],
        }),
      ).rejects.toThrow(message);
    }

    expect(await posts()).toEqual([]);
  });

  test("takes only one post per order", async () => {
    const { creator, post, posts } = await setup();
    await creator.mutation(internal.posts.insertPost, post);

    await expect(
      creator.mutation(internal.posts.insertPost, post),
    ).rejects.toThrow("You already submitted this post.");

    expect(await posts()).toHaveLength(1);
  });

  test("allowProofUpload checks the caller, status and image", async () => {
    const { addOrder, brand, creator, orderId } = await setup();
    const allow = internal.posts.allowProofUpload;
    const image = {
      orderId,
      kind: "proof" as const,
      contentType: "image/webp",
      sizeBytes: PROOF_MAX_BYTES,
    };

    await creator.mutation(allow, image);

    await expect(brand.mutation(allow, image)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    const rejected = [
      [{ contentType: "image/gif" }, "Upload a JPG, PNG or WebP image."],
      [{ sizeBytes: 0 }, "The file is empty or its size is invalid."],
      [{ sizeBytes: PROOF_MAX_BYTES + 1 }, "5 MB or smaller"],
      [{ orderId: await addOrder("posted") }, "not waiting for a post"],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(
        creator.mutation(allow, { ...image, ...change }),
      ).rejects.toThrow(message);
    }
  });
});

describe("confirm", () => {
  test("the brand's confirmation releases the upfront share", async () => {
    const { t, brand, creator, orderId, post, posts, order } = await setup();
    await creator.mutation(internal.posts.insertPost, post);

    await expect(
      creator.mutation(api.posts.confirm, { orderId }),
    ).rejects.toThrow("You do not have permission to do that.");
    await brand.mutation(api.posts.confirm, { orderId });

    const [saved] = await posts();
    expect(saved.liveUntil).toBe(saved.postedAt + 14 * DAY);
    expect(saved.brandConfirmedAt).toEqual(expect.any(Number));
    expect((await order())?.status).toBe("live_period");
    const entries = await t.run((ctx) =>
      ctx.db.query("ledgerEntries").collect(),
    );
    expect(entries.map(({ type, amount }) => [type, amount])).toEqual([
      ["hold", 999],
      ["release", 399],
      ["fee", 100],
    ]);
    await expect(
      brand.mutation(api.posts.confirm, { orderId }),
    ).rejects.toThrow("This post is not waiting for your confirmation.");
  });

  test("another brand cannot confirm", async () => {
    const { t, addUser, creator, orderId, post, order } = await setup();
    const other = t.withIdentity({ subject: await addUser("brand") });
    await creator.mutation(internal.posts.insertPost, post);

    await expect(
      other.mutation(api.posts.confirm, { orderId }),
    ).rejects.toThrow("Order not found.");
    expect((await order())?.status).toBe("posted");
  });

  test("an automatic confirmation records no brand confirmation", async () => {
    const { t, creator, post, posts, order } = await setup();
    await creator.mutation(internal.posts.insertPost, post);

    const posted = (await order())!;
    await t.run((ctx) => confirmPost(ctx, posted, "system"));

    const [saved] = await posts();
    expect(saved.liveUntil).toBe(saved.postedAt + 14 * DAY);
    expect(saved.brandConfirmedAt).toBeUndefined();
  });
});

describe("getForOrder", () => {
  test("shows the order's parties the post without its keys", async () => {
    const { t, addUser, brand, creator, orderId, post } = await setup();
    const query = api.posts.getForOrder;
    const creatorPlatforms = ["facebook", "youtube"];
    expect(await creator.query(query, { orderId })).toStrictEqual({
      creatorPlatforms,
      post: null,
    });

    await creator.mutation(internal.posts.insertPost, post);

    const shown = {
      platform: "facebook",
      postUrl: post.postUrl,
      postedAt: expect.any(Number),
      liveUntil: undefined,
      status: "live",
      brandConfirmedAt: undefined,
      proofCount: 2,
      insightsAt: undefined,
      insightsCount: 0,
      removedAt: undefined,
      removalCount: 0,
    };
    expect(await creator.query(query, { orderId })).toEqual({
      creatorPlatforms,
      autoApproveAt: expect.any(Number),
      post: shown,
    });
    const forBrand = await brand.query(query, { orderId });
    expect(forBrand).toEqual({
      autoApproveAt: expect.any(Number),
      post: shown,
    });
    expect(JSON.stringify(forBrand)).not.toContain("proof/");

    const otherBrand = t.withIdentity({ subject: await addUser("brand") });
    const otherCreator = t.withIdentity({ subject: await addUser("creator") });
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(query, { orderId })).toBeNull();
    }
    expect(await brand.query(query, { orderId: "bad-id" })).toBeNull();
  });
});

describe("live period", () => {
  // A confirmed post, with the clock still inside its live period.
  async function setupLive() {
    const base = await setup();
    const { t, brand, creator, orderId, post, posts } = base;
    await creator.mutation(internal.posts.insertPost, post);
    await brand.mutation(api.posts.confirm, { orderId });
    const liveUntil = (await posts())[0].liveUntil!;

    return {
      ...base,
      endLivePeriod: () => vi.setSystemTime(liveUntil),
      insights: { orderId, keys: [`orders/${orderId}/insights/a.png`] },
      removal: { orderId, keys: [`orders/${orderId}/removal/a.png`] },
      money: () => t.run((ctx) => ledgerTotals(ctx, orderId)),
      lastEntries: () =>
        t.run(async (ctx) =>
          (await ctx.db.query("ledgerEntries").collect())
            .slice(3)
            .map(({ type, amount }) => [type, amount]),
        ),
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("insights are taken only after the live period", async () => {
    const { creator, insights, endLivePeriod, posts, order } =
      await setupLive();
    const save = internal.posts.saveInsights;

    await expect(creator.mutation(save, insights)).rejects.toThrow(
      "Send your insights after the live period ends.",
    );
    endLivePeriod();
    await expect(
      creator.mutation(save, { ...insights, keys: [] }),
    ).rejects.toThrow("Add 1 to 3 screenshots.");
    await creator.mutation(save, insights);

    expect(await posts()).toMatchObject([
      {
        insightsKeys: insights.keys,
        insightsAt: expect.any(Number),
        status: "live",
      },
    ]);
    expect((await order())?.status).toBe("live_period");
    await expect(creator.mutation(save, insights)).rejects.toThrow(
      "You already sent your insights.",
    );
  });

  test("completion needs insights and releases the rest", async () => {
    const live = await setupLive();
    const { brand, creator, orderId, insights, posts, order } = live;
    const complete = () => brand.mutation(api.posts.complete, { orderId });
    live.endLivePeriod();

    await expect(complete()).rejects.toThrow(
      "The creator hasn't sent the insights yet.",
    );
    await creator.mutation(internal.posts.saveInsights, insights);
    await expect(
      creator.mutation(api.posts.complete, { orderId }),
    ).rejects.toThrow("You do not have permission to do that.");
    await complete();

    expect(await live.lastEntries()).toEqual([
      ["release", 400],
      ["fee", 100],
    ]);
    expect((await live.money()).remaining).toBe(0);
    expect((await order())?.status).toBe("completed");
    expect((await posts())[0].status).toBe("completed");
  });

  test("an early removal report refunds what is still held", async () => {
    const live = await setupLive();
    const { brand, orderId, removal, posts, order } = live;

    await brand.mutation(internal.posts.saveRemoval, removal);

    expect(await live.lastEntries()).toEqual([["refund", 500]]);
    expect((await order())?.status).toBe("removed_early");
    expect(await posts()).toMatchObject([
      {
        status: "removed_early",
        removalKeys: removal.keys,
        removedAt: expect.any(Number),
      },
    ]);
    expect(await brand.query(api.posts.getForOrder, { orderId })).toMatchObject(
      { post: { removalCount: 1, insightsCount: 0 } },
    );
  });

  test("removal and insights each have their own caller and time", async () => {
    const live = await setupLive();
    const { t, addUser, brand, creator, orderId, insights, removal } = live;
    const { saveInsights, saveRemoval, allowProofUpload } = internal.posts;
    const other = t.withIdentity({ subject: await addUser("brand") });
    const image = { orderId, contentType: "image/png", sizeBytes: 10 };
    const denied = "You do not have permission to do that.";

    await expect(creator.mutation(saveRemoval, removal)).rejects.toThrow(
      denied,
    );
    await expect(other.mutation(saveRemoval, removal)).rejects.toThrow(
      "Order not found.",
    );
    await expect(
      brand.mutation(saveRemoval, { ...removal, keys: insights.keys }),
    ).rejects.toThrow("does not belong");
    await brand.mutation(allowProofUpload, { ...image, kind: "removal" });
    await expect(
      creator.mutation(allowProofUpload, { ...image, kind: "insights" }),
    ).rejects.toThrow("after the live period ends");

    live.endLivePeriod();

    await expect(brand.mutation(saveInsights, insights)).rejects.toThrow(
      denied,
    );
    await expect(brand.mutation(saveRemoval, removal)).rejects.toThrow(
      "The live period has ended",
    );
    await creator.mutation(allowProofUpload, { ...image, kind: "insights" });
    expect((await live.order())?.status).toBe("live_period");
  });

  // Only refusals: signing a URL needs R2 credentials.
  test("getProofUrl refuses outsiders and missing screenshots", async () => {
    const { t, addUser, brand, orderId } = await setupLive();
    const other = t.withIdentity({ subject: await addUser("brand") });
    const refused = "This screenshot is not available.";
    const get = api.posts.getProofUrl;
    const first = { orderId, kind: "proof" as const, index: 0 };

    for (const caller of [t, other]) {
      await expect(caller.action(get, first)).rejects.toThrow(refused);
    }
    for (const missing of [
      { ...first, index: 2 },
      { ...first, kind: "insights" as const },
    ]) {
      await expect(brand.action(get, missing)).rejects.toThrow(refused);
    }
  });
});
