import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { MAX_FREE_REVISIONS } from "./lib/config";
import { addEntry, ledgerTotals } from "./lib/ledger";
import { notifyOrderStatus } from "./lib/notify";
import { partialRefundSplit, splitPayout } from "./lib/orderRules";
import type { Role } from "./lib/roles";
import { rebuildTrackRecord } from "./lib/trackRecord";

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
  { from: "shipped", to: "received", actors: ["creator", "system"] },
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
  { from: "live_period", to: "removed_early", actors: ["admin"] },
  { from: "delivered", to: "approved", actors: ["brand", "system"] },
  { from: "approved", to: "paid_out", actors: ["system"] },
  { from: "disputed", to: "refunded", actors: ["admin"] },
  { from: "disputed", to: "revision_requested", actors: ["admin"] },
  { from: "disputed", to: "draft_approved", actors: ["admin"], orderTypes: POSTED_TYPES },
  { from: "disputed", to: "approved", actors: ["admin"], orderTypes: DELIVERED_TYPES },
];

const REFUND_STATUSES: readonly OrderStatus[] = [
  "declined",
  "expired",
  "cancelled",
  "removed_early",
  "refunded",
];

// Ledger effect of a move (tech-stack.md section 7, "Money rules").
async function applyLedgerEffect(
  ctx: MutationCtx,
  order: Doc<"orders">,
  to: OrderStatus,
  refundAmount?: number,
) {
  const { _id: orderId, price, platformFee } = order;
  const from = order.status;
  const split = splitPayout(price, platformFee);

  if (to === "paid_in_escrow") {
    await addEntry(ctx, orderId, "hold", price);
  } else if (REFUND_STATUSES.includes(to)) {
    const { remaining } = await ledgerTotals(ctx, orderId);

    if (from === "disputed" && refundAmount !== undefined) {
      const shares = partialRefundSplit(
        price,
        platformFee,
        remaining,
        refundAmount,
      );
      await addEntry(ctx, orderId, "refund", shares.refund);
      await addEntry(ctx, orderId, "release", shares.release);
      await addEntry(ctx, orderId, "fee", shares.fee);
    } else {
      await addEntry(ctx, orderId, "refund", remaining);
    }
  } else if (from === "posted" && to === "live_period") {
    await addEntry(ctx, orderId, "release", split.upfrontRelease);
    await addEntry(ctx, orderId, "fee", split.upfrontFee);
  } else if (from === "live_period" && to === "completed") {
    await addEntry(ctx, orderId, "release", split.finalRelease);
    await addEntry(ctx, orderId, "fee", split.finalFee);
  } else if (from === "approved" && to === "paid_out") {
    await addEntry(ctx, orderId, "release", price - platformFee);
    await addEntry(ctx, orderId, "fee", platformFee);
  }
}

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
 * status, writes the move's ledger entries, logs it in `orderEvents` and
 * notifies the other side, all in the caller's mutation. Callers check that the user may act on this order.
 * Only an admin moves an order out of `disputed`; that revision is not limited
 * by the free count, and `refundAmount` makes that refund a partial one.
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
  refundAmount?: number,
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
    (to === "revision_requested" &&
      from !== "disputed" &&
      order.revisionsUsed >= MAX_FREE_REVISIONS)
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
  await applyLedgerEffect(ctx, order, to, refundAmount);
  await ctx.db.insert("orderEvents", {
    orderId,
    from,
    to,
    actor,
    createdAt: Date.now(),
  });
  if (!isOpenStatus(to)) {
    await rebuildTrackRecord(ctx, order.creatorId);
  }
  await notifyOrderStatus(ctx, order, to, actor);
}
