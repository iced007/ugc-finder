/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { RECEIPT_GRACE_HOURS } from "./lib/config";
import { transition } from "./orderMachine";
import schema from "./schema";
import { asUser } from "./test/identity";


const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const pathao = {
  courier: "pathao" as const,
  trackingNumber: "DL-12345",
  recipientPhone: "+8801712345678",
};

/** A paid and accepted order, waiting for shipment unless `productType` is `none`. */
async function setup(productType: "keep" | "none" = "keep") {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const { briefId, profileId } = await t.run(async (ctx) => ({
    briefId: await ctx.db.insert("briefs", {
      brandId,
      title: "Serum unboxing",
      product: "Serum",
      goals: "Show the texture.",
      tone: "Friendly",
      requirements: "Show the box.",
      referenceLinks: [],
      // The brief's own date is earlier; the clock counts draftDays instead.
      deadline: Date.now() + DAY,
      draftDays: 4,
      productType,
      ...(productType === "keep" && { declaredValue: 800 }),
    }),
    profileId: await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
      contactPhone: "01812345678",
      shippingAddress: "House 1, Road 2, Dhanmondi, Dhaka",
    }),
  }));
  const brand = await asUser(t, brandId);
  const creator = await asUser(t, creatorId);
  const orderId: Id<"orders"> = await brand.mutation(api.orders.create, {
    briefId,
    profileId,
    orderType: "post_on_page",
  });
  // An order agreed before price offers (NP.3): no agreedAt, so it keeps the
  // creator's accept step after payment.
  await t.run((ctx) => transition(ctx, orderId, "awaiting_payment", "creator"));
  await brand.mutation(api.orders.pay, { orderId });
  await creator.mutation(api.orders.accept, { orderId });

  const read = () =>
    t.run(async (ctx) => ({
      order: (await ctx.db.get("orders", orderId))!,
      shipment: await ctx.db
        .query("shipments")
        .withIndex("by_order", (q) => q.eq("orderId", orderId))
        .unique(),
      ledger: (
        await ctx.db
          .query("ledgerEntries")
          .withIndex("by_order", (q) => q.eq("orderId", orderId))
          .collect()
      ).map(({ type, amount }) => ({ type, amount })),
      events: (
        await ctx.db
          .query("orderEvents")
          .withIndex("by_order", (q) => q.eq("orderId", orderId))
          .collect()
      ).map(({ from, to, actor }) => ({ from, to, actor })),
    }));

  return { t, addUser, brand, creator, orderId, read };
}

