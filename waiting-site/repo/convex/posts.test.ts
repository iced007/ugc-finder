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

  test("a removal report waits for an admin and moves no money", async () => {
    const live = await setupLive();
    const { brand, orderId, removal, posts, order } = live;

    await brand.mutation(internal.posts.saveRemoval, removal);

    expect(await live.lastEntries()).toEqual([]);
    expect((await live.money()).remaining).toBe(500);
    expect((await order())?.status).toBe("live_period");
    expect(await posts()).toMatchObject([
      {
        status: "live",
        removalStatus: "pending",
        removalKeys: removal.keys,
        removedAt: expect.any(Number),
      },
    ]);
    expect(await brand.query(api.posts.getForOrder, { orderId })).toMatchObject(
      { post: { removalCount: 1, removalStatus: "pending" } },
    );
    await expect(
      brand.mutation(internal.posts.saveRemoval, removal),
    ).rejects.toThrow("already waiting for an admin");
    await expect(
      brand.mutation(internal.posts.allowProofUpload, {
        orderId,
        kind: "removal",
        contentType: "image/png",
        sizeBytes: 10,
      }),
    ).rejects.toThrow("already waiting for an admin");
  });

  test("a waiting report holds back completion", async () => {
    const live = await setupLive();
    const { t, brand, creator, orderId, removal, insights, order } = live;
    await brand.mutation(internal.posts.saveRemoval, removal);
    live.endLivePeriod();

    await creator.mutation(internal.posts.saveInsights, insights);

    expect((await live.posts())[0].insightsKeys).toEqual(insights.keys);
    expect((await order())?.autoApproveAt).toBeUndefined();
    await expect(
      brand.mutation(api.posts.complete, { orderId }),
    ).rejects.toThrow("A removal report is waiting for an admin.");
    // Even with a due time, the timer leaves it alone.
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { autoApproveAt: Date.now() }),
    );
    await t.mutation(internal.orderTimers.autoComplete, { orderId });
    expect((await order())?.status).toBe("live_period");
    expect(await live.lastEntries()).toEqual([]);
  });

  test("a report clears a running completion timer", async () => {
    const live = await setupLive();
    const { t, brand, orderId, removal, order } = live;
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { autoApproveAt: Date.now() + 1000 }),
    );

    await brand.mutation(internal.posts.saveRemoval, removal);

    expect((await order())?.autoApproveAt).toBeUndefined();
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
      "This post can't be reported now.",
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

describe("removal decisions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // A confirmed post at price 999 with a removal report waiting.
  async function setupReported() {
    const base = await setup();
    const { t, brand, creator, orderId, post, posts } = base;
    await creator.mutation(internal.posts.insertPost, post);
    await brand.mutation(api.posts.confirm, { orderId });
    await brand.mutation(internal.posts.saveRemoval, {
      orderId,
      keys: [`orders/${orderId}/removal/a.png`],
    });
    const adminId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "admin" }),
    );

    return {
      ...base,
      admin: t.withIdentity({ subject: adminId }),
      liveUntil: (await posts())[0].liveUntil!,
      money: () => t.run((ctx) => ledgerTotals(ctx, orderId)),
    };
  }

  test("approval refunds what is held, once", async () => {
    const { t, admin, orderId, posts, order, money } = await setupReported();
    const { approveRemoval, rejectRemoval } = api.posts;

    await admin.mutation(approveRemoval, { orderId });

    expect(await money()).toMatchObject({ refunded: 500, remaining: 0 });
    expect((await order())?.status).toBe("removed_early");
    expect(await posts()).toMatchObject([
      {
        status: "removed_early",
        removalStatus: "approved",
        removalReviewedAt: expect.any(Number),
      },
    ]);
    const events = await t.run((ctx) => ctx.db.query("orderEvents").collect());
    expect(events.at(-1)).toMatchObject({
      to: "removed_early",
      actor: "admin",
    });
    for (const again of [
      admin.mutation(approveRemoval, { orderId }),
      admin.mutation(rejectRemoval, { orderId, reason: "No" }),
    ]) {
      await expect(again).rejects.toThrow("no removal report waiting");
    }
  });

  test("only admins decide or list reports", async () => {
    const { t, admin, brand, creator, orderId } = await setupReported();
    const { approveRemoval, rejectRemoval, listRemovalReports } = api.posts;
    const denied = "You do not have permission to do that.";

    for (const caller of [brand, creator]) {
      await expect(
        caller.mutation(approveRemoval, { orderId }),
      ).rejects.toThrow(denied);
      await expect(
        caller.mutation(rejectRemoval, { orderId, reason: "No" }),
      ).rejects.toThrow(denied);
    }
    for (const caller of [t, brand, creator]) {
      expect(await caller.query(listRemovalReports, {})).toBeNull();
    }
    const reports = await admin.query(listRemovalReports, {});
    expect(reports).toMatchObject([
      {
        orderId,
        title: "Face wash review",
        displayName: "Rima",
        platform: "facebook",
        proofCount: 2,
        removalCount: 1,
        insightsCount: 0,
        held: 500,
      },
    ]);
    // Nothing beyond these: no user IDs and no storage keys.
    expect(Object.keys(reports![0]).sort().join(" ")).toBe(
      "businessName displayName held insightsCount liveUntil orderId " +
        "platform postUrl postedAt proofCount removalCount removedAt title",
    );
  });

  test("a report waiting at liveUntil holds the rest; rejection pays it at once", async () => {
    const live = await setupReported();
    const { t, admin, brand, orderId, posts, order } = live;
    const { rejectRemoval, listRemovalReports } = api.posts;
    vi.setSystemTime(live.liveUntil);
    await t.mutation(internal.orderTimers.autoComplete, { orderId });
    expect((await order())?.status).toBe("live_period");
    expect((await live.money()).remaining).toBe(500);

    await expect(
      admin.mutation(rejectRemoval, { orderId, reason: "  " }),
    ).rejects.toThrow("Write why the report is rejected.");
    await expect(
      admin.mutation(rejectRemoval, { orderId, reason: "a".repeat(1001) }),
    ).rejects.toThrow("1000 characters or fewer");
    await admin.mutation(rejectRemoval, { orderId, reason: " Still up " });

    expect(await posts()).toMatchObject([
      {
        status: "completed",
        removalStatus: "rejected",
        removalRejectReason: "Still up",
      },
    ]);
    expect((await order())?.status).toBe("completed");
    expect(await live.money()).toMatchObject({
      released: 399 + 400,
      fees: 200,
      refunded: 0,
      remaining: 0,
    });
    expect(await admin.query(listRemovalReports, {})).toEqual([]);
    await expect(
      brand.mutation(internal.posts.saveRemoval, {
        orderId,
        keys: [`orders/${orderId}/removal/b.png`],
      }),
    ).rejects.toThrow("This post can't be reported now.");
  });

  test("a report waiting at liveUntil is refunded on approval", async () => {
    const live = await setupReported();
    const { admin, orderId, order } = live;
    vi.setSystemTime(live.liveUntil + 1000);

    await admin.mutation(api.posts.approveRemoval, { orderId });

    expect((await order())?.status).toBe("removed_early");
    expect(await live.money()).toMatchObject({
      released: 399,
      refunded: 500,
      remaining: 0,
    });
  });
});

