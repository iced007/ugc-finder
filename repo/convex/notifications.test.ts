/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { AUTO_APPROVE_DAYS, AUTO_APPROVE_REMINDER_DAYS } from "./lib/config";
import { transition } from "./orderMachine";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

async function setup(status: Doc<"orders">["status"]) {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const orderId = await t.run(async (ctx) => {
    const briefId = await ctx.db.insert("briefs", {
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

    return ctx.db.insert("orders", {
      briefId,
      brandId,
      creatorId,
      orderType: "post_on_page",
      price: 1000,
      platformFee: 200,
      status,
      acceptDeadline: Date.now() - 1000,
      revisionsUsed: 0,
    });
  });

  const rowsFor = (userId: Id<"users">) =>
    t.run((ctx) =>
      ctx.db
        .query("notifications")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    );

  return {
    t,
    addUser,
    orderId,
    brandId,
    creatorId,
    rowsFor,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("notifications", () => {
  test("paying notifies only the creator, accepting only the brand", async () => {
    const { t, orderId, brandId, creatorId, rowsFor } =
      await setup("awaiting_payment");

    await t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "brand"));
    expect(await rowsFor(brandId)).toHaveLength(0);
    expect(await rowsFor(creatorId)).toMatchObject([
      {
        kind: "order_status",
        orderId,
        status: "paid_in_escrow",
        actor: "brand",
      },
    ]);

    await t.run((ctx) => transition(ctx, orderId, "in_progress", "creator"));
    expect(await rowsFor(creatorId)).toHaveLength(1);
    expect(await rowsFor(brandId)).toMatchObject([
      { kind: "order_status", status: "in_progress", actor: "creator" },
    ]);
  });

  test("expireAcceptWindow notifies both sides", async () => {
    const { t, orderId, brandId, creatorId, rowsFor } =
      await setup("paid_in_escrow");

    await t.mutation(internal.orderTimers.expireAcceptWindow, { orderId });

    for (const userId of [brandId, creatorId]) {
      expect(await rowsFor(userId)).toMatchObject([
        { status: "expired", actor: "system" },
      ]);
    }
  });

  test("a rejected transition creates nothing", async () => {
    const { t, orderId, brandId, creatorId, rowsFor } =
      await setup("awaiting_payment");

    await expect(
      t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "creator")),
    ).rejects.toThrow();
    expect(await rowsFor(brandId)).toHaveLength(0);
    expect(await rowsFor(creatorId)).toHaveLength(0);
  });

  test("notes in a row give one unread notification until it is read", async () => {
    const { orderId, brandId, rowsFor, brand, creator } =
      await setup("in_progress");
    const send = (body: string) =>
      creator.mutation(api.messages.send, { orderId, body });

    await send("Hi");
    await send("One more thing");
    const first = await rowsFor(brandId);
    expect(first).toMatchObject([{ kind: "note", orderId, actor: "creator" }]);

    await brand.mutation(api.notifications.markRead, { ids: [first[0]._id] });
    await send("Third");

    const rows = await rowsFor(brandId);
    expect(rows).toHaveLength(2);
    expect(rows.filter((n) => n.readAt === undefined)).toHaveLength(1);
  });

  test("listMine shows only the caller's rows and null signed out", async () => {
    const { t, orderId, brand, creator } = await setup("awaiting_payment");

    await t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "brand"));

    expect(await t.query(api.notifications.listMine, {})).toBeNull();
    expect(await brand.query(api.notifications.listMine, {})).toEqual({
      unread: 0,
      items: [],
    });

    const mine = await creator.query(api.notifications.listMine, {});
    expect(mine?.unread).toBe(1);
    expect(mine?.items).toEqual([
      expect.objectContaining({
        kind: "order_status",
        orderId,
        status: "paid_in_escrow",
        briefTitle: "Face wash review",
      }),
    ]);
    expect(mine?.items[0]).not.toHaveProperty("userId");
  });

  test("markRead ignores other users' rows; markAllRead clears the caller's", async () => {
    const { t, orderId, creatorId, rowsFor, brand, creator } =
      await setup("awaiting_payment");

    await t.run((ctx) => transition(ctx, orderId, "paid_in_escrow", "brand"));
    await t.run((ctx) => transition(ctx, orderId, "in_progress", "creator"));
    const [row] = await rowsFor(creatorId);

    await brand.mutation(api.notifications.markRead, { ids: [row._id] });
    expect((await rowsFor(creatorId))[0].readAt).toBeUndefined();

    await creator.mutation(api.notifications.markAllRead, {});
    expect((await rowsFor(creatorId))[0].readAt).toEqual(expect.any(Number));
    expect((await brand.query(api.notifications.listMine, {}))?.unread).toBe(1);

    await expect(t.mutation(api.notifications.markAllRead, {})).rejects.toThrow(
      "You must be signed in to do that.",
    );
  });
});

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const [FIRST, LAST] = AUTO_APPROVE_REMINDER_DAYS;

