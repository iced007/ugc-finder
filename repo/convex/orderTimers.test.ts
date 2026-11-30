/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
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

/** A paid order, with a brief due in 10 days. */
async function setup(productType: "none" | "keep" = "none") {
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
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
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

  return { t, creator, orderId, pass, read, deliver };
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

  test("an unanswered paid order expires after 48 hours", async () => {
    const { pass, read } = await setup();

    await pass(48 * HOUR - 1000);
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
