/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { deliveryAccess } from "./deliveries";
import {
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  DELIVERY_PENDING_MAX_AGE_SECONDS,
  MAX_FREE_REVISIONS,
  ORDER_TEXT_MAX_CHARS,
  PREVIEW_MAX_BYTES,
  UPLOAD_URL_TTL_SECONDS,
} from "./lib/config";
import schema from "./schema";
import { asUser } from "./test/identity";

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
    brandId,
    brand: await asUser(t, brandId),
    creator: await asUser(t, creatorId),
    file: {
      orderId,
      contentType: "video/mp4",
      sizeBytes: 5_000_000,
      durationSeconds: 30,
    },
    preview: { previewContentType: "video/webm", previewSizeBytes: 1_000_000 },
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
    const [row] = await rows();
    expect(row).toMatchObject({
      _id: deliveryId,
      status: "pending",
      version: 1,
      originalKey: key,
      notes: "a".repeat(ORDER_TEXT_MAX_CHARS),
    });
    // The preview is not known yet.
    expect(row.previewSizeBytes).toBeUndefined();
    expect(row.previewContentType).toBeUndefined();
  });

  test("insertPending rejects other callers, statuses and bad files", async () => {
    const { t, addUser, addOrder, brand, creator, rows, file } = await setup();
    const other = await asUser(t, await addUser("creator"));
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

  test("a second upload replaces the pending row and deletes both objects", async () => {
    const { t, creator, rows, orderId, file } = await setup();
    const insert = internal.deliveries.insertPending;
    const first = await creator.mutation(insert, file);
    const [{ createdAt }] = await rows();

    const second = await creator.mutation(insert, { ...file, notes: "  " });
    const firstPreviewKey = `orders/${orderId}/${first.deliveryId}/preview`;

    const folder = `orders/${orderId}/${second.deliveryId}`;
    const left = await rows();
    expect(left).toMatchObject([
      {
        _id: second.deliveryId,
        status: "pending",
        version: 1,
        originalKey: `${folder}/original.mp4`,
        previewKey: `${folder}/preview`,
      },
    ]);
    expect(left[0].notes).toBeUndefined();

    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.map((job) => job.args)).toEqual([
      [{ key: first.key }],
      [{ key: first.key }],
      [{ key: firstPreviewKey }],
      [{ key: firstPreviewKey }],
    ]);
    // For each file, one delete right away and one when its upload URL expires.
    const expiry = createdAt + UPLOAD_URL_TTL_SECONDS * 1000;
    expect(jobs.map((job) => job.scheduledTime <= createdAt + 1000)).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(jobs[1].scheduledTime).toBe(expiry);
    expect(jobs[3].scheduledTime).toBe(expiry);
  });

  test("setPreview saves the preview and its key, and checks it", async () => {
    const { creator, rows, orderId, file, preview } = await setup();
    const { deliveryId } = await creator.mutation(
      internal.deliveries.insertPending,
      file,
    );
    const set = (change: object = {}) =>
      creator.mutation(internal.deliveries.setPreview, {
        deliveryId,
        ...preview,
        ...change,
      });

    const rejected = [
      [{ previewContentType: "video/quicktime" }, "MP4 or WebM"],
      [{ previewSizeBytes: 0 }, "The preview is empty or its size is invalid."],
      [
        { previewSizeBytes: 1.5 },
        "The preview is empty or its size is invalid.",
      ],
      [{ previewSizeBytes: PREVIEW_MAX_BYTES + 1 }, "40 MB or smaller"],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(set(change)).rejects.toThrow(message);
    }

    const { previewKey } = await set({ previewSizeBytes: PREVIEW_MAX_BYTES });
    expect(previewKey).toBe(`orders/${orderId}/${deliveryId}/preview.webm`);
    expect(await rows()).toMatchObject([
      {
        previewKey,
        previewContentType: "video/webm",
        previewSizeBytes: PREVIEW_MAX_BYTES,
      },
    ]);
  });

  test("setPreview is refused for someone else's delivery or one not pending", async () => {
    const { t, addUser, brand, creator, orderId, file, preview } =
      await setup();
    const other = await asUser(t, await addUser("creator"));
    const { deliveryId } = await creator.mutation(
      internal.deliveries.insertPending,
      file,
    );
    const args = { deliveryId, ...preview };
    const { setPreview } = internal.deliveries;

    await expect(brand.mutation(setPreview, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(setPreview, args)).rejects.toThrow(
      "Upload not found.",
    );

    await creator.mutation(setPreview, args);
    await creator.mutation(internal.deliveries.submit, { deliveryId });
    await expect(creator.mutation(setPreview, args)).rejects.toThrow(
      "This video was already sent.",
    );

    // Back in progress, a new upload is pending again but the order moved on.
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { status: "expired" }),
    );
    const again = await t.run((ctx) =>
      ctx.db.insert("deliveries", {
        orderId,
        originalKey: "a",
        previewKey: "b",
        version: 2,
        contentType: "video/mp4",
        sizeBytes: 1,
        durationSeconds: 1,
        status: "pending",
        createdAt: Date.now(),
      }),
    );
    await expect(
      creator.mutation(setPreview, { deliveryId: again, ...preview }),
    ).rejects.toThrow("This order is not waiting for a video.");
  });

  test("removeStalePending drops old pending rows and deletes both files", async () => {
    const { t, rows, orderId, file } = await setup();
    const add = (
      status: "pending" | "ready",
      createdAt: number,
      name: string,
    ) =>
      t.run((ctx) =>
        ctx.db.insert("deliveries", {
          orderId,
          originalKey: `${name}/original.mp4`,
          previewKey: `${name}/preview.webm`,
          version: 1,
          contentType: "video/mp4",
          sizeBytes: file.sizeBytes,
          durationSeconds: file.durationSeconds,
          status,
          createdAt,
        }),
      );
    const old = Date.now() - (DELIVERY_PENDING_MAX_AGE_SECONDS + 60) * 1000;
    await add("pending", old, "old");
    const keptReady = await add("ready", old, "ready");
    const keptNew = await add("pending", Date.now(), "new");

    await t.mutation(internal.deliveries.removeStalePending, {});

    expect((await rows()).map((row) => row._id).sort()).toEqual(
      [keptReady, keptNew].sort(),
    );
    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.map((job) => job.args[0].key).sort()).toEqual([
      "old/original.mp4",
      "old/preview.webm",
    ]);
  });

  test("cancelPending removes the caller's pending row and deletes its files", async () => {
    const { t, addUser, brand, creator, rows, file, preview } = await setup();
    const other = await asUser(t, await addUser("creator"));
    const { deliveryId, key } = await creator.mutation(
      internal.deliveries.insertPending,
      file,
    );
    const { previewKey } = await creator.mutation(
      internal.deliveries.setPreview,
      { deliveryId, ...preview },
    );
    const cancel = internal.deliveries.cancelPending;

    await expect(brand.mutation(cancel, { deliveryId })).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(cancel, { deliveryId })).rejects.toThrow(
      "Upload not found.",
    );
    expect(await rows()).toHaveLength(1);

    await creator.mutation(cancel, { deliveryId });

    expect(await rows()).toEqual([]);
    const jobs = await t.run((ctx) =>
      ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(jobs.map((job) => job.args[0].key).sort()).toEqual(
      [key, key, previewKey, previewKey].sort(),
    );
    await expect(creator.mutation(cancel, { deliveryId })).rejects.toThrow(
      "Upload not found.",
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
    const other = await asUser(t, await addUser("creator"));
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
      // Back to in_progress by hand, skipping the review.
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
      feedback: null,
    });
    for (const caller of [brand, creator]) {
      expect(await caller.query(list, { orderId })).toStrictEqual({
        canDownload: false,
        // The order was put back to in_progress, where brands see nothing.
        canWatch: caller === creator,
        autoApproveAt: expect.any(Number),
        revisionsUsed: 0,
        maxFreeRevisions: MAX_FREE_REVISIONS,
        versions: [version(2, "Second cut"), version(1, "First cut")],
      });
    }

    const otherBrand = await asUser(t, await addUser("brand"));
    const otherCreator = await asUser(t, await addUser("creator"));
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(list, { orderId })).toBeNull();
    }
    expect(await brand.query(list, { orderId: "bad-id" })).toBeNull();
  });
});

