/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { PAYOUT_DUE_DAYS, PAYOUT_NOTE_MAX } from "./lib/config";
import schema from "./schema";
import { asUser } from "./test/identity";

const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.{test,d}.ts"]);

const DAY_MS = 24 * 60 * 60 * 1000;

async function setup() {
  const t = convexTest(schema, modules);
  const addUser = (role: "admin" | "brand" | "creator") =>
    t.run((ctx) => ctx.db.insert("users", { role }));
  const adminId = await addUser("admin");
  const brandId = await addUser("brand");
  const creatorId = await addUser("creator");
  await t.run((ctx) =>
    ctx.db.insert("creatorProfiles", {
      userId: creatorId,
      displayName: "Rima",
      bio: "",
      categories: ["beauty"],
      pricePerVideo: 1000,
      socialAccounts: [],
      approvedByAdmin: true,
      payoutMethod: "bkash",
      payoutNumber: "01712345678",
    }),
  );
  const briefId = await t.run((ctx) =>
    ctx.db.insert("briefs", {
      brandId,
      title: "Face wash review",
      product: "Face wash",
      goals: "Show daily use.",
      tone: "Friendly",
      requirements: "Show the bottle.",
      referenceLinks: [],
      deadline: Date.now(),
      productType: "none",
    }),
  );
  /** A creator's order that has released `amount` to the creator. */
  const addRelease = (amount: number) =>
    t.run(async (ctx) => {
      const orderId = await ctx.db.insert("orders", {
        briefId,
        brandId,
        creatorId,
        orderType: "post_on_page",
        price: 2000,
        platformFee: 400,
        status: "live_period",
        revisionsUsed: 0,
      });
      await ctx.db.insert("ledgerEntries", {
        orderId,
        type: "hold",
        amount: 2000,
        createdAt: Date.now(),
      });
      await ctx.db.insert("ledgerEntries", {
        orderId,
        type: "release",
        amount,
        createdAt: Date.now(),
      });
    });
  const as = (userId: Id<"users">) => asUser(t, userId);

  return {
    t,
    addRelease,
    admin: await as(adminId),
    brand: await as(brandId),
    creator: await as(creatorId),
    adminId,
    creatorId,
    notifications: () =>
      t.run((ctx) =>
        ctx.db
          .query("notifications")
          .withIndex("by_user", (q) => q.eq("userId", creatorId))
          .collect(),
      ),
    withdrawals: () => t.run((ctx) => ctx.db.query("withdrawals").collect()),
  };
}

