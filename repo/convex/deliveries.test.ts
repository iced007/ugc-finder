/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  ORDER_TEXT_MAX_CHARS,
  UPLOAD_URL_TTL_SECONDS,
} from "./lib/config";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

// Keeps scheduled R2 deletes from running; they need real credentials.
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  const briefId = await t.run((ctx) =>
    ctx.db.insert("briefs", {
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
  );
  const addOrder = (fields: Partial<Doc<"orders">> = {}) =>
    t.run((ctx) =>
      ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 1000,
        platformFee: 200,
        status: "in_progress",
        revisionsUsed: 0,
        ...fields,
      }),
    );
  const orderId = await addOrder();
  const rows = () => t.run((ctx) => ctx.db.query("deliveries").collect());

  return {
    t,
    addUser,
    addOrder,
    rows,
    orderId,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
    file: {
      orderId,
      contentType: "video/mp4",
      sizeBytes: 5_000_000,
      durationSeconds: 30,
    },
  };
}

describe("deliveries", () => {
  test("insertPending takes the order creator's file at in_progress", async () => {
    const { creator, rows, orderId, file } = await setup();

    const { deliveryId, key } = await creator.mutation(
      internal.deliveries.insertPending,
      {
        ...file,
        sizeBytes: DELIVERY_MAX_BYTES,
        durationSeconds: DELIVERY_MAX_SECONDS,
        notes: ` ${"a".repeat(ORDER_TEXT_MAX_CHARS)} `,
      },
    );

    expect(key).toBe(`orders/${orderId}/${deliveryId}/original.mp4`);
    expect(await rows()).toMatchObject([
      {
        _id: deliveryId,
        status: "pending",
        version: 1,
        notes: "a".repeat(ORDER_TEXT_MAX_CHARS),
      },
    ]);
  });

  test("insertPending rejects other callers, statuses and bad files", async () => {
    const { t, addUser, addOrder, brand, creator, rows, file } = await setup();
    const other = t.withIdentity({ subject: await addUser("creator") });
    const unaccepted = await addOrder({ status: "paid_in_escrow" });
    const insert = internal.deliveries.insertPending;

    await expect(brand.mutation(insert, file)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(insert, file)).rejects.toThrow(
      "Order not found.",
    );

    const rejected = [
      [{ orderId: unaccepted }, "This order is not waiting for a video."],
      [{ contentType: "video/webm" }, "Upload an MP4 or MOV video."],
      [{ sizeBytes: 0 }, "The file is empty or its size is invalid."],
      [{ sizeBytes: 301 * 1024 * 1024 }, "300 MB or smaller"],
      [{ durationSeconds: 181 }, "180 seconds or shorter"],
      [{ notes: "a".repeat(1001) }, "1000 characters or fewer"],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(
        creator.mutation(insert, { ...file, ...change }),
      ).rejects.toThrow(message);
    }

    expect(await rows()).toEqual([]);
  });

  test("a second upload replaces the pending row and deletes its object", async () => {
    const { t, creator, rows, orderId, file } = await setup();
    const insert = internal.deliveries.insertPending;
    const first = await creator.mutation(insert, file);
    const [{ createdAt }] = await rows();

    const second = await creator.mutation(insert, { ...file, notes: "  " });

    const key = `orders/${orderId}/${second.deliveryId}/original.mp4`;
    const left = await rows();
    expect(left).toMatchObject([
      {
        _id: second.deliveryId,
        status: "pending",
        version: 1,
        originalKey: key,
        previewKey: key,
      },
    ]);
    expect(left[0].notes).toBeUndefined();

    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.map((job) => job.args)).toEqual([
      [{ key: first.key }],
      [{ key: first.key }],
    ]);
    // One delete right away, one when the first upload URL expires.
    expect(jobs[0].scheduledTime).toBeLessThan(createdAt + 1000);
    expect(jobs[1].scheduledTime).toBe(
      createdAt + UPLOAD_URL_TTL_SECONDS * 1000,
    );
  });

  test.each([
    ["post_on_page", "draft_submitted"],
    ["both", "draft_submitted"],
    ["deliver_to_brand", "delivered"],
  ] as const)("submit moves a %s order to %s", async (orderType, status) => {
    const { t, addOrder, creator, rows, file } = await setup();
    const orderId = await addOrder({ orderType });
    const { deliveryId } = await creator.mutation(
      internal.deliveries.insertPending,
      { ...file, orderId },
    );

    await creator.mutation(internal.deliveries.submit, { deliveryId });

    expect(await rows()).toMatchObject([{ status: "ready", version: 1 }]);
    await t.run(async (ctx) => {
      expect((await ctx.db.get("orders", orderId))?.status).toBe(status);
      expect(await ctx.db.query("orderEvents").collect()).toMatchObject([
        { orderId, from: "in_progress", to: status, actor: "creator" },
      ]);
    });
  });

  test("only the owner can submit a pending upload, once, in progress", async () => {
    const { t, addUser, brand, creator, rows, orderId, file } = await setup();
    const other = t.withIdentity({ subject: await addUser("creator") });
    const { deliveryId } = await creator.mutation(
      internal.deliveries.insertPending,
      file,
    );
    const { getOwnedPending, submit } = internal.deliveries;
    const args = { deliveryId };

    await expect(brand.mutation(submit, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(submit, args)).rejects.toThrow(
      "Upload not found.",
    );
    await expect(other.query(getOwnedPending, args)).rejects.toThrow(
      "Upload not found.",
    );

    const setStatus = (status: Doc<"orders">["status"]) =>
      t.run((ctx) => ctx.db.patch("orders", orderId, { status }));
    await setStatus("expired");
    await expect(creator.mutation(submit, args)).rejects.toThrow(
      "This order is not waiting for a video.",
    );
    expect(await rows()).toMatchObject([{ status: "pending" }]);

    await setStatus("in_progress");
    await creator.mutation(submit, args);
    await expect(creator.mutation(submit, args)).rejects.toThrow(
      "This video was already sent.",
    );
  });

  test("listForOrder shows sent versions to the order's parties only", async () => {
    const { t, addUser, brand, creator, orderId, file } = await setup();
    const { insertPending, submit } = internal.deliveries;
    const list = api.deliveries.listForOrder;
    const send = async (notes: string) => {
      // Back to in_progress by hand: revisions arrive in 5.3.
      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { status: "in_progress" }),
      );
      const { deliveryId } = await creator.mutation(insertPending, {
        ...file,
        notes,
      });
      return { deliveryId };
    };
    await creator.mutation(submit, await send(" First cut "));
    await creator.mutation(submit, await send("Second cut"));
    await send("Unfinished");

    const version = (number: number, notes: string) => ({
      _id: expect.any(String),
      version: number,
      notes,
      sizeBytes: file.sizeBytes,
      durationSeconds: file.durationSeconds,
      createdAt: expect.any(Number),
    });
    for (const caller of [brand, creator]) {
      expect(await caller.query(list, { orderId })).toStrictEqual({
        versions: [version(2, "Second cut"), version(1, "First cut")],
      });
    }

    const otherBrand = t.withIdentity({ subject: await addUser("brand") });
    const otherCreator = t.withIdentity({ subject: await addUser("creator") });
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(list, { orderId })).toBeNull();
    }
    expect(await brand.query(list, { orderId: "bad-id" })).toBeNull();
  });
});