describe("deliveryAccess", () => {
  test.each([
    ["in_progress", "post_on_page", null],
    ["cancelled", "post_on_page", null],
    ["draft_submitted", "post_on_page", "preview"],
    ["disputed", "post_on_page", "preview"],
    ["live_period", "post_on_page", "preview"],
    ["paid_out", "deliver_to_brand", "original"],
    ["completed", "both", "original"],
    // More cells of the section 6 table.
    ["delivered", "deliver_to_brand", "preview"],
    ["revision_requested", "both", "preview"],
    ["draft_approved", "both", "preview"],
    ["approved", "deliver_to_brand", "original"],
    ["completed", "post_on_page", "preview"],
    ["removed_early", "post_on_page", null],
  ] as const)("brand at %s (%s) gets %s", (status, orderType, file) => {
    const order = { status, orderType };

    expect(deliveryAccess(order, "brand")).toBe(file);
    expect(deliveryAccess(order, "creator")).toBe("original");
    expect(deliveryAccess(order, "admin")).toBe("original");
  });
});

describe("reviews", () => {
  test("approve takes only the brand's own submitted draft", async () => {
    const { t, addUser, addOrder, brand, creator } = await setup();
    const orderId = await addOrder({ status: "draft_submitted" });
    const approved = await addOrder({ status: "draft_approved" });
    const other = await asUser(t, await addUser("brand"));
    const { approve } = api.deliveries;

    await expect(creator.mutation(approve, { orderId })).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(approve, { orderId })).rejects.toThrow(
      "Order not found.",
    );
    await expect(
      brand.mutation(approve, { orderId: approved }),
    ).rejects.toThrow("This draft is not waiting for your review.");

    await brand.mutation(approve, { orderId });

    await t.run(async (ctx) => {
      const order = await ctx.db.get("orders", orderId);
      expect(order?.status).toBe("draft_approved");
      expect(await ctx.db.query("orderEvents").collect()).toMatchObject([
        { orderId, from: "draft_submitted", to: "draft_approved" },
      ]);
    });
  });

  test("openDispute saves the reason and where the order was", async () => {
    const setUp = await setup();
    const { t, addUser, addOrder, brand, brandId, creator } = setUp;
    const orderId = await addOrder({ status: "draft_submitted" });
    const other = await asUser(t, await addUser("brand"));
    const { openDispute } = api.deliveries;
    const args = { orderId, reason: " Wrong product " };
    const disputes = () => t.run((ctx) => ctx.db.query("disputes").collect());

    await expect(creator.mutation(openDispute, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(openDispute, args)).rejects.toThrow(
      "Order not found.",
    );
    const rejected = [
      [{ reason: "   " }, "Write the reason for the dispute."],
      [{ reason: "a".repeat(1001) }, "1000 characters or fewer"],
      // The default order is still in_progress.
      [{ orderId: setUp.orderId }, "can't move from in_progress to disputed"],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(
        brand.mutation(openDispute, { ...args, ...change }),
      ).rejects.toThrow(message);
    }
    expect(await disputes()).toEqual([]);

    await brand.mutation(openDispute, args);

    expect(await disputes()).toMatchObject([
      {
        orderId,
        openedBy: brandId,
        fromStatus: "draft_submitted",
        reason: "Wrong product",
        status: "open",
      },
    ]);
    const order = await t.run((ctx) => ctx.db.get("orders", orderId));
    expect(order?.status).toBe("disputed");
  });

  test("disputeForOrder shows the newest dispute to the parties only", async () => {
    const { t, addUser, addOrder, brand, brandId, creator } = await setup();
    const orderId = await addOrder({ status: "draft_submitted" });
    const query = api.deliveries.disputeForOrder;
    expect(await brand.query(query, { orderId })).toBeNull();

    await t.run((ctx) =>
      ctx.db.insert("disputes", {
        orderId,
        openedBy: brandId,
        fromStatus: "delivered",
        reason: "Older",
        status: "resolved",
        createdAt: Date.now(),
      }),
    );
    await brand.mutation(api.deliveries.openDispute, {
      orderId,
      reason: "Newer",
    });

    for (const caller of [brand, creator]) {
      expect(await caller.query(query, { orderId })).toStrictEqual({
        reason: "Newer",
        status: "open",
        createdAt: expect.any(Number),
      });
    }
    const otherBrand = await asUser(t, await addUser("brand"));
    const otherCreator = await asUser(t, await addUser("creator"));
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(query, { orderId })).toBeNull();
    }
    expect(await brand.query(query, { orderId: "bad-id" })).toBeNull();
  });

  // Only refusals: signing a URL needs R2 credentials.
  test("getPlaybackUrl refuses outsiders and unsent versions", async () => {
    const { t, addUser, brand, creator, orderId, file } = await setup();
    const { insertPending, submit } = internal.deliveries;
    const { deliveryId } = await creator.mutation(insertPending, file);
    const play = (caller: typeof creator | typeof t) =>
      expect(
        caller.action(api.deliveryActions.getPlaybackUrl, { deliveryId }),
      ).rejects.toThrow("This video is not available.");

    await play(creator);
    await creator.mutation(submit, { deliveryId });

    await play(t);
    await play(await asUser(t, await addUser("brand")));
    await play(await asUser(t, await addUser("creator")));
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, { status: "cancelled" }),
    );
    await play(brand);
  });
});

