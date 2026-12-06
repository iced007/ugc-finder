/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import { ACCEPT_WINDOW_HOURS, AUTO_APPROVE_DAYS } from "./lib/config";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** How long a brand decision waits. */
const WAIT = AUTO_APPROVE_DAYS * DAY;

/** A paid order, with a brief due in 10 days. */
async function setup(productType: "none" | "keep" = "none", price = 1000) {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const { briefId, profileId } = await t.run(async (ctx) => ({
    briefId: await ctx.db.insert("briefs", {
      brandId,
      title: "Serum review",
      product: "Serum",
      goals: "Show the texture.",
      tone: "Friendly",
      requirements: "Show the box.",
      referenceLinks: [],
      deadline: Date.now() + 10 * DAY,
      productType,
    }),
    profileId: await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: price,
      socialAccounts: [],
      approvedByAdmin: true,
      contactPhone: "01812345678",
      shippingAddress: "Mirpur, Dhaka",
    }),
  }));
  const brand = t.withIdentity({ subject: brandId });
  const creator = t.withIdentity({ subject: creatorId });
  const orderId = await brand.mutation(api.orders.create, {
    briefId,
    profileId,
    orderType: "post_on_page",
  });
  await brand.mutation(api.orders.pay, { orderId });

  /** Moves the clock on and lets any timer that came due finish. */
  const pass = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await t.finishInProgressScheduledFunctions();
    // A timer that threw would also leave the order unchanged.
    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.filter((job) => job.state.kind === "failed")).toEqual([]);
  };
  const read = () =>
    t.run(async (ctx) => ({
      order: (await ctx.db.get("orders", orderId))!,
      ledger: (await ctx.db.query("ledgerEntries").collect()).map(
        ({ type, amount }) => ({ type, amount }),
      ),
      events: (await ctx.db.query("orderEvents").collect()).map(
        ({ from, to, actor }) => ({ from, to, actor }),
      ),
    }));
  /** Accepts, ships and has the brand mark the parcel delivered. */
  const deliver = async () => {
    await creator.mutation(api.orders.accept, { orderId });
    await brand.mutation(api.shipments.markShipped, {
      orderId,
      courier: "redx",
      trackingNumber: "RX1",
    });
    await brand.mutation(api.shipments.updateStage, {
      orderId,
      stage: "delivered",
    });
  };

  return { t, brand, creator, profileId, orderId, pass, read, deliver };
}

const refunded = [
  { type: "hold", amount: 1000 },
  { type: "refund", amount: 1000 },
];

describe("order timers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("an unanswered paid order expires when the accept window ends", async () => {
    const { pass, read } = await setup();

    await pass(ACCEPT_WINDOW_HOURS * HOUR - 1000);
    expect((await read()).order.status).toBe("paid_in_escrow");
    await pass(2000);

    const { order, ledger, events } = await read();
    expect(order.status).toBe("expired");
    expect(ledger).toEqual(refunded);
    expect(events.at(-1)).toEqual({
      from: "paid_in_escrow",
      to: "expired",
      actor: "system",
    });
  });

  test("the accept timer leaves an accepted order alone", async () => {
    const { creator, orderId, pass, read } = await setup();
    await creator.mutation(api.orders.accept, { orderId });
    const before = await read();

    await pass(49 * HOUR);

    expect(await read()).toEqual(before);
  });

  test("a delivered parcel is received after 24 hours", async () => {
    const { pass, read, deliver } = await setup("keep");
    await deliver();

    await pass(24 * HOUR - 1000);
    expect((await read()).order.status).toBe("shipped");
    await pass(2000);

    const { order, events } = await read();
    expect(order.status).toBe("in_progress");
    expect(events.slice(-2)).toEqual([
      { from: "shipped", to: "received", actor: "system" },
      { from: "received", to: "in_progress", actor: "system" },
    ]);
  });

  test.each(["reportNotReceived", "confirmReceived"] as const)(
    "the receipt timer does nothing after %s",
    async (answer) => {
      const { creator, orderId, pass, read, deliver } = await setup("keep");
      await deliver();
      await creator.mutation(api.shipments[answer], { orderId });
      const before = await read();

      await pass(25 * HOUR);

      expect(await read()).toEqual(before);
    },
  );

  test.each(["accept", "auto-receipt", "creator receipt"])(
    "an order started by %s expires after its delivery deadline",
    async (path) => {
      const { creator, orderId, pass, read, deliver } = await setup(
        path === "accept" ? "none" : "keep",
      );
      if (path === "accept") {
        await creator.mutation(api.orders.accept, { orderId });
      } else {
        await deliver();
        if (path === "auto-receipt") {
          await pass(25 * HOUR);
        } else {
          await creator.mutation(api.shipments.confirmReceived, { orderId });
        }
      }
      const { order } = await read();
      expect(order.status).toBe("in_progress");

      await pass(order.deliveryDeadline! - Date.now() - 1000);
      expect((await read()).order.status).toBe("in_progress");
      await pass(2000);

      const after = await read();
      expect(after.order.status).toBe("expired");
      expect(after.ledger).toEqual(refunded);
      expect(after.events.at(-1)).toEqual({
        from: "in_progress",
        to: "expired",
        actor: "system",
      });
    },
  );

  test("the delivery timer leaves a submitted draft alone", async () => {
    const { t, creator, orderId, pass, read } = await setup();
    await creator.mutation(api.orders.accept, { orderId });
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { status: "draft_submitted" }),
    );
    const before = await read();

    await pass(11 * DAY);

    expect(await read()).toEqual(before);
  });
});

