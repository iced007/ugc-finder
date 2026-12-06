import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export type LedgerType = Doc<"ledgerEntries">["type"];

/** Sums an order's ledger entries. `remaining` is what is still held. */
export async function ledgerTotals(ctx: QueryCtx, orderId: Id<"orders">) {
  const entries = await ctx.db
    .query("ledgerEntries")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .collect();
  const sum = (type: LedgerType) =>
    entries
      .filter((entry) => entry.type === type)
      .reduce((total, entry) => total + entry.amount, 0);

  const held = sum("hold");
  const released = sum("release");
  const fees = sum("fee");
  const refunded = sum("refund");

  return {
    held,
    released,
    fees,
    refunded,
    remaining: held - released - fees - refunded,
  };
}

/**
 * Writes one ledger entry. Skips a zero amount. Throws on a second `hold` or
 * on any entry that would take more than the order still holds.
 */
export async function addEntry(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  type: LedgerType,
  amount: number,
) {
  if (amount === 0) {
    return;
  }

  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("Ledger amounts must be whole taka.");
  }

  const totals = await ledgerTotals(ctx, orderId);

  if (type === "hold") {
    // Zero amounts are never written, so any hold makes `held` positive.
    if (totals.held > 0) {
      throw new ConvexError("This order already has a hold.");
    }
  } else if (amount > totals.remaining) {
    throw new Error("This entry is more than the order still holds.");
  }

  await ctx.db.insert("ledgerEntries", {
    orderId,
    type,
    amount,
    createdAt: Date.now(),
  });
}
