import { getAuthUserId } from "./lib/auth";

import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { missingName } from "./lib/accounts";
import { ledgerTotals } from "./lib/ledger";
import { orderTurn } from "./lib/orderTurn";
import { isOpenStatus } from "./orderMachine";

type Role = "brand" | "creator";

const isFinished = (order: Doc<"orders">) =>
  order.status === "completed" || order.status === "paid_out";

async function callerWithRole(ctx: QueryCtx, role: Role) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    return null;
  }

  const user = await ctx.db.get("users", userId);

  return user?.role === role ? userId : null;
}

async function otherName(ctx: QueryCtx, viewer: Role, order: Doc<"orders">) {
  if (viewer === "brand") {
    const profile = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", order.creatorId))
      .unique();
    return profile?.displayName ?? (await missingName(ctx, order.creatorId));
  }

  const profile = await ctx.db
    .query("brandProfiles")
    .withIndex("by_user", (q) => q.eq("userId", order.brandId))
    .unique();
  return profile?.businessName ?? (await missingName(ctx, order.brandId));
}

/** One home list row. No user IDs or storage keys. */
async function homeItem(ctx: QueryCtx, viewer: Role, order: Doc<"orders">) {
  const step = orderTurn(order);
  const brief = await ctx.db.get("briefs", order.briefId);
  let deadline: number | null = null;
  let reportWaiting = false;

  if (step.deadline === "liveUntil") {
    const post = await ctx.db
      .query("posts")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .first();
    deadline = post?.liveUntil ?? null;
    reportWaiting = post?.removalStatus === "pending";
  } else if (step.deadline !== null) {
    deadline = order[step.deadline] ?? null;
  }

  return {
    orderId: order._id,
    title: brief?.title ?? "",
    otherName: await otherName(ctx, viewer, order),
    // The creator's public app handle, for the brand's rows.
    handle:
      viewer === "brand"
        ? ((await ctx.db.get("users", order.creatorId))?.username ?? null)
        : null,
    // A waiting report stops the next payment.
    reportWaiting,
    price: order.price,
    status: order.status,
    deadline,
    label: step.turn === viewer ? step.label : null,
    stage: step.stage,
    isCampaign: order.payModel !== undefined,
  };
}

/** Splits orders (newest first) into needs-you (soonest deadline first, none last) and waiting. */
async function splitOrders(
  ctx: QueryCtx,
  viewer: Role,
  orders: Doc<"orders">[],
) {
  const items = await Promise.all(
    orders
      .filter((order) => isOpenStatus(order.status))
      .map((order) => homeItem(ctx, viewer, order)),
  );
  const needsYou = items
    .filter((item) => item.label !== null)
    .sort(
      (a, b) =>
        (a.deadline ?? Number.POSITIVE_INFINITY) -
        (b.deadline ?? Number.POSITIVE_INFINITY),
    );
  const waiting = items.filter((item) => item.label === null);

  return {
    needsYou,
    waiting,
    finished: orders.filter(isFinished).length,
  };
}

/** What JORA still holds across these orders, and what creators were paid. */
async function brandMoney(ctx: QueryCtx, orders: Doc<"orders">[]) {
  const totals = await Promise.all(
    orders.map((order) => ledgerTotals(ctx, order._id)),
  );

  return {
    held: totals.reduce((sum, row) => sum + row.remaining, 0),
    paidOut: totals.reduce((sum, row) => sum + row.released, 0),
  };
}

/**
 * The signed-in brand's home: open orders that need the brand (soonest
 * deadline first) and the rest (newest first), the finished count, setup
 * flags, held and paid-out totals and the newest finished order not yet rated.
 * Null for anyone else.
 */
export const brandHome = query({
  args: {},
  handler: async (ctx) => {
    const userId = await callerWithRole(ctx, "brand");

    if (userId === null) {
      return null;
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_brand", (q) => q.eq("brandId", userId))
      .order("desc")
      .collect();
    const profile = await ctx.db
      .query("brandProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const brief = await ctx.db
      .query("briefs")
      .withIndex("by_brand", (q) => q.eq("brandId", userId))
      .first();

    let toRate: Awaited<ReturnType<typeof homeItem>> | null = null;
    for (const order of orders.filter(isFinished)) {
      const rating = await ctx.db
        .query("ratings")
        .withIndex("by_order", (q) => q.eq("orderId", order._id))
        .first();
      if (rating === null) {
        toRate = await homeItem(ctx, "brand", order);
        break;
      }
    }

    return {
      ...(await splitOrders(ctx, "brand", orders)),
      setup: { profileSaved: profile !== null, hasBrief: brief !== null },
      money: await brandMoney(ctx, orders),
      toRate:
        toRate === null
          ? null
          : {
              orderId: toRate.orderId,
              title: toRate.title,
              otherName: toRate.otherName,
              price: toRate.price,
            },
    };
  },
});

/**
 * The signed-in creator's home: open orders that need the creator (soonest
 * deadline first; campaign offers read "See offer") and the rest (newest
 * first), the finished count and setup flags. Null for anyone else.
 */
export const creatorHome = query({
  args: {},
  handler: async (ctx) => {
    const userId = await callerWithRole(ctx, "creator");

    if (userId === null) {
      return null;
    }

    const orders = (
      await ctx.db
        .query("orders")
        .withIndex("by_creator", (q) => q.eq("creatorId", userId))
        .order("desc")
        .collect()
    ).filter((order) => order.status !== "draft");
    const profile = await ctx.db
      .query("creatorProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const samples = await ctx.db
      .query("sampleVideos")
      .withIndex("by_creator", (q) => q.eq("creatorId", userId))
      .collect();

    return {
      ...(await splitOrders(ctx, "creator", orders)),
      setup: {
        profileSaved: profile !== null,
        hasSample: samples.some((sample) => sample.status === "ready"),
        approved: profile?.approvedByAdmin === true,
      },
    };
  },
});