// The test clock can differ from a function's clock by a millisecond or so.
const SLACK = 1000;

/** An accepted order, ready for the creator's video. */
async function setupAccepted(
  orderType: "post_on_page" | "deliver_to_brand" = "post_on_page",
  price = 1000,
) {
  const base = await setup("none", price);
  const { t, creator, orderId } = base;
  await creator.mutation(api.orders.accept, { orderId });
  await t.run((ctx) => ctx.db.patch("orders", orderId, { orderType }));

  const sendVideo = async () => {
    const { deliveryId } = await creator.mutation(
      internal.deliveries.insertPending,
      {
        orderId,
        contentType: "video/mp4",
        sizeBytes: 10,
        durationSeconds: 5,
        previewContentType: "video/webm",
        previewSizeBytes: 5,
      },
    );
    await creator.mutation(internal.deliveries.submit, { deliveryId });
  };

  return { ...base, sendVideo };
}

/** An order whose draft the brand approved and the creator then posted. */
async function setupPosted() {
  const base = await setupAccepted("post_on_page", 999);
  const { t, brand, creator, profileId, orderId, sendVideo } = base;
  await sendVideo();
  await brand.mutation(api.deliveries.approve, { orderId });
  await t.run((ctx) =>
    ctx.db.patch("creatorProfiles", profileId, {
      socialAccounts: [
        {
          platform: "facebook",
          pageUrl: "https://facebook.com/rima",
          followerCount: 10,
          avgViews: 5,
        },
      ],
    }),
  );
  await creator.mutation(internal.posts.insertPost, {
    orderId,
    platform: "facebook",
    postUrl: "https://facebook.com/rima/posts/1",
    proofKeys: [`orders/${orderId}/proof/a.jpg`],
  });
  const post = () =>
    t.run(async (ctx) => (await ctx.db.query("posts").first())!);

  return { ...base, post };
}

