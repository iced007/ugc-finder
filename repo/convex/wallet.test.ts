/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

type Entry = [Doc<"ledgerEntries">["type"], number];

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  await t.run((ctx) =>
    ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
    }),
  );
  const briefId = await t.run((ctx) =>
    ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now(),
      productType: "none",
    }),
  );
  /** A creator's order holding 2,000 with these other ledger entries. */
  const addOrder = (entries: Entry[]) =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 2000,
        platformFee: 400,
        status: "live_period",
        revisionsUsed: 0,
      });
      for (const [type, amount] of [["hold", 2000], ...entries] as Entry[]) {
        await ctx.db.insert("ledgerEntries", {
          orderId,
          type,
          amount,
          createdAt: Date.now(),
        });
      }
    });
  const as = (userId: Id<"users">) => t.withIdentity({ subject: userId });

  return {
    addOrder,
    creator: as(creatorId),
    brand: as(brandId),
    withdrawals: () => t.run((ctx) => ctx.db.query("withdrawals").collect()),
  };
}

describe("wallet", () => {
  test("withdraws the whole balance only from the minimum", async () => {
    const { addOrder, creator, withdrawals } = await setup();

    await addOrder([["release", 400]]);
    await addOrder([["release", 350]]);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 750,
      canWithdraw: false,
      toGo: 250,
    });
    await expect(creator.mutation(api.wallet.withdraw, {})).rejects.toThrow(
      "You can withdraw from ৳1,000",
    );
    expect(await withdrawals()).toEqual([]);

    await addOrder([["release", 300]]);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 1050,
      canWithdraw: true,
      toGo: 0,
      payout: null,
    });
    await expect(creator.mutation(api.wallet.withdraw, {})).rejects.toThrow(
      "Add a bKash, Nagad or Rocket number before withdrawing.",
    );

    await creator.mutation(api.wallet.setPayout, {
      method: "bkash",
      number: "+8801712345678",
    });
    const wallet = await creator.query(api.wallet.getMine, {});
    expect(wallet?.payout).toEqual({
      method: "bkash",
      maskedNumber: "01•••••••78",
    });
    expect(JSON.stringify(wallet)).not.toContain("01712345678");
    expect(await creator.mutation(api.wallet.withdraw, {})).toBe(1050);

    expect(await withdrawals()).toMatchObject([
      {
        amount: 1050,
        status: "paid",
        payoutMethod: "bkash",
        payoutNumber: "01712345678",
      },
    ]);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 0,
      canWithdraw: false,
      toGo: 1000,
      withdrawals: [{ amount: 1050, status: "paid" }],
    });
  });

  test("a brand gets null and cannot withdraw", async () => {
    const { brand } = await setup();

    expect(await brand.query(api.wallet.getMine, {})).toBeNull();
    await expect(brand.mutation(api.wallet.withdraw, {})).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(
      brand.mutation(api.wallet.setPayout, {
        method: "nagad",
        number: "01712345678",
      }),
    ).rejects.toThrow("You do not have permission to do that.");
  });

  test("setPayout rejects a number that is not a Bangladesh mobile", async () => {
    const { creator } = await setup();

    await expect(
      creator.mutation(api.wallet.setPayout, {
        method: "rocket",
        number: "12345",
      }),
    ).rejects.toThrow("Enter a Bangladesh mobile number");
  });

  test("fees and refunds never count toward the balance", async () => {
    const { addOrder, creator } = await setup();

    await addOrder([
      ["release", 600],
      ["fee", 150],
      ["refund", 1250],
    ]);
    await addOrder([["fee", 400]]);

    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 600,
      toGo: 400,
    });
  });
});