describe("revisions", () => {
  test.each([
    ["post_on_page", "draft_submitted"],
    ["deliver_to_brand", "delivered"],
  ] as const)(
    "a %s order goes from %s to a second version and back",
    async (orderType, sent) => {
      const { t, addOrder, brand, creator, file } = await setup();
      const orderId = await addOrder({ orderType });
      const order = () => t.run((ctx) => ctx.db.get("orders", orderId));
      const send = async () => {
        const { deliveryId } = await creator.mutation(
          internal.deliveries.insertPending,
          { ...file, orderId },
        );
        await creator.mutation(internal.deliveries.submit, { deliveryId });
        return deliveryId;
      };
      const first = await send();

      await brand.mutation(api.deliveries.requestChanges, {
        orderId,
        feedback: " Show the bottle ",
      });

      expect(await order()).toMatchObject({
        status: "revision_requested",
        revisionsUsed: 1,
      });
      expect(
        await t.run((ctx) => ctx.db.query("revisions").collect()),
      ).toMatchObject([
        { orderId, deliveryId: first, feedback: "Show the bottle" },
      ]);

      await send();

      expect((await order())?.status).toBe(sent);
      expect(
        await creator.query(api.deliveries.listForOrder, { orderId }),
      ).toMatchObject({
        revisionsUsed: 1,
        versions: [
          { version: 2, feedback: null },
          { version: 1, feedback: "Show the bottle" },
        ],
      });
    },
  );

  test("change requests work up to MAX_FREE_REVISIONS, and the next is rejected", async () => {
    const { t, addOrder, brand, creator, file } = await setup();
    const orderId = await addOrder({ orderType: "post_on_page" });
    const send = async () => {
      const { deliveryId } = await creator.mutation(
        internal.deliveries.insertPending,
        { ...file, orderId },
      );
      await creator.mutation(internal.deliveries.submit, { deliveryId });
    };
    const ask = () =>
      brand.mutation(api.deliveries.requestChanges, {
        orderId,
        feedback: "Show the bottle",
      });

    for (let round = 1; round <= MAX_FREE_REVISIONS; round++) {
      await send();
      await ask();
      expect(await t.run((ctx) => ctx.db.get("orders", orderId))).toMatchObject(
        { status: "revision_requested", revisionsUsed: round },
      );
    }
    await send();

    await expect(ask()).rejects.toThrow("You've used all free revisions.");
    expect(await t.run((ctx) => ctx.db.get("orders", orderId))).toMatchObject({
      status: "draft_submitted",
      revisionsUsed: MAX_FREE_REVISIONS,
    });
  });

  test("requestChanges stops at the free limit with a helpful message", async () => {
    const { t, addOrder, brand } = await setup();
    const orderId = await addOrder({
      status: "draft_submitted",
      revisionsUsed: MAX_FREE_REVISIONS,
    });

    await expect(
      brand.mutation(api.deliveries.requestChanges, {
        orderId,
        feedback: "Again",
      }),
    ).rejects.toThrow(
      "You've used all free revisions. Approve the video, or open a dispute if it doesn't follow the brief.",
    );

    expect(await t.run((ctx) => ctx.db.get("orders", orderId))).toMatchObject({
      status: "draft_submitted",
      revisionsUsed: MAX_FREE_REVISIONS,
    });
    expect(await t.run((ctx) => ctx.db.query("revisions").collect())).toEqual(
      [],
    );
  });

  test("requestChanges rejects bad feedback, callers and statuses", async () => {
    const { t, addUser, addOrder, brand, creator } = await setup();
    const orderId = await addOrder({ status: "draft_submitted" });
    const approved = await addOrder({ status: "draft_approved" });
    const other = await asUser(t, await addUser("brand"));
    const { requestChanges } = api.deliveries;
    const args = { orderId, feedback: "Show the bottle" };

    await expect(creator.mutation(requestChanges, args)).rejects.toThrow(
      "You do not have permission to do that.",
    );
    await expect(other.mutation(requestChanges, args)).rejects.toThrow(
      "Order not found.",
    );
    const rejected = [
      [{ feedback: "  " }, "Write what should change."],
      [{ feedback: "a".repeat(1001) }, "1000 characters or fewer"],
      [{ orderId: approved }, "This video is not waiting for your review."],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(
        brand.mutation(requestChanges, { ...args, ...change }),
      ).rejects.toThrow(message);
    }
    expect(await t.run((ctx) => ctx.db.query("revisions").collect())).toEqual(
      [],
    );
  });
});

