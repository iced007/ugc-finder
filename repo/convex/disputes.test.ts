/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { MAX_FREE_REVISIONS, ORDER_TEXT_MAX_CHARS } from "./lib/config";
import { addEntry, ledgerTotals } from "./lib/ledger";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const NOTE = "The brief asked for the bottle.";

type Dispute = { orderId: Id<"orders">; disputeId: Id<"disputes"> };
type Outcome = FunctionArgs<typeof api.admin.resolveDispute>["outcome"];

type DisputeSetup = {
  orderType?: Doc<"orders">["orderType"];
  versions?: number;
  status?: Doc<"disputes">["status"];
  revisionsUsed?: number;
};

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "admin" | "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const adminId = await addUser("admin");
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const briefId = await t.run(async (ctx) => {
    await ctx.db.insert("brandProfiles", {
      userId: brandId,
      businessName: "Glow",
      facebookPageUrl: "https://facebook.com/glow",
      category: "beauty",
    });
    await ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 999,
      socialAccounts: [],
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
      deadline: Date.now(),
      productType: "none",
    });
  });
  // A disputed ৳999 order with its hold, its sent versions and the dispute.
  const addDispute = ({
    orderType = "post_on_page",
    versions = 1,
    status = "open",
    revisionsUsed = 1,
  }: DisputeSetup = {}) =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType,
        price: 999,
        platformFee: 200,
        status: "disputed",
        revisionsUsed,
      });
      await addEntry(ctx, orderId, "hold", 999);
      const addDelivery = (version: number, state: "pending" | "ready") =>
        ctx.db.insert("deliveries", {
          orderId,
          originalKey: "secret-key",
          previewKey: "secret-key",
          version,
          contentType: "video/mp4",
          sizeBytes: 1,
          durationSeconds: 1,
          status: state,
          notes: `Notes ${version}`,
          createdAt: Date.now(),
        });
      const deliveryIds = [];
      for (let version = 1; version <= versions; version++) {
        deliveryIds.push(await addDelivery(version, "ready"));
      }
      // An unfinished upload is never the version under dispute.
      await addDelivery(versions + 1, "pending");
      const disputeId = await ctx.db.insert("disputes", {
        orderId,
        openedBy: brandId,
        fromStatus: "draft_submitted",
        reason: "The bottle is never shown.",
        status,
        createdAt: Date.now(),
      });
      return { orderId, disputeId, deliveryIds };
    });

  // Everything a decision can change on one order.
  const read = ({ orderId, disputeId }: Dispute) =>
    t.run(async (ctx) => ({
      order: await ctx.db.get("orders", orderId),
      dispute: await ctx.db.get("disputes", disputeId),
      totals: await ledgerTotals(ctx, orderId),
      events: await ctx.db.query("orderEvents").collect(),
      revisions: await ctx.db.query("revisions").collect(),
    }));
  const admin = t.withIdentity({ subject: adminId });
  const resolve = (
    { disputeId }: Dispute,
    outcome: Outcome,
    extra: { note?: string; refundAmount?: number } = {},
  ) =>
    admin.mutation(api.admin.resolveDispute, {
      disputeId,
      outcome,
      note: NOTE,
      ...extra,
    });

  return {
    t,
    addDispute,
    read,
    resolve,
    admin,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("listDisputes", () => {
  test("is null to anyone but an admin", async () => {
    const { t, addDispute, brand, creator } = await setup();
    await addDispute();

    for (const caller of [brand, creator, t]) {
      expect(await caller.query(api.admin.listDisputes, {})).toBeNull();
    }
  });

  test("lists open disputes oldest first, with the latest version", async () => {
    const { admin, addDispute } = await setup();
    const older = await addDispute({ versions: 2 });
    await addDispute({ status: "resolved" });
    const newer = await addDispute({ orderType: "deliver_to_brand" });

    const rows = await admin.query(api.admin.listDisputes, {});

    expect(rows).toMatchObject([
      { disputeId: older.disputeId },
      { disputeId: newer.disputeId, orderType: "deliver_to_brand" },
    ]);
    expect(rows?.[0]).toEqual({
      disputeId: older.disputeId,
      orderId: older.orderId,
      reason: "The bottle is never shown.",
      fromStatus: "draft_submitted",
      createdAt: expect.any(Number),
      orderType: "post_on_page",
      price: 999,
      platformFee: 200,
      held: 999,
      revisionsUsed: 1,
      title: "Face wash review",
      requirements: "Show the bottle.",
      businessName: "Glow",
      displayName: "Rima",
      delivery: {
        deliveryId: older.deliveryIds[1],
        version: 2,
        notes: "Notes 2",
      },
    });
    expect(JSON.stringify(rows)).not.toContain("secret-key");
  });

  test("has no delivery when no version was sent", async () => {
    const { admin, addDispute } = await setup();
    await addDispute({ versions: 0 });

    expect(await admin.query(api.admin.listDisputes, {})).toMatchObject([
      { delivery: null },
    ]);
  });
});

describe("resolveDispute", () => {
  test("refunds everything held and records the note", async () => {
    const { addDispute, read, resolve } = await setup();
    const dispute = await addDispute();

    await resolve(dispute, "refund", { note: ` ${NOTE} ` });

    expect(await read(dispute)).toMatchObject({
      order: { status: "refunded" },
      dispute: { status: "resolved", resolution: NOTE },
      totals: { refunded: 999, released: 0, fees: 0, remaining: 0 },
      events: [{ from: "disputed", to: "refunded", actor: "admin" }],
    });
  });

  test("splits a partial refund between brand, creator and fee", async () => {
    const { addDispute, read, resolve } = await setup();
    const dispute = await addDispute();

    for (const refundAmount of [0, 999, 1.5]) {
      await expect(
        resolve(dispute, "partial_refund", { refundAmount }),
      ).rejects.toThrow(
        "The refund must be a whole amount from 1 to 998 taka.",
      );
    }
    await resolve(dispute, "partial_refund", { refundAmount: 499 });

    expect(await read(dispute)).toMatchObject({
      order: { status: "refunded" },
      totals: { refunded: 499, released: 400, fees: 100, remaining: 0 },
    });
  });

  test("asks for another revision without using a free one", async () => {
    const { addDispute, read, resolve } = await setup();
    const dispute = await addDispute({
      versions: 2,
      revisionsUsed: MAX_FREE_REVISIONS,
    });

    await resolve(dispute, "revision");

    expect(await read(dispute)).toMatchObject({
      order: {
        status: "revision_requested",
        revisionsUsed: MAX_FREE_REVISIONS,
      },
      dispute: { status: "resolved" },
      totals: { remaining: 999 },
      revisions: [{ deliveryId: dispute.deliveryIds[1], feedback: NOTE }],
    });
  });

  test.each([
    ["post_on_page", "draft_approved", 0, 0],
    ["both", "draft_approved", 0, 0],
    ["deliver_to_brand", "paid_out", 799, 200],
  ] as const)(
    "releases a %s order to %s",
    async (orderType, status, released, fees) => {
      const { addDispute, read, resolve } = await setup();
      const dispute = await addDispute({ orderType });

      await resolve(dispute, "release");

      expect(await read(dispute)).toMatchObject({
        order: { status },
        dispute: { status: "resolved" },
        totals: { released, fees, refunded: 0 },
      });
    },
  );

  test("is for admins only, once", async () => {
    const { t, addDispute, read, resolve, brand, creator } = await setup();
    const dispute = await addDispute();
    const args = {
      disputeId: dispute.disputeId,
      outcome: "refund",
      note: NOTE,
    } as const;

    for (const caller of [brand, creator, t]) {
      await expect(
        caller.mutation(api.admin.resolveDispute, args),
      ).rejects.toThrow();
    }
    expect((await read(dispute)).order?.status).toBe("disputed");

    await resolve(dispute, "release");

    await expect(resolve(dispute, "refund")).rejects.toThrow(
      "This dispute is already closed.",
    );
    expect((await read(dispute)).totals.refunded).toBe(0);
  });

  test.each<[Outcome, { note?: string; refundAmount?: number }, string]>([
    ["refund", { note: "  " }, "Write a note"],
    ["refund", { note: "a".repeat(ORDER_TEXT_MAX_CHARS + 1) }, "or fewer"],
    ["partial_refund", {}, "Enter the amount"],
    ["release", { refundAmount: 1 }, "Only a partial refund"],
    ["revision", {}, "There is no video to revise."],
  ])("rejects %s with %j", async (outcome, extra, message) => {
    const { addDispute, read, resolve } = await setup();
    const dispute = await addDispute({ versions: 0 });

    await expect(resolve(dispute, outcome, extra)).rejects.toThrow(message);

    expect(await read(dispute)).toMatchObject({
      order: { status: "disputed" },
      dispute: { status: "open" },
      events: [],
      revisions: [],
    });
  });
});
