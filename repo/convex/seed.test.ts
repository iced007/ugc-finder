/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import schema from "./schema";

// Includes _generated (convex-test uses it to find the functions root).
const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const samples = [
  { key: "samples/seed/1.mp4", sizeBytes: 1000 },
  { key: "samples/seed/2.mp4", sizeBytes: 2000 },
  { key: "samples/seed/4.mp4", sizeBytes: 4000 },
];

function setup() {
  return convexTest(schema, modules);
}

const countAll = (t: ReturnType<typeof setup>) =>
  t.run(async (ctx) => ({
    users: (await ctx.db.query("users").collect()).length,
    creatorProfiles: (await ctx.db.query("creatorProfiles").collect()).length,
    brandProfiles: (await ctx.db.query("brandProfiles").collect()).length,
    sampleVideos: (await ctx.db.query("sampleVideos").collect()).length,
  }));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("seed guard", () => {
  test("without ALLOW_SEED, insertPeople and clear throw and write nothing", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "");
    await expect(
      t.mutation(internal.seed.insertPeople, { samples }),
    ).rejects.toThrow(/ALLOW_SEED/);
    await expect(t.mutation(internal.seed.clear, {})).rejects.toThrow(
      /ALLOW_SEED/,
    );
    expect(await countAll(t)).toEqual({
      users: 0,
      creatorProfiles: 0,
      brandProfiles: 0,
      sampleVideos: 0,
    });
  });
});

describe("seed people", () => {
  test("6 creators are public, 2 are not, and samples use only the given keys", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    await t.mutation(internal.seed.insertPeople, { samples });

    const { profiles, rows, brands } = await t.run(async (ctx) => ({
      profiles: await ctx.db.query("creatorProfiles").collect(),
      rows: await ctx.db.query("sampleVideos").collect(),
      brands: await ctx.db.query("brandProfiles").collect(),
    }));
    expect(profiles.filter((p) => p.approvedByAdmin)).toHaveLength(6);
    expect(profiles.filter((p) => !p.approvedByAdmin)).toHaveLength(2);
    expect(brands).toHaveLength(4);

    const given = new Set(samples.map((s) => s.key));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(given.has(row.key)).toBe(true);
      expect(row.sizeBytes).toBe(
        samples.find((s) => s.key === row.key)?.sizeBytes,
      );
      expect(row).toMatchObject({ status: "ready", contentType: "video/mp4" });
    }
    expect(rows.filter((r) => r.reviewStatus === "pending")).toHaveLength(1);

    // Public directory shows exactly the approved demo creators.
    const page = JSON.stringify(
      await t.query(api.creators.listPublic, { page: 0 }),
    );
    expect(page).toContain("Nusrat");
    expect(page).not.toContain("Anika");
    for (const profile of profiles) {
      const visible = await t.query(api.creators.getPublic, {
        profileId: profile._id,
      });
      expect(visible !== null).toBe(profile.approvedByAdmin);
    }

    // Every social link is a made-up example.com address.
    for (const profile of profiles) {
      for (const account of profile.socialAccounts) {
        expect(account.pageUrl.startsWith("https://example.com/")).toBe(true);
      }
    }
  });

  test("a second run throws", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    await t.mutation(internal.seed.insertPeople, { samples });
    const before = await countAll(t);
    await expect(
      t.mutation(internal.seed.insertPeople, { samples }),
    ).rejects.toThrow("Demo data already exists.");
    expect(await countAll(t)).toEqual(before);
  });

  test("keys outside samples/seed/ are refused", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    await expect(
      t.mutation(internal.seed.insertPeople, {
        samples: [{ key: "samples/abc/x.mp4", sizeBytes: 1 }],
      }),
    ).rejects.toThrow(/samples\/seed/);
  });

  test("clear removes demo data and leaves a normal user and profile", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    const normal = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        role: "creator",
        username: "real_creator",
      });
      await ctx.db.insert("creatorProfiles", {
        userId,
        displayName: "Real Creator",
        bio: "Not a demo.",
        categories: ["food"],
        pricePerVideo: 1000,
        socialAccounts: [],
        approvedByAdmin: true,
      });
      await ctx.db.insert("sampleVideos", {
        creatorId: userId,
        key: "samples/real/video.mp4",
        contentType: "video/mp4",
        sizeBytes: 10,
        durationSeconds: 10,
        status: "ready",
        createdAt: 0,
      });
      return userId;
    });

    await t.mutation(internal.seed.insertPeople, { samples });
    await t.mutation(internal.seed.clear, {});

    expect(await countAll(t)).toEqual({
      users: 1,
      creatorProfiles: 1,
      brandProfiles: 0,
      sampleVideos: 1,
    });
    const user = await t.run((ctx) => ctx.db.get(normal));
    expect(user?.username).toBe("real_creator");

    // Seeding works again after a clear.
    await t.mutation(internal.seed.insertPeople, { samples });
  });
});