describe("reports on posted orders", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // A posted order at price 999 that the brand has not confirmed.
  async function setupPostedReport() {
    const base = await setup();
    const { t, creator, post } = base;
    await creator.mutation(internal.posts.insertPost, post);
    const adminId = await t.run((ctx) =>
      ctx.db.insert("users", { role: "admin" }),
    );

    return {
      ...base,
      admin: t.withIdentity({ subject: adminId }),
      removal: {
        orderId: base.orderId,
        keys: [`orders/${base.orderId}/removal/a.png`],
      },
      money: () => t.run((ctx) => ledgerTotals(ctx, base.orderId)),
    };
  }

  test("a report stops the first payment until an admin decides", async () => {
    const { t, brand, orderId, removal, order, money } =
      await setupPostedReport();

    await brand.mutation(internal.posts.saveRemoval, removal);
    expect((await order())?.autoApproveAt).toBeUndefined();
    await expect(
      brand.mutation(api.posts.confirm, { orderId }),
    ).rejects.toThrow("A report is waiting for an admin.");

    // Even a due timer pays nothing while the report waits.
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { autoApproveAt: Date.now() }),
    );
    await t.mutation(internal.orderTimers.autoConfirmPost, { orderId });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect((await order())?.status).toBe("posted");
    expect(await money()).toMatchObject({ released: 0, remaining: 999 });
  });

  test("approval refunds the full hold", async () => {
    const { brand, admin, orderId, removal, order, posts, money } =
      await setupPostedReport();
    await brand.mutation(internal.posts.saveRemoval, removal);

    await admin.mutation(api.posts.approveRemoval, { orderId });

    expect((await order())?.status).toBe("removed_early");
    expect((await posts())[0]).toMatchObject({
      status: "removed_early",
      removalStatus: "approved",
    });
    expect(await money()).toMatchObject({
      released: 0,
      fees: 0,
      refunded: 999,
      remaining: 0,
    });
  });

  test("rejection pays the first part at once and starts the live period", async () => {
    const { t, brand, admin, orderId, removal, order, posts, money } =
      await setupPostedReport();
    await brand.mutation(internal.posts.saveRemoval, removal);

    await admin.mutation(api.posts.rejectRemoval, {
      orderId,
      reason: "The post is up",
    });

    expect((await order())?.status).toBe("live_period");
    expect(await money()).toMatchObject({
      released: 399,
      fees: 100,
      remaining: 500,
    });
    const events = await t.run((ctx) => ctx.db.query("orderEvents").collect());
    expect(events.at(-1)).toMatchObject({
      from: "posted",
      to: "live_period",
      actor: "system",
    });

    // The rest follows at liveUntil.
    expect((await posts())[0].liveUntil).toEqual(expect.any(Number));
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await order())?.status).toBe("completed");
    expect((await money()).remaining).toBe(0);
  });

  test("creators and other brands cannot report", async () => {
    const { t, addUser, creator, removal, posts } = await setupPostedReport();
    const other = t.withIdentity({ subject: await addUser("brand") });

    await expect(
      creator.mutation(internal.posts.saveRemoval, removal),
    ).rejects.toThrow("You do not have permission to do that.");
    await expect(
      other.mutation(internal.posts.saveRemoval, removal),
    ).rejects.toThrow("Order not found.");
    expect((await posts())[0].removalStatus).toBeUndefined();
  });

  test("insights can be sent after completion", async () => {
    const { t, creator, orderId, posts, order } = await setupPostedReport();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await order())?.status).toBe("completed");

    await creator.mutation(internal.posts.saveInsights, {
      orderId,
      keys: [`orders/${orderId}/insights/a.png`],
    });

    expect((await posts())[0].insightsAt).toEqual(expect.any(Number));
    expect((await order())?.status).toBe("completed");
  });
});
