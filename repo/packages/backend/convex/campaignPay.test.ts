/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import type { Doc } from "./_generated/dataModel";
import { ledgerTotals } from "./lib/ledger";
import { payCampaign, transition } from "./orderMachine";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const DAY = 24 * 60 * 60 * 1000;
const POSTED_AT = Date.UTC(2026, 11, 1);

type CampaignOrder = Pick<Doc<"orders">, "payModel" | "terms" | "price">;

// tech-stack.md section 7, "Worked examples" (fee 20%).
const FIXED_BONUS: CampaignOrder = {
  payModel: "fixed_bonus",
  terms: { payDays: 14, fixedPrice: 7000, bonus: 3000, viewTarget: 50000 },
  price: 10000,
};
const PAY_PER_VIEW: CampaignOrder = {
  payModel: "pay_per_view",
  terms: { payDays: 14, maxPrice: 5000, ratePer1k: 50, viewTarget: 100000 },
  price: 5000,
};

// A live campaign order holding its price, with its `api` post.
async function setup(campaign: CampaignOrder) {
  const t = convexTest(schema, modules);
  const { orderId, postId } = await t.run(async (ctx) => {
    const brandId = await ctx.db.insert("users", { role: "brand" });
    const creatorId = await ctx.db.insert("users", { role: "creator" });
    const briefId = await ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: POSTED_AT,
      productType: "none",
    });
    const orderId = await ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      platformFee: campaign.price / 5,
      status: "live_period",
      revisionsUsed: 0,
      ...campaign,
    });
    await ctx.db.insert("ledgerEntries", {
      orderId,
      type: "hold",
      amount: campaign.price,
      createdAt: POSTED_AT,
    });
    const postId = await ctx.db.insert("posts", {
      orderId,
      platform: "instagram",
      postUrl: "https://www.instagram.com/reel/abc/",
      postedAt: POSTED_AT,
      proofKeys: [],
      liveUntil: POSTED_AT + 14 * DAY,
      status: "live",
      source: "api",
      mediaExternalId: "abc",
      views: 0,
      lastSeenAt: POSTED_AT,
    });
    return { orderId, postId };
  });

  return {
    seen: (day: number, views: number) =>
      t.run((ctx) =>
        ctx.db.patch("posts", postId, {
          lastSeenAt: POSTED_AT + day * DAY,
          views,
        }),
      ),
    pay: () => t.run((ctx) => payCampaign(ctx, orderId)),
    move: (to: Doc<"orders">["status"]) =>
      t.run((ctx) => transition(ctx, orderId, to, "system")),
    totals: () => t.run((ctx) => ledgerTotals(ctx, orderId)),
    events: () =>
      t.run((ctx) =>
        ctx.db
          .query("orderEvents")
          .withIndex("by_order", (q) => q.eq("orderId", orderId))
          .collect(),
      ),
    entries: () =>
      t.run((ctx) =>
        ctx.db
          .query("ledgerEntries")
          .withIndex("by_order", (q) => q.eq("orderId", orderId))
          .collect(),
      ),
  };
}

describe("payCampaign", () => {
  test("fixed + bonus example: pays once per earning, then removal refunds the rest", async () => {
    const { seen, pay, move, totals, entries, events } =
      await setup(FIXED_BONUS);

    await seen(9, 50000);
    expect(await pay()).toEqual({ earned: 7500, paid: 7500 });
    expect(await totals()).toMatchObject({ released: 6000, fees: 1500 });

    const count = (await entries()).length;
    expect(await pay()).toEqual({ earned: 7500, paid: 0 });
    expect(await entries()).toHaveLength(count);
    expect(await events()).toEqual([]);

    await seen(11, 50000);
    expect(await pay()).toEqual({ earned: 8500, paid: 1000 });
    await move("removed_early");

    expect(await totals()).toMatchObject({
      released: 6800,
      fees: 1700,
      refunded: 1500,
      remaining: 0,
    });
  });

  test("pay per view example: completed refunds what is still held", async () => {
    const { seen, pay, move, totals } = await setup(PAY_PER_VIEW);

    await seen(14, 60000);
    expect(await pay()).toEqual({ earned: 3000, paid: 3000 });
    await move("completed");

    expect(await totals()).toMatchObject({
      released: 2400,
      fees: 600,
      refunded: 2000,
      remaining: 0,
    });
  });

  test("100,000 views pay exactly the max price", async () => {
    const { seen, pay, totals } = await setup(PAY_PER_VIEW);

    await seen(3, 100000);
    expect(await pay()).toEqual({ earned: 5000, paid: 5000 });
    expect(await totals()).toMatchObject({
      released: 4000,
      fees: 1000,
      remaining: 0,
    });
  });
});
