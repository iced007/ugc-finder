/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { MAX_NOTES_PER_ORDER } from "./lib/config";
import schema from "./schema";

// Convex Auth is a component convex-test does not load; see creatorProfiles.test.ts.
vi.mock("@convex-dev/auth/server", () => ({
  getAuthUserId: async (ctx: {
    auth: { getUserIdentity: () => Promise<{ subject: string } | null> };
  }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
}));

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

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
  const addOrder = (status: Doc<"orders">["status"] = "in_progress") =>
    t.run((ctx) =>
      ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 1000,
        platformFee: 200,
        status,
        revisionsUsed: 0,
      }),
    );

  return {
    t,
    addUser,
    addOrder,
    orderId: await addOrder(),
    brandId,
    brand: t.withIdentity({ subject: brandId }),
    creator: t.withIdentity({ subject: creatorId }),
  };
}

describe("order notes", () => {
  test("both sides send notes and see whose each one is", async () => {
    const { brand, creator, orderId } = await setup();
    const { send, listForOrder } = api.messages;

    await brand.mutation(send, { orderId, body: " Use daylight. " });
    await creator.mutation(send, { orderId, body: "Sure.\nTomorrow." });

    const note = (body: string, side: string, fromMe: boolean) => ({
      _id: expect.any(String),
      createdAt: expect.any(Number),
      body,
      side,
      fromMe,
    });
    expect(await brand.query(listForOrder, { orderId })).toStrictEqual({
      open: true,
      notes: [
        note("Use daylight.", "brand", true),
        note("Sure.\nTomorrow.", "creator", false),
      ],
    });
    expect(await creator.query(listForOrder, { orderId })).toMatchObject({
      notes: [{ fromMe: false }, { fromMe: true }],
    });
  });

  test("send rejects outsiders, bad bodies and closed orders", async () => {
    const { t, addUser, addOrder, brand, orderId } = await setup();
    const other = t.withIdentity({ subject: await addUser("brand") });
    const { send } = api.messages;
    const args = { orderId, body: "Hello" };

    await expect(other.mutation(send, args)).rejects.toThrow(
      "Order not found.",
    );
    await expect(t.mutation(send, args)).rejects.toThrow(
      "You must be signed in to do that.",
    );
    const rejected = [
      [{ body: "  " }, "Write a note first."],
      [{ body: "a".repeat(1001) }, "1000 characters or fewer"],
      [{ orderId: await addOrder("cancelled") }, "This order is closed."],
      [{ orderId: await addOrder("draft") }, "once the order is sent"],
    ] as const;
    for (const [change, message] of rejected) {
      await expect(
        brand.mutation(send, { ...args, ...change }),
      ).rejects.toThrow(message);
    }

    expect(await t.run((ctx) => ctx.db.query("messages").collect())).toEqual(
      [],
    );
  });

  test("an order stops at the note limit", async () => {
    const { t, brand, brandId, orderId } = await setup();
    await t.run(async (ctx) => {
      for (let n = 1; n < MAX_NOTES_PER_ORDER; n++) {
        await ctx.db.insert("messages", {
          orderId,
          senderId: brandId,
          body: `Note ${n}`,
          createdAt: Date.now(),
        });
      }
    });
    const send = () =>
      brand.mutation(api.messages.send, { orderId, body: "One more" });

    await send();
    await expect(send()).rejects.toThrow("limit of 200 notes");
  });

  test("listForOrder is read-only once closed, and private", async () => {
    const { t, addUser, addOrder, brand, creator, orderId } = await setup();
    const { listForOrder } = api.messages;

    for (const status of ["completed", "draft"] as const) {
      const closed = await addOrder(status);
      expect(await creator.query(listForOrder, { orderId: closed })).toEqual({
        open: false,
        notes: [],
      });
    }
    const otherBrand = t.withIdentity({ subject: await addUser("brand") });
    const otherCreator = t.withIdentity({ subject: await addUser("creator") });
    for (const caller of [t, otherBrand, otherCreator]) {
      expect(await caller.query(listForOrder, { orderId })).toBeNull();
    }
    expect(await brand.query(listForOrder, { orderId: "bad-id" })).toBeNull();
  });
});