// The owner's own accounts, with a profile each and one real order between them.
async function ownerAccounts(t: ReturnType<typeof setup>) {
  return await t.run(async (ctx) => {
    const brandId = await ctx.db.insert("users", {
      role: "brand",
      username: "owner_brand",
    });
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Owner Shop",
      facebookPageUrl: "https://example.com/owner",
      category: "food",
    });
    const creatorId = await ctx.db.insert("users", {
      role: "creator",
      username: "owner_creator",
    });
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Owner Creator",
      bio: "Real.",
      categories: ["food"],
      pricePerVideo: 999,
      socialAccounts: [],
      approvedByAdmin: true,
    });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Real brief",
      product: "Tea",
      goals: "Sell tea.",
      tone: "Calm",
      requirements: "None.",
      referenceLinks: [],
      deadline: Date.now() + 7 * 24 * 60 * 60 * 1000,
      productType: "none",
    });
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      price: 999,
      platformFee: 200,
      status: "awaiting_payment",
      revisionsUsed: 0,
    });
    return { brandId, creatorId, briefId, orderId };
  });
}

const TARGETS = [
  "awaiting_payment",
  "paid_in_escrow",
  "in_progress",
  "draft_submitted",
  "posted",
  "live_period",
  "completed",
  "paid_out",
];

