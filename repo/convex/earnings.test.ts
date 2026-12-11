/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";
import { asUser } from "./test/identity";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

type Entry = [Doc<"ledgerEntries">["type"], number];

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const briefId = await t.run(async (ctx) => {
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Glow BD",
      facebookPageUrl: "https://facebook.com/glowbd",
      category: "beauty",
    });
    return await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now() + 10 * 24 * 60 * 60 * 1000,
      productType: "none",
    });
  });
  /** An order at price 999 (fee 200) with these ledger entries. */
  const addOrder = (status: Doc<"orders">["status"], entries: Entry[]) =>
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
      for (const [type, amount] of entries) {
        await ctx.db.insert("ledgerEntries", {
          orderId,
          type,
          amount,
          createdAt: Date.now(),
        });
      }
      return orderId;
    });

  return {
    t,
    addUser,
    addOrder,
    brand: await asUser(t, brandId),
    creator: await asUser(t, creatorId),
  };
}

const hold: Entry = ["hold", 999];
const upfront: Entry[] = [
  ["release", 399],
  ["fee", 100],
];

describe("earnings", () => {
  test("totals what was paid and what is still held", async () => {
    const { addOrder, creator } = await setup();
    const completed = await addOrder("completed", [
      hold,
      ...upfront,
      ["release", 400],
      ["fee", 100],
    ]);
    const live = await addOrder("live_period", [hold, ...upfront]);
    const working = await addOrder("in_progress", [hold]);
    await addOrder("declined", [hold, ["refund", 999]]);
    await addOrder("awaiting_payment", []);

    const row = (
      _id: typeof live,
      status: string,
      paid: number,
      pending: number,
    ) => ({
      _id,
      title: "Face wash review",
      businessName: "Glow BD",
      status,
      orderType: "post_on_page",
      payout: 799,
      paid,
      pending,
      isCampaign: false,
      next: null,
    });
    expect(await creator.query(api.earnings.getMine, {})).toStrictEqual({
      paid: 1198,
      pending: 1199,
      orders: [
        row(working, "in_progress", 0, 799),
        row(live, "live_period", 399, 400),
        row(completed, "completed", 799, 0),
      ],
    });
  });

  test("a waiting report pauses the next payment", async () => {
    const { t, addOrder, creator } = await setup();
    const autoApproveAt = Date.now() + 2 * 24 * 60 * 60 * 1000;
    const orderId = await addOrder("posted", [hold]);
    const postId = await t.run(async (ctx) => {
      await ctx.db.patch("orders", orderId, { autoApproveAt });
      return await ctx.db.insert("posts", {
        orderId,
        platform: "facebook",
        postUrl: "https://facebook.com/glowbd/posts/1",
        postedAt: Date.now(),
        proofKeys: [],
        status: "live",
      });
    });
    const next = async () =>
      (await creator.query(api.earnings.getMine, {}))?.orders[0]?.next;

    expect(await next()).toStrictEqual({
      amount: 399,
      at: autoApproveAt,
      part: "upfront",
    });
    await t.run((ctx) =>
      ctx.db.patch("posts", postId, { removalStatus: "pending" }),
    );
    expect(await next()).toBeNull();
  });

  test("an early removal keeps what was paid, with nothing pending", async () => {
    const { addOrder, creator } = await setup();
    await addOrder("removed_early", [hold, ...upfront, ["refund", 500]]);

    expect(await creator.query(api.earnings.getMine, {})).toMatchObject({
      paid: 399,
      pending: 0,
    });
  });

  test("shows a creator only their own orders", async () => {
    const { t, addUser, addOrder } = await setup();
    await addOrder("in_progress", [hold]);
    const other = await asUser(t, await addUser("creator"));

    expect(await other.query(api.earnings.getMine, {})).toEqual({
      paid: 0,
      pending: 0,
      orders: [],
    });
  });

  test("returns null to brands and signed-out callers", async () => {
    const { t, brand } = await setup();

    for (const caller of [t, brand]) {
      expect(await caller.query(api.earnings.getMine, {})).toBeNull();
    }
  });
});