describe("auto-approve timers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("an unanswered draft is approved after AUTO_APPROVE_DAYS", async () => {
    const { sendVideo, pass, read } = await setupAccepted();
    await sendVideo();
    const wait = (await read()).order.autoApproveAt! - Date.now();
    expect(Math.abs(wait - WAIT)).toBeLessThan(SLACK);

    await pass(WAIT - HOUR);
    expect((await read()).order.status).toBe("draft_submitted");
    await pass(HOUR + SLACK);

    const { order, events } = await read();
    expect(order.status).toBe("draft_approved");
    expect(order.autoApproveAt).toBeUndefined();
    expect(events.at(-1)).toEqual({
      from: "draft_submitted",
      to: "draft_approved",
      actor: "system",
    });
  });

  test("the timer leaves a draft the brand approved alone", async () => {
    const { brand, orderId, sendVideo, pass, read } = await setupAccepted();
    await sendVideo();
    await pass(DAY);
    await brand.mutation(api.deliveries.approve, { orderId });
    const before = await read();
    expect(before.order.autoApproveAt).toBeUndefined();

    await pass(WAIT + SLACK);

    // Only the post clock (Timers 01, POST_DUE_HOURS) has run out meanwhile.
    expect(await read()).toEqual({
      ...before,
      order: { ...before.order, stepOverdue: true },
    });
  });

  test("a new version restarts the time after request changes", async () => {
    const { brand, orderId, sendVideo, pass, read } = await setupAccepted();
    await sendVideo();
    await pass(WAIT / 2);
    await brand.mutation(api.deliveries.requestChanges, {
      orderId,
      feedback: "Show the bottle",
    });
    expect((await read()).order.autoApproveAt).toBeUndefined();
    await pass(WAIT / 2);
    await sendVideo();

    // Past the first timer's time.
    await pass(WAIT - HOUR);
    expect((await read()).order.status).toBe("draft_submitted");
    await pass(HOUR + SLACK);
    expect((await read()).order.status).toBe("draft_approved");
  });

  test("an unanswered delivered video is approved and paid", async () => {
    const { sendVideo, pass, read } = await setupAccepted(
      "deliver_to_brand",
      999,
    );
    await sendVideo();

    await pass(WAIT + SLACK);

    const { order, ledger } = await read();
    expect(order.status).toBe("paid_out");
    expect(ledger).toEqual([
      { type: "hold", amount: 999 },
      { type: "release", amount: 799 },
      { type: "fee", amount: 200 },
    ]);
  });

  test("a dispute stops the timer", async () => {
    const { brand, orderId, sendVideo, pass, read } = await setupAccepted();
    await sendVideo();
    await pass(WAIT / 2);
    await brand.mutation(api.deliveries.openDispute, {
      orderId,
      reason: "Wrong product",
    });

    await pass(WAIT + SLACK);

    const { order } = await read();
    expect(order.status).toBe("disputed");
    expect(order.autoApproveAt).toBeUndefined();
  });

  test("an unanswered post is confirmed after AUTO_APPROVE_DAYS", async () => {
    const { pass, read, post } = await setupPosted();

    await pass(WAIT + SLACK);

    const { order, ledger } = await read();
    expect(order.status).toBe("live_period");
    expect(order.autoApproveAt).toBeUndefined();
    expect(ledger.slice(1)).toEqual([
      { type: "release", amount: 399 },
      { type: "fee", amount: 100 },
    ]);
    expect((await post()).brandConfirmedAt).toBeUndefined();
  });

  test("with no brand action or insights, both parts are paid on time, once", async () => {
    const { t, orderId, pass, read, post } = await setupPosted();

    await pass(WAIT - HOUR);
    expect((await read()).order.status).toBe("posted");
    await pass(HOUR + SLACK);
    expect((await read()).order.status).toBe("live_period");
    await t.mutation(internal.orderTimers.autoConfirmPost, { orderId });
    expect((await read()).ledger.slice(1)).toEqual([
      { type: "release", amount: 399 },
      { type: "fee", amount: 100 },
    ]);

    const { liveUntil } = await post();
    await pass(liveUntil! - Date.now() - HOUR);
    expect((await read()).order.status).toBe("live_period");
    await pass(HOUR + SLACK);
    await t.mutation(internal.orderTimers.autoComplete, { orderId });

    const { order, ledger, events } = await read();
    expect(order.status).toBe("completed");
    expect(ledger.slice(1)).toEqual([
      { type: "release", amount: 399 },
      { type: "fee", amount: 100 },
      { type: "release", amount: 400 },
      { type: "fee", amount: 100 },
    ]);
    expect(events.slice(-2)).toEqual([
      { from: "posted", to: "live_period", actor: "system" },
      { from: "live_period", to: "completed", actor: "system" },
    ]);
    expect((await post()).status).toBe("completed");
  });

  test("scheduleLiveEnds finishes an old live order once", async () => {
    const { t, orderId, pass, read, post } = await setupPosted();
    // A live order from before F.3: past liveUntil, with no completion timer.
    const postId = (await post())._id;
    await t.run(async (ctx) => {
      await ctx.db.patch("orders", orderId, {
        status: "live_period",
        autoApproveAt: undefined,
      });
      await ctx.db.patch("posts", postId, { liveUntil: Date.now() - DAY });
    });
    const run = () => t.mutation(internal.orderTimers.scheduleLiveEnds, {});

    expect(await run()).toEqual({ scheduled: 1 });
    expect(await run()).toEqual({ scheduled: 1 });
    await pass(SLACK);

    const { order, ledger } = await read();
    expect(order.status).toBe("completed");
    expect(ledger.slice(1)).toEqual([
      { type: "release", amount: 400 },
      { type: "fee", amount: 100 },
    ]);
    expect(await run()).toEqual({ scheduled: 0 });
  });
});
