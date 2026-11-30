/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { PROOF_MAX_BYTES } from "./lib/config";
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
    };
    expect(await creator.query(query, { orderId })).toEqual({
      creatorPlatforms,
      post: shown,
    });
    const forBrand = await brand.query(query, { orderId });
    expect(forBrand).toEqual({ post: shown });
    expect(JSON.stringify(forBrand)).not.toContain("proof/");

    const otherBrand = t.withIdentity({ subject: await addUser("brand") });
    const otherCreator = t.withIdentity({ subject: await addUser("creator") });
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(query, { orderId })).toBeNull();
    }
    expect(await brand.query(query, { orderId: "bad-id" })).toBeNull();
  });
});
