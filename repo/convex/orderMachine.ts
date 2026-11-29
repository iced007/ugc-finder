import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { MAX_FREE_REVISIONS } from "./lib/config";
import type { Role } from "./lib/roles";

export type OrderStatus = Doc<"orders">["status"];

export type OrderActor = Role | "system";

type Transition = {
  from: OrderStatus;
  to: OrderStatus;
  actors: readonly OrderActor[];
  orderTypes?: readonly Doc<"orders">["orderType"][];
  productTypes?: readonly Doc<"briefs">["productType"][];
};

const POSTED_TYPES = ["post_on_page", "both"] as const;
const DELIVERED_TYPES = ["deliver_to_brand"] as const;

// tech-stack.md section 7. "system" is its "auto".
// prettier-ignore
const TRANSITIONS: readonly Transition[] = [
  { from: "draft", to: "awaiting_payment", actors: ["brand"] },
  { from: "draft", to: "cancelled", actors: ["brand"] },
  { from: "awaiting_payment", to: "cancelled", actors: ["brand"] },
  { from: "awaiting_payment", to: "paid_in_escrow", actors: ["brand"] },
  { from: "paid_in_escrow", to: "in_progress", actors: ["creator"], productTypes: ["none", "reimbursed"] },
  { from: "paid_in_escrow", to: "awaiting_shipment", actors: ["creator"], productTypes: ["keep", "return_required"] },
  { from: "paid_in_escrow", to: "declined", actors: ["creator"] },
  { from: "paid_in_escrow", to: "expired", actors: ["system"] },
  { from: "awaiting_shipment", to: "shipped", actors: ["brand"] },
  { from: "awaiting_shipment", to: "cancelled", actors: ["brand"] },
  { from: "shipped", to: "received", actors: ["creator"] },
  { from: "received", to: "in_progress", actors: ["system"] },
  { from: "in_progress", to: "expired", actors: ["system"] },
  { from: "in_progress", to: "draft_submitted", actors: ["creator"], orderTypes: POSTED_TYPES },
  { from: "in_progress", to: "delivered", actors: ["creator"], orderTypes: DELIVERED_TYPES },
  { from: "draft_submitted", to: "revision_requested", actors: ["brand"] },
  { from: "delivered", to: "revision_requested", actors: ["brand"] },
  { from: "revision_requested", to: "draft_submitted", actors: ["creator"], orderTypes: POSTED_TYPES },
  { from: "revision_requested", to: "delivered", actors: ["creator"], orderTypes: DELIVERED_TYPES },
  { from: "draft_submitted", to: "disputed", actors: ["brand"] },
  { from: "delivered", to: "disputed", actors: ["brand"] },
  { from: "revision_requested", to: "disputed", actors: ["brand"] },
  { from: "draft_submitted", to: "draft_approved", actors: ["brand", "system"] },
  { from: "draft_approved", to: "posted", actors: ["creator"] },
  { from: "posted", to: "live_period", actors: ["brand", "system"] },
  { from: "live_period", to: "completed", actors: ["brand", "system"] },
  { from: "live_period", to: "removed_early", actors: ["brand"] },
  { from: "delivered", to: "approved", actors: ["brand", "system"] },
  { from: "approved", to: "paid_out", actors: ["system"] },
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
 * The only way to change an order's status. Checks the current status, actor,
 * order type, product type and revision count, saves `fields` with the new
 * status and logs the move in `orderEvents`. Callers check that the user may
 * act on this order. Task 4.3 adds ledger effects; 6.3 adds moves out of
 * `disputed`.
 */
export async function transition(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  to: OrderStatus,
  actor: OrderActor,
  fields?: Partial<
    Pick<
      Doc<"orders">,
      "acceptDeadline" | "deliveryDeadline" | "autoApproveAt" | "revisionsUsed"
    >
  >,
) {
  const order = await ctx.db.get("orders", orderId);

  if (order === null) {
    throw new Error("Order not found.");
  }

  const from = order.status;
  const rejected = `This order can't move from ${from} to ${to}.`;
  const row = TRANSITIONS.find((t) => t.from === from && t.to === to);

  if (
    row === undefined ||
    !row.actors.includes(actor) ||
    (row.orderTypes && !row.orderTypes.includes(order.orderType)) ||
    (to === "revision_requested" && order.revisionsUsed >= MAX_FREE_REVISIONS)
  ) {
    throw new Error(rejected);
  }

  if (row.productTypes) {
    const brief = await ctx.db.get("briefs", order.briefId);

    if (brief === null || !row.productTypes.includes(brief.productType)) {
      throw new Error(rejected);
    }
  }

  await ctx.db.patch("orders", orderId, { ...fields, status: to });
  await ctx.db.insert("orderEvents", {
    orderId,
    from,
    to,
    actor,
    createdAt: Date.now(),
  });
}
