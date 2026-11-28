import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import type { Role } from "./lib/roles";

export type OrderStatus = Doc<"orders">["status"];

const TRANSITIONS: { from: OrderStatus; to: OrderStatus; role: Role }[] = [
  { from: "draft", to: "awaiting_payment", role: "brand" },
];

const CLOSED_STATUSES: readonly OrderStatus[] = [
  "cancelled",
  "declined",
  "expired",
  "refunded",
  "completed",
  "paid_out",
  "removed_early",
];

export function isOpenStatus(status: OrderStatus) {
  return !CLOSED_STATUSES.includes(status);
}

/**
 * The only way to change an order's status. Callers check that the user may
 * act on this order. Task 4.2 adds the other transitions.
 */
export async function transition(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  to: OrderStatus,
  role: Role,
) {
  const order = await ctx.db.get("orders", orderId);

  if (order === null) {
    throw new Error("Order not found.");
  }

  const allowed = TRANSITIONS.some(
    (t) => t.from === order.status && t.to === to && t.role === role,
  );

  if (!allowed) {
    throw new Error(`This order can't move from ${order.status} to ${to}.`);
  }

  await ctx.db.patch("orders", orderId, { status: to });
}