describe("shipments", () => {
  test("Pathao with a valid phone stores the shipment and ships", async () => {
    const { brand, orderId, read } = await setup();

    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });

    const { order, shipment } = await read();
    expect(order.status).toBe("shipped");
    expect(shipment).toMatchObject({
      courier: "pathao",
      trackingNumber: "DL-12345",
      recipientPhone: "01712345678",
      stage: "picked_up",
    });
    expect(shipment?.stages).toEqual([
      { stage: "picked_up", at: shipment?.shippedAt },
    ]);
  });

  test("markShipped rejects bad details, repeats and wrong callers", async () => {
    const { t, addUser, brand, creator, orderId, read } = await setup();
    const ship = (args: object) =>
      brand.mutation(api.shipments.markShipped, {
        orderId,
        ...pathao,
        ...args,
      });

    await expect(ship({ recipientPhone: undefined })).rejects.toThrow(
      "Enter the recipient's phone as 01XXXXXXXXX.",
    );
    await expect(ship({ recipientPhone: "12345" })).rejects.toThrow(
      "Enter the recipient's phone as 01XXXXXXXXX.",
    );
    await expect(ship({ courier: "redx" })).rejects.toThrow(
      "Only Pathao needs the recipient's phone.",
    );
    await expect(
      ship({
        courier: "steadfast",
        recipientPhone: undefined,
        trackingLink: "https://steadfast.example.com/t/1",
      }),
    ).rejects.toThrow(
      "The tracking link must be an https steadfast.com.bd link.",
    );
    await expect(ship({ trackingNumber: "has space" })).rejects.toThrow(
      "Enter the tracking number",
    );
    await expect(
      creator.mutation(api.shipments.markShipped, { orderId, ...pathao }),
    ).rejects.toThrow("You do not have permission to do that.");
    const other = await asUser(t, await addUser("brand"));
    await expect(
      other.mutation(api.shipments.markShipped, { orderId, ...pathao }),
    ).rejects.toThrow("Order not found.");
    expect((await read()).shipment).toBeNull();

    await ship({});
    await expect(ship({})).rejects.toThrow(
      "This order has already been shipped.",
    );
  });

  test("markShipped rejects an order with no product", async () => {
    const { brand, orderId } = await setup("none");

    await expect(
      brand.mutation(api.shipments.markShipped, { orderId, ...pathao }),
    ).rejects.toThrow("This order is not waiting for a shipment.");
  });

  test("Steadfast takes an official tracking link", async () => {
    const { brand, orderId, read } = await setup();

    await brand.mutation(api.shipments.markShipped, {
      orderId,
      courier: "steadfast",
      trackingNumber: "SF123",
      trackingLink: "https://steadfast.com.bd/t/SF123",
    });

    expect((await read()).shipment).toMatchObject({
      courier: "steadfast",
      trackingLink: "https://steadfast.com.bd/t/SF123",
    });
  });

  test("updateStage moves forward only and delivered starts the grace", async () => {
    const { brand, orderId, read } = await setup();
    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });
    const update = (stage: "picked_up" | "in_transit" | "delivered") =>
      brand.mutation(api.shipments.updateStage, { orderId, stage });

    await update("in_transit");
    await expect(update("picked_up")).rejects.toThrow(
      "Progress can only move forward.",
    );
    await expect(update("in_transit")).rejects.toThrow(
      "Progress can only move forward.",
    );
    expect((await read()).shipment?.autoReceiveAt).toBeUndefined();

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const now = Date.now();
    try {
      await update("delivered");
    } finally {
      vi.useRealTimers();
    }

    const { shipment } = await read();
    expect(RECEIPT_GRACE_HOURS).toBe(24);
    // convex-test may move its clock forward a few ms between commits.
    expect(shipment?.autoReceiveAt).toBeGreaterThanOrEqual(now + 24 * HOUR);
    expect(shipment?.autoReceiveAt).toBeLessThan(now + 24 * HOUR + 100);
    expect(shipment?.stages.map((s) => s.stage)).toEqual([
      "picked_up",
      "in_transit",
      "delivered",
    ]);
  });

  test("reportNotReceived waits for delivered and clears the grace", async () => {
    const { brand, creator, orderId, read } = await setup();
    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });

    await expect(
      creator.mutation(api.shipments.reportNotReceived, { orderId }),
    ).rejects.toThrow(
      "You can report this once the brand marks the parcel delivered.",
    );

    await brand.mutation(api.shipments.updateStage, {
      orderId,
      stage: "delivered",
    });
    expect((await read()).shipment?.autoReceiveAt).toBeDefined();

    await creator.mutation(api.shipments.reportNotReceived, { orderId });

    const { order, shipment } = await read();
    expect(order.status).toBe("shipped");
    expect(shipment?.autoReceiveAt).toBeUndefined();
    expect(shipment?.problemReportedAt).toBeDefined();
  });

  test("confirmReceived starts work with the deadline counted from receipt", async () => {
    const { brand, creator, orderId, read } = await setup();
    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });

    await expect(
      brand.mutation(api.shipments.confirmReceived, { orderId }),
    ).rejects.toThrow("You do not have permission to do that.");
    await creator.mutation(api.shipments.confirmReceived, { orderId });

    const { order, shipment, events } = await read();
    expect(order.status).toBe("in_progress");
    expect(order.deliveryDeadline).toBe(shipment!.receivedAt! + 4 * DAY);
    expect(events.slice(-2)).toEqual([
      { from: "shipped", to: "received", actor: "creator" },
      { from: "received", to: "in_progress", actor: "system" },
    ]);
    await expect(
      creator.mutation(api.shipments.confirmReceived, { orderId }),
    ).rejects.toThrow("This order has no parcel on its way.");
  });

  test("cancelBeforeShipping refunds in full and is rejected after shipping", async () => {
    const first = await setup();
    await first.brand.mutation(api.shipments.cancelBeforeShipping, {
      orderId: first.orderId,
    });
    const cancelled = await first.read();
    expect(cancelled.order.status).toBe("cancelled");
    expect(cancelled.ledger).toEqual([
      { type: "hold", amount: 1000 },
      { type: "refund", amount: 1000 },
    ]);

    const second = await setup();
    await second.brand.mutation(api.shipments.markShipped, {
      orderId: second.orderId,
      ...pathao,
    });
    await expect(
      second.brand.mutation(api.shipments.cancelBeforeShipping, {
        orderId: second.orderId,
      }),
    ).rejects.toThrow("Only an order waiting for shipment can be cancelled.");
  });

  test("getForOrder shows the shipment to the order's two sides only", async () => {
    const { t, addUser, brand, creator, orderId } = await setup();
    const other = await asUser(t, await addUser("brand"));

    expect(
      await brand.query(api.shipments.getForOrder, { orderId }),
    ).toMatchObject({ shipment: null });
    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });

    for (const caller of [brand, creator]) {
      const data = await caller.query(api.shipments.getForOrder, {
        orderId,
      });
      expect(data?.shipment).toMatchObject({ courier: "pathao" });
      expect(data?.shipment).not.toHaveProperty("orderId");
    }
    for (const caller of [t, other]) {
      expect(
        await caller.query(api.shipments.getForOrder, { orderId }),
      ).toBeNull();
    }
    expect(
      await brand.query(api.shipments.getForOrder, { orderId: "bad-id" }),
    ).toBeNull();
  });

  test("getForOrder gives shipTo to the order's brand only, until receipt", async () => {
    const { t, addUser, brand, creator, orderId } = await setup();
    const other = await asUser(t, await addUser("brand"));
    const shipTo = {
      name: "Rima",
      phone: "01812345678",
      address: "House 1, Road 2, Dhanmondi, Dhaka",
    };

    expect(
      (await brand.query(api.shipments.getForOrder, { orderId }))?.shipTo,
    ).toEqual(shipTo);
    await brand.mutation(api.shipments.markShipped, { orderId, ...pathao });
    expect(
      (await brand.query(api.shipments.getForOrder, { orderId }))?.shipTo,
    ).toEqual(shipTo);
    expect(
      (await creator.query(api.shipments.getForOrder, { orderId }))?.shipTo,
    ).toBeUndefined();
    expect(
      await other.query(api.shipments.getForOrder, { orderId }),
    ).toBeNull();

    await creator.mutation(api.shipments.confirmReceived, { orderId });
    expect(
      (await brand.query(api.shipments.getForOrder, { orderId }))?.shipTo,
    ).toBeUndefined();
  });

  test("accept needs a phone and address for keep orders, not for none", async () => {
    const { t, addUser } = await setup("none");
    const brandId = await addUser("brand");
    const creatorId = await addUser("creator");
    const brand = await asUser(t, brandId);
    const creator = await asUser(t, creatorId);
    const { keepBrief, noneBrief, profileId } = await t.run(async (ctx) => {
      const brief = {
        brandId,
        title: "Serum",
        product: "Serum",
        goals: "Show it.",
        tone: "Friendly",
        requirements: "Show the box.",
        referenceLinks: [],
        deadline: Date.now() + 10 * DAY,
      };
      return {
        keepBrief: await ctx.db.insert("briefs", {
          ...brief,
          productType: "keep",
          declaredValue: 800,
        }),
        noneBrief: await ctx.db.insert("briefs", {
          ...brief,
          productType: "none",
        }),
        profileId: await ctx.db.insert("creatorProfiles", {
          userId: creatorId,
          displayName: "Nadia",
          bio: "",
          categories: ["beauty"],
          pricePerVideo: 1000,
          socialAccounts: [],
          approvedByAdmin: true,
        }),
      };
    });
    const order = async (briefId: Id<"briefs">) => {
      const orderId = await brand.mutation(api.orders.create, {
        briefId,
        profileId,
        orderType: "post_on_page",
      });
      // An order agreed before price offers (NP.3): no agreedAt, so it keeps the
      // creator's accept step after payment.
      await t.run((ctx) => transition(ctx, orderId, "awaiting_payment", "creator"));
      await brand.mutation(api.orders.pay, { orderId });
      return orderId;
    };

    const keepOrder = await order(keepBrief);
    await expect(
      creator.mutation(api.orders.accept, { orderId: keepOrder }),
    ).rejects.toThrow(
      "Add your phone and shipping address in your profile before accepting.",
    );
    await creator.mutation(api.orders.accept, { orderId: await order(noneBrief) });

    await t.run((ctx) =>
      ctx.db.patch(profileId, {
        contactPhone: "01812345678",
        shippingAddress: "Mirpur, Dhaka",
      }),
    );
    await creator.mutation(api.orders.accept, { orderId: keepOrder });
  });
});