describe("seed orders", () => {
  test("all 8 orders reach their targets through the machine, money adds up", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    const owner = await ownerAccounts(t);
    await t.mutation(internal.seed.insertPeople, { samples });
    await t.mutation(internal.seed.insertOrders, {
      brandUsername: "owner_brand",
      creatorUsername: "Owner_Creator",
    });

    const data = await t.run(async (ctx) => {
      const orders = (await ctx.db.query("orders").collect()).filter(
        (o) => o._id !== owner.orderId,
      );
      return Promise.all(
        orders.map(async (order) => ({
          order,
          brief: await ctx.db.get(order.briefId),
          events: await ctx.db
            .query("orderEvents")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
          ledger: await ctx.db
            .query("ledgerEntries")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
          deliveries: await ctx.db
            .query("deliveries")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
          posts: await ctx.db
            .query("posts")
            .withIndex("by_order", (q) => q.eq("orderId", order._id))
            .collect(),
        })),
      );
    });

    expect(data.map((d) => d.order.status)).toEqual(TARGETS);
    const keys = new Set(samples.map((s) => s.key));
    for (const [i, d] of data.entries()) {
      expect(d.brief?.title.startsWith("Demo: ")).toBe(true);
      expect(d.brief?.productType).toBe("none");
      expect(d.order.orderType).toBe(
        i === 7 ? "deliver_to_brand" : "post_on_page",
      );
      // First four on the owner's brand, last four on the owner's creator.
      if (i < 4) {
        expect(d.order.brandId).toBe(owner.brandId);
        expect(d.order.creatorId).not.toBe(owner.creatorId);
      } else {
        expect(d.order.creatorId).toBe(owner.creatorId);
        expect(d.order.brandId).not.toBe(owner.brandId);
      }

      // Events chain from draft to the target.
      const events = [...d.events].sort(
        (a, b) => a._creationTime - b._creationTime,
      );
      expect(events[0].from).toBe("draft");
      for (let e = 1; e < events.length; e++) {
        expect(events[e].from).toBe(events[e - 1].to);
      }
      expect(events.at(-1)?.to).toBe(d.order.status);

      const sum = (type: string) =>
        d.ledger
          .filter((l) => l.type === type)
          .reduce((s, l) => s + l.amount, 0);
      const hold = sum("hold");
      const out = sum("release") + sum("fee") + sum("refund");
      expect(out).toBeLessThanOrEqual(hold);
      if (d.order.status === "awaiting_payment") {
        expect(hold).toBe(0);
      } else {
        expect(hold).toBe(d.order.price);
      }
      if (d.order.status === "completed" || d.order.status === "paid_out") {
        expect(hold - out).toBe(0);
      }

      const sent = i >= 3;
      expect(d.deliveries).toHaveLength(sent ? 1 : 0);
      for (const delivery of d.deliveries) {
        expect(keys.has(delivery.originalKey)).toBe(true);
        expect(delivery.status).toBe("ready");
      }
      const posted = i >= 4 && i <= 6;
      expect(d.posts).toHaveLength(posted ? 1 : 0);
    }
  });

  test("an unknown username or a wrong role throws and writes nothing", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    await ownerAccounts(t);
    await t.mutation(internal.seed.insertPeople, { samples });
    const count = () =>
      t.run(async (ctx) => ({
        orders: (await ctx.db.query("orders").collect()).length,
        briefs: (await ctx.db.query("briefs").collect()).length,
      }));
    const before = await count();

    await expect(
      t.mutation(internal.seed.insertOrders, { brandUsername: "nobody" }),
    ).rejects.toThrow(/No user named/);
    await expect(
      t.mutation(internal.seed.insertOrders, {
        brandUsername: "owner_creator",
      }),
    ).rejects.toThrow(/not a brand/);
    await expect(
      t.mutation(internal.seed.insertOrders, {
        creatorUsername: "owner_brand",
      }),
    ).rejects.toThrow(/not a creator/);
    expect(await count()).toEqual(before);
  });

  test("needs demo people and refuses a second run", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    await expect(t.mutation(internal.seed.insertOrders, {})).rejects.toThrow(
      /No demo people/,
    );
    await t.mutation(internal.seed.insertPeople, { samples: [] });
    await expect(t.mutation(internal.seed.insertOrders, {})).rejects.toThrow(
      /No seed samples/,
    );
    await t.mutation(internal.seed.clear, {});
    await t.mutation(internal.seed.insertPeople, { samples });
    await t.mutation(internal.seed.insertOrders, {});
    await expect(t.mutation(internal.seed.insertOrders, {})).rejects.toThrow(
      "Demo orders already exist.",
    );
    vi.stubEnv("ALLOW_SEED", "");
    await expect(t.mutation(internal.seed.insertOrders, {})).rejects.toThrow(
      /ALLOW_SEED/,
    );
  });

  test("clear removes demo orders and their rows, and keeps the owner's own", async () => {
    const t = setup();
    vi.stubEnv("ALLOW_SEED", "true");
    const owner = await ownerAccounts(t);
    await t.mutation(internal.seed.insertPeople, { samples });
    await t.mutation(internal.seed.insertOrders, {
      brandUsername: "owner_brand",
      creatorUsername: "owner_creator",
    });
    // A note on a demo order, as the owner might send.
    await t.run(async (ctx) => {
      const order = (await ctx.db.query("orders").collect()).find(
        (o) => o._id !== owner.orderId,
      );
      await ctx.db.insert("messages", {
        orderId: order!._id,
        senderId: owner.brandId,
        body: "Hello",
        createdAt: 0,
      });
    });

    await t.mutation(internal.seed.clear, {});

    const left = await t.run(async (ctx) => ({
      orders: await ctx.db.query("orders").collect(),
      briefs: await ctx.db.query("briefs").collect(),
      events: (await ctx.db.query("orderEvents").collect()).length,
      ledger: (await ctx.db.query("ledgerEntries").collect()).length,
      deliveries: (await ctx.db.query("deliveries").collect()).length,
      posts: (await ctx.db.query("posts").collect()).length,
      messages: (await ctx.db.query("messages").collect()).length,
      users: (await ctx.db.query("users").collect()).length,
    }));
    expect(left.orders.map((o) => o._id)).toEqual([owner.orderId]);
    expect(left.briefs.map((b) => b._id)).toEqual([owner.briefId]);
    expect(left).toMatchObject({
      events: 0,
      ledger: 0,
      deliveries: 0,
      posts: 0,
      messages: 0,
      users: 2,
    });
  });
});
