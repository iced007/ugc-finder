/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import { transition } from "./orderMachine";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const { briefId, profileId } = await t.run(async (ctx) => ({
    briefId: await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * 24 * 60 * 60 * 1000,
      productType: "none",
    }),
    profileId: await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
    }),
  }));

  return {
    t,
    addUser,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
    args: { briefId, profileId, orderType: "post_on_page" as const },
  };
}

describe("orders", () => {
  test("a brand orders from an approved creator and lists it", async () => {
    const { brand, args } = await setup();

    const orderId = await brand.mutation(api.orders.create, args);

    expect(
      await brand.query(api.orders.listForBrief, { briefId: args.briefId }),
    ).toEqual([
      {
        _id: orderId,
        orderType: "post_on_page",
        price: 1000,
        platformFee: 200,
        status: "awaiting_payment",
        displayName: "Rima",
      },
    ]);
  });

  test("create rejects callers, creators and repeats it should", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = t.withIdentity({ subject: await addUser("brand") });

    await expect(creator.mutation(api.orders.create, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(api.orders.create, args)).rejects.toThrow(
      "Brief not found.",
    );

    await brand.mutation(api.orders.create, args);
    await expect(brand.mutation(api.orders.create, args)).rejects.toThrow(
      "You already sent this brief to this creator.",
    );

    await t.run((ctx) =>
      ctx.db.patch("creatorProfiles", args.profileId, {
        approvedByAdmin: false,
      }),
    );
    await expect(brand.mutation(api.orders.create, args)).rejects.toThrow(
      "This creator is not available.",
    );
  });

  test("listForBrief returns null to anyone who may not read", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = t.withIdentity({ subject: await addUser("brand") });
    const query = { briefId: args.briefId };

    for (const caller of [t, creator, other]) {
      expect(await caller.query(api.orders.listForBrief, query)).toBeNull();
    }
    expect(
      await brand.query(api.orders.listForBrief, { briefId: "bad-id" }),
    ).toBeNull();
  });

  test("a creator lists only their orders, with the brief and brand", async () => {
    const { t, addUser, brand, creator, args } = await setup();
    const other = t.withIdentity({ subject: await addUser("creator") });
    const orderId = await brand.mutation(api.orders.create, args);

    await t.run(async (ctx) => {
      const order = (await ctx.db.get("orders", orderId))!;
      await ctx.db.insert("brandProfiles", {
        userId: order.brandId,
        businessName: "Glow BD",
        facebookPageUrl: "https://facebook.com/glowbd",
        category: "beauty",
      });
      await ctx.db.insert("orders", {
        briefId: order.briefId,
        brandId: order.brandId,
        creatorId: order.creatorId,
        orderType: order.orderType,
        price: order.price,
        platformFee: order.platformFee,
        status: "draft",
        revisionsUsed: 0,
      });
    });
    const brief = await t.run((ctx) => ctx.db.get("briefs", args.briefId));

    expect(await creator.query(api.orders.listForCreator, {})).toStrictEqual([
      {
        _id: orderId,
        orderType: "post_on_page",
        price: 1000,
        status: "awaiting_payment",
        title: "Face wash review",
        product: "Face wash",
        goals: "Show daily use.",
        tone: "Friendly",
        requirements: "Show the bottle.",
        referenceLinks: [],
        deadline: brief!.deadline,
        productType: "none",
        businessName: "Glow BD",
      },
    ]);
    expect(await other.query(api.orders.listForCreator, {})).toEqual([]);
    for (const caller of [t, brand]) {
      expect(await caller.query(api.orders.listForCreator, {})).toBeNull();
    }
  });

  test("the state machine rejects other moves and roles", async () => {
    const { t, brand, args } = await setup();
    const orderId = await brand.mutation(api.orders.create, args);

    await expect(
      t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "creator")),
    ).rejects.toThrow(
      "This order can't move from awaiting_payment to paid_in_escrow.",
    );

    await t.run((ctx) => ctx.db.patch("orders", orderId, { status: "draft" }));
    await expect(
      t.run((ctx) => transition(ctx, orderId, "awaiting_payment", "creator")),
    ).rejects.toThrow("This order can't move from draft to awaiting_payment.");
  });
});
