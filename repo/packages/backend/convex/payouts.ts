import { ConvexError, v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { getAuthUserId } from "./lib/auth";
import { PAYOUT_DUE_DAYS, PAYOUT_NOTE_MAX } from "./lib/config";
import { notify } from "./lib/notify";
import { requireRole } from "./lib/roles";

const DAY_MS = 24 * 60 * 60 * 1000;
// A bKash, Nagad or Rocket transaction ID.
const REFERENCE_PATTERN = /^[A-Za-z0-9]{4,40}$/;

/**
 * Open withdrawal requests for an admin to pay by hand, oldest first, with
 * the creator's name and full payout number. `overdue` marks requests older
 * than `PAYOUT_DUE_DAYS`. Null for anyone but an admin.
 */
export const listRequested = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);

    if (user?.role !== "admin") {
      return null;
    }

    const rows = await ctx.db
      .query("withdrawals")
      .withIndex("by_status", (q) => q.eq("status", "requested"))
      .order("asc")
      .collect();
    const dueBefore = Date.now() - PAYOUT_DUE_DAYS * DAY_MS;

    return Promise.all(
      rows.map(async (row) => {
        const profile = await ctx.db
          .query("creatorProfiles")
          .withIndex("by_user", (q) => q.eq("userId", row.creatorId))
          .unique();

        return {
          _id: row._id,
          creatorName: profile?.displayName ?? null,
          method: row.payoutMethod ?? null,
          number: row.payoutNumber ?? null,
          amount: row.amount,
          createdAt: row.createdAt,
          overdue: row.createdAt < dueBefore,
        };
      }),
    );
  },
});

async function requestedWithdrawal(
  ctx: MutationCtx,
  withdrawalId: Id<"withdrawals">,
) {
  const row = await ctx.db.get("withdrawals", withdrawalId);

  if (row === null) {
    throw new ConvexError("Withdrawal not found.");
  }

  if (row.status !== "requested") {
    throw new ConvexError("This withdrawal is no longer waiting to be paid.");
  }

  return row;
}

/**
 * Records that an admin paid a requested withdrawal by hand. The transaction
 * ID is the idempotency key (W.4): a repeat with the same ID is a no-op, and
 * an ID already on another withdrawal is refused.
 */
export const markPaid = mutation({
  args: { withdrawalId: v.id("withdrawals"), reference: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireRole(ctx, ["admin"]);
    const reference = args.reference.trim().toUpperCase();

    if (!REFERENCE_PATTERN.test(reference)) {
      throw new ConvexError(
        "Enter the transaction ID: 4 to 40 letters and digits.",
      );
    }

    const existing = await ctx.db.get("withdrawals", args.withdrawalId);

    // A retry or double click after this exact payout was recorded.
    if (existing?.status === "paid" && existing.reference === reference) {
      return null;
    }

    const row = await requestedWithdrawal(ctx, args.withdrawalId);
    const sameReference = await ctx.db
      .query("withdrawals")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .first();

    if (sameReference !== null) {
      throw new ConvexError(
        "This transaction ID is already recorded on another payout.",
      );
    }

    await ctx.db.patch(row._id, {
      status: "paid",
      paidAt: Date.now(),
      paidBy: admin._id,
      reference,
    });
    await notify(ctx, row.creatorId, { kind: "payout", outcome: "paid" });
    return null;
  },
});

/** Rejects a requested withdrawal; its amount returns to the balance. */
export const reject = mutation({
  args: { withdrawalId: v.id("withdrawals"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireRole(ctx, ["admin"]);
    const note = args.note.trim();

    if (note.length === 0 || note.length > PAYOUT_NOTE_MAX) {
      throw new ConvexError(
        `Write a note of 1 to ${PAYOUT_NOTE_MAX} characters.`,
      );
    }

    const row = await requestedWithdrawal(ctx, args.withdrawalId);

    await ctx.db.patch(row._id, {
      status: "rejected",
      rejectedAt: Date.now(),
      rejectNote: note,
    });
    await notify(ctx, row.creatorId, { kind: "payout", outcome: "rejected" });
    return null;
  },
});