describe("payout and download", () => {
  test("approving a delivered video pays the creator at once", async () => {
    const { t, addOrder, brand } = await setup();
    const orderId = await addOrder({
      orderType: "deliver_to_brand",
      status: "delivered",
      price: 999,
    });
    await t.run((ctx) =>
      ctx.db.insert("ledgerEntries", {
        orderId,
        type: "hold",
        amount: 999,
        createdAt: Date.now(),
      }),
    );

    await brand.mutation(api.deliveries.approve, { orderId });

    await t.run(async (ctx) => {
      expect((await ctx.db.get("orders", orderId))?.status).toBe("paid_out");
      const entries = await ctx.db.query("ledgerEntries").collect();
      expect(entries.map(({ type, amount }) => [type, amount])).toEqual([
        ["hold", 999],
        ["release", 799],
        ["fee", 200],
      ]);
      expect(await ctx.db.query("orderEvents").collect()).toMatchObject([
        { from: "delivered", to: "approved", actor: "brand" },
        { from: "approved", to: "paid_out", actor: "system" },
      ]);
    });
  });

  test.each([
    ["deliver_to_brand", "paid_out", true],
    ["deliver_to_brand", "delivered", false],
    ["post_on_page", "completed", false],
    ["both", "completed", true],
  ] as const)(
    "a %s order at %s lets the brand download: %s",
    async (orderType, status, expected) => {
      const { addOrder, brand, creator } = await setup();
      const orderId = await addOrder({ orderType, status });
      const list = api.deliveries.listForOrder;

      expect(await brand.query(list, { orderId })).toMatchObject({
        canDownload: expected,
      });
      expect(await creator.query(list, { orderId })).toMatchObject({
        canDownload: false,
      });
    },
  );

  test("the download is the newest original, named after the brief", async () => {
    const { t, addUser, brand, creator, orderId, file } = await setup();
    const { insertPending, submit, getForDownload } = internal.deliveries;
    const send = async () => {
      await t.run((ctx) =>
        ctx.db.patch("orders", orderId, { status: "in_progress" }),
      );
      const { deliveryId, key } = await creator.mutation(insertPending, file);
      await creator.mutation(submit, { deliveryId });
      return key;
    };
    await send();
    const key = await send();

    expect(await brand.query(getForDownload, { orderId })).toBeNull();
    await t.run((ctx) =>
      ctx.db.patch("orders", orderId, {
        orderType: "deliver_to_brand",
        status: "paid_out",
      }),
    );

    expect(await brand.query(getForDownload, { orderId })).toEqual({
      key,
      name: "face-wash-review-v2.mp4",
    });
    await expect(creator.query(getForDownload, { orderId })).rejects.toThrow(
      "You do not have permission to do that.",
    );
    const other = await asUser(t, await addUser("brand"));
    await expect(other.query(getForDownload, { orderId })).rejects.toThrow(
      "Order not found.",
    );

    // A title with no Latin letters or digits.
    await t.run(async (ctx) => {
      const order = (await ctx.db.get("orders", orderId))!;
      await ctx.db.patch("briefs", order.briefId, { title: "ফেস ওয়াশ" });
    });
    expect(await brand.query(getForDownload, { orderId })).toMatchObject({
      name: "video-v2.mp4",
    });
  });
});

test("a brand loses the video once a post is removed early", async () => {
  const { addOrder, brand, creator } = await setup();
  const orderId = await addOrder({ status: "removed_early" });
  const list = api.deliveries.listForOrder;

  expect(await brand.query(list, { orderId })).toMatchObject({
    canWatch: false,
  });
  expect(await creator.query(list, { orderId })).toMatchObject({
    canWatch: true,
  });
});