describe("decision reminders", () => {
  test("first reminder once however often it runs, the last, and again for a new wait", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const start = Date.now();
      const { t, orderId, brandId, rowsFor } = await setup("draft_submitted");
      const setAt = (autoApproveAt: number) =>
        t.run((ctx) => ctx.db.patch("orders", orderId, { autoApproveAt }));
      const run = () => t.mutation(internal.notifications.sendReminders, {});
      const days = async () =>
        (await rowsFor(brandId))
          .filter((n) => n.kind === "decision_reminder")
          .map((n) => n.day);

      await setAt(start + AUTO_APPROVE_DAYS * DAY_MS);
      // The hourly job runs just before, then just after, the first reminder.
      vi.setSystemTime(start + FIRST * DAY_MS - HOUR_MS);
      await run();
      expect(await days()).toEqual([]);
      vi.setSystemTime(start + FIRST * DAY_MS + HOUR_MS);
      await run();
      await run();
      expect(await days()).toEqual([FIRST]);

      vi.setSystemTime(start + LAST * DAY_MS - HOUR_MS);
      await run();
      expect(await days()).toEqual([FIRST]);
      vi.setSystemTime(start + LAST * DAY_MS + HOUR_MS);
      await run();
      await run();
      expect(await days()).toEqual([FIRST, LAST]);

      // A new version restarts the wait.
      const restart = start + LAST * DAY_MS + HOUR_MS;
      await setAt(restart + AUTO_APPROVE_DAYS * DAY_MS);
      await run();
      expect(await days()).toEqual([FIRST, LAST]);
      vi.setSystemTime(restart + FIRST * DAY_MS + HOUR_MS);
      await run();
      expect(await days()).toEqual([FIRST, LAST, FIRST]);
      expect((await rowsFor(brandId)).at(-1)).toMatchObject({
        orderId,
        status: "draft_submitted",
        autoApproveAt: restart + AUTO_APPROVE_DAYS * DAY_MS,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  test("an order before the first reminder, and disputed, posted and live ones, get none", async () => {
    const { t, orderId, brandId, rowsFor } = await setup("delivered");
    const now = Date.now();

    await t.run(async (ctx) => {
      await ctx.db.patch("orders", orderId, {
        autoApproveAt:
          now + AUTO_APPROVE_DAYS * DAY_MS - FIRST * DAY_MS + HOUR_MS,
      });
      const order = await ctx.db.get("orders", orderId);
      if (order === null) throw new Error("Order missing.");
      for (const status of ["disputed", "posted", "live_period"] as const) {
        await ctx.db.insert("orders", {
          briefId: order.briefId,
          brandId: order.brandId,
          creatorId: order.creatorId,
          orderType: order.orderType,
          price: order.price,
          platformFee: order.platformFee,
          revisionsUsed: 0,
          status,
          // Past the last reminder time, if they were reminded.
          autoApproveAt:
            now + AUTO_APPROVE_DAYS * DAY_MS - LAST * DAY_MS - HOUR_MS,
        });
      }
    });
    await t.mutation(internal.notifications.sendReminders, {});

    expect(await rowsFor(brandId)).toHaveLength(0);
  });
});

describe("review notifications", () => {
  async function withAdmin() {
    const base = await setup("awaiting_payment");
    const adminId = await base.t.run((ctx) =>
      ctx.db.insert("users", { role: "admin" }),
    );
    return { ...base, admin: base.t.withIdentity({ subject: adminId }) };
  }

  test("approving a creator twice notifies once", async () => {
    const { t, creatorId, rowsFor, admin } = await withAdmin();
    const profileId = await t.run((ctx) =>
      ctx.db.insert("creatorProfiles", {
        userId: creatorId,
        displayName: "Rima",
        bio: "",
        categories: ["beauty"],
        pricePerVideo: 1000,
        socialAccounts: [],
        approvedByAdmin: false,
      }),
    );

    for (let i = 0; i < 2; i++) {
      await admin.mutation(api.admin.setCreatorApproval, {
        profileId,
        approved: true,
      });
    }

    expect(await rowsFor(creatorId)).toMatchObject([
      { kind: "profile_approved" },
    ]);
  });

  test("declining a sample stores the outcome", async () => {
    const { t, creatorId, rowsFor, admin } = await withAdmin();
    const sampleId = await t.run((ctx) =>
      ctx.db.insert("sampleVideos", {
        creatorId,
        key: "samples/x.mp4",
        contentType: "video/mp4",
        sizeBytes: 1000,
        durationSeconds: 10,
        status: "ready",
        reviewStatus: "pending",
        createdAt: Date.now(),
      }),
    );

    await admin.mutation(api.admin.setSampleReview, {
      sampleId,
      decision: "declined",
    });

    expect(await rowsFor(creatorId)).toMatchObject([
      { kind: "sample_reviewed", outcome: "declined" },
    ]);
  });
});