describe("payouts", () => {
  test("a request is listed for the admin, then marked paid", async () => {
    const { addRelease, admin, adminId, creator, notifications, withdrawals } =
      await setup();

    await addRelease(1200);
    expect(await creator.mutation(api.wallet.withdraw, {})).toBe(1200);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 0,
      withdrawals: [{ amount: 1200, status: "requested" }],
    });

    const list = await admin.query(api.payouts.listRequested, {});
    expect(list).toMatchObject([
      {
        creatorName: "Rima",
        method: "bkash",
        number: "01712345678",
        amount: 1200,
        overdue: false,
      },
    ]);

    await admin.mutation(api.payouts.markPaid, {
      withdrawalId: list![0]._id,
      reference: " 9AB3CD7EF1 ",
    });

    expect(await withdrawals()).toMatchObject([
      { status: "paid", paidBy: adminId, reference: "9AB3CD7EF1" },
    ]);
    expect(await admin.query(api.payouts.listRequested, {})).toEqual([]);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 0,
      withdrawals: [{ amount: 1200, status: "paid", reference: "9AB3CD7EF1" }],
    });
    expect(await notifications()).toMatchObject([
      { kind: "payout", outcome: "paid" },
    ]);
  });

  test("a rejected request returns its amount to the balance", async () => {
    const { addRelease, admin, creator, notifications, withdrawals } =
      await setup();

    await addRelease(1500);
    await creator.mutation(api.wallet.withdraw, {});
    const [row] = await withdrawals();

    await expect(
      admin.mutation(api.payouts.reject, {
        withdrawalId: row._id,
        note: "x".repeat(PAYOUT_NOTE_MAX + 1),
      }),
    ).rejects.toThrow(`Write a note of 1 to ${PAYOUT_NOTE_MAX} characters.`);
    await admin.mutation(api.payouts.reject, {
      withdrawalId: row._id,
      note: "Number did not match the name.",
    });

    const wallet = await creator.query(api.wallet.getMine, {});
    expect(wallet).toMatchObject({
      balance: 1500,
      canWithdraw: true,
      withdrawals: [
        {
          status: "rejected",
          rejectNote: "Number did not match the name.",
        },
      ],
    });
    expect(wallet?.withdrawals[0].reference).toBeUndefined();
    expect(await notifications()).toMatchObject([
      { kind: "payout", outcome: "rejected" },
    ]);

    // The returned amount can be requested again.
    expect(await creator.mutation(api.wallet.withdraw, {})).toBe(1500);
  });

  test("a second open request is refused", async () => {
    const { addRelease, creator, withdrawals } = await setup();

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    await addRelease(1000);

    await expect(creator.mutation(api.wallet.withdraw, {})).rejects.toThrow(
      "You already have a withdrawal waiting to be paid.",
    );
    expect(await withdrawals()).toHaveLength(1);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 1000,
    });
  });

  test("non-admins are refused and get null", async () => {
    const { addRelease, brand, creator, withdrawals } = await setup();

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const [row] = await withdrawals();

    for (const caller of [creator, brand]) {
      expect(await caller.query(api.payouts.listRequested, {})).toBeNull();
      await expect(
        caller.mutation(api.payouts.markPaid, {
          withdrawalId: row._id,
          reference: "9AB3CD7EF1",
        }),
      ).rejects.toThrow("You do not have permission to do that.");
      await expect(
        caller.mutation(api.payouts.reject, {
          withdrawalId: row._id,
          note: "No.",
        }),
      ).rejects.toThrow("You do not have permission to do that.");
    }
    expect(await withdrawals()).toMatchObject([{ status: "requested" }]);
  });

  test("markPaid on a paid row is refused", async () => {
    const { addRelease, admin, creator, withdrawals } = await setup();

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const [row] = await withdrawals();
    await admin.mutation(api.payouts.markPaid, {
      withdrawalId: row._id,
      reference: "AAAA1111",
    });

    await expect(
      admin.mutation(api.payouts.markPaid, {
        withdrawalId: row._id,
        reference: "BBBB2222",
      }),
    ).rejects.toThrow("This withdrawal is no longer waiting to be paid.");
    await expect(
      admin.mutation(api.payouts.reject, {
        withdrawalId: row._id,
        note: "Too late.",
      }),
    ).rejects.toThrow("This withdrawal is no longer waiting to be paid.");
    expect(await withdrawals()).toMatchObject([
      { status: "paid", reference: "AAAA1111" },
    ]);
  });

  test("a repeated markPaid with the same reference is a no-op", async () => {
    const { t, addRelease, admin, creator, notifications, withdrawals } =
      await setup();
    const ledger = () =>
      t.run((ctx) => ctx.db.query("ledgerEntries").collect());

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const [row] = await withdrawals();
    const ledgerBefore = await ledger();

    await admin.mutation(api.payouts.markPaid, {
      withdrawalId: row._id,
      reference: "9ab3cd7ef1",
    });
    const [paid] = await withdrawals();

    for (const reference of ["9AB3CD7EF1", " 9ab3CD7ef1 "]) {
      await expect(
        admin.mutation(api.payouts.markPaid, {
          withdrawalId: row._id,
          reference,
        }),
      ).resolves.toBeNull();
    }

    expect(await withdrawals()).toEqual([paid]);
    expect(paid).toMatchObject({ status: "paid", reference: "9AB3CD7EF1" });
    expect(await notifications()).toHaveLength(1);
    expect(await ledger()).toEqual(ledgerBefore);
    expect(await creator.query(api.wallet.getMine, {})).toMatchObject({
      balance: 0,
    });
  });

  test("a reference already on another withdrawal is refused", async () => {
    const { addRelease, admin, creator, notifications, withdrawals } =
      await setup();

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const [first] = await withdrawals();
    await admin.mutation(api.payouts.markPaid, {
      withdrawalId: first._id,
      reference: "AAAA1111",
    });

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const second = (await withdrawals()).find((w) => w._id !== first._id)!;

    await expect(
      admin.mutation(api.payouts.markPaid, {
        withdrawalId: second._id,
        reference: "aaaa1111",
      }),
    ).rejects.toThrow(
      "This transaction ID is already recorded on another payout.",
    );
    expect(await withdrawals()).toMatchObject([
      { status: "paid", reference: "AAAA1111" },
      { status: "requested" },
    ]);
    expect(await notifications()).toHaveLength(1);
  });

  test("a bad reference is refused", async () => {
    const { addRelease, admin, creator, withdrawals } = await setup();

    await addRelease(1000);
    await creator.mutation(api.wallet.withdraw, {});
    const [row] = await withdrawals();

    for (const reference of ["abc", "TX-12345", "A".repeat(41), ""]) {
      await expect(
        admin.mutation(api.payouts.markPaid, {
          withdrawalId: row._id,
          reference,
        }),
      ).rejects.toThrow("Enter the transaction ID");
    }
    expect(await withdrawals()).toMatchObject([{ status: "requested" }]);
  });

  test("requests older than PAYOUT_DUE_DAYS are flagged overdue", async () => {
    const { t, admin, creatorId } = await setup();

    await t.run(async (ctx) => {
      for (const ageDays of [PAYOUT_DUE_DAYS + 1, 1]) {
        await ctx.db.insert("withdrawals", {
          creatorId,
          amount: 1000 + ageDays,
          status: "requested",
          createdAt: Date.now() - ageDays * DAY_MS,
          payoutMethod: "nagad",
          payoutNumber: "01812345678",
        });
      }
    });

    expect(await admin.query(api.payouts.listRequested, {})).toMatchObject([
      { amount: 1000 + PAYOUT_DUE_DAYS + 1, overdue: true },
      { amount: 1001, overdue: false },
    ]);
  });
});
