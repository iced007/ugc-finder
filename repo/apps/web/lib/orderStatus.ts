// Plain labels for order statuses and timeline actors. Statuses are listed in
// docs/v2/tech-stack.md section 7.

import type { Doc } from "@/convex/_generated/dataModel";

export const STATUS_LABELS: Record<Doc<"orders">["status"], string> = {
  draft: "Draft",
  offered: "Price offer",
  awaiting_payment: "Waiting for brand payment",
  paid_in_escrow: "Paid, waiting for the creator",
  awaiting_shipment: "Accepted, waiting for shipment",
  shipped: "Product shipped",
  received: "Product received",
  in_progress: "Work in progress",
  draft_submitted: "Draft sent for review",
  revision_requested: "Changes requested",
  draft_approved: "Draft approved",
  posted: "Posted, payment scheduled",
  live_period: "Live",
  completed: "Completed",
  delivered: "Video delivered",
  approved: "Video approved",
  paid_out: "Creator paid",
  // A declined or expired price offer held no money (NP.2), so these do not
  // say "refunded"; a refund shows in the order's money totals.
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  disputed: "In dispute",
  refunded: "Brand refunded",
  removed_early: "Post removed early",
};

type MoneyTotals = {
  held: number;
  released: number;
  refunded: number;
  fees: number;
};

/** A dispute decision that refunded only part of the hold. */
export function isPartRefund(
  status: Doc<"orders">["status"],
  money: MoneyTotals | undefined,
) {
  return (
    status === "refunded" &&
    money !== undefined &&
    money.refunded > 0 &&
    money.released + money.fees > 0
  );
}

/** The status label, telling a partial refund apart from a full one. */
export function statusLabel(
  status: Doc<"orders">["status"],
  money: MoneyTotals | undefined,
) {
  return isPartRefund(status, money)
    ? "Settled, part refunded"
    : STATUS_LABELS[status];
}

/** Where the hold went after a partial refund. */
export function refundSplitText(
  money: MoneyTotals,
  viewer: "brand" | "creator",
) {
  const taka = (amount: number) => `৳${amount.toLocaleString("en-US")}`;
  const brand = viewer === "brand";

  return `${taka(money.held)} − ${taka(money.refunded)} back to ${brand ? "you" : "the brand"} = ${taka(money.held - money.refunded)}. JORA fee ${taka(money.fees)}. ${brand ? "Creator gets" : "You get"} ${taka(money.released)}.`;
}

/** Status chip tones from docs/v2/tasks/brand-jora.md, "Status tones". */
export type Tone = "neutral" | "progress" | "done" | "attention" | "stopped" | "live";

export const STATUS_TONES: Record<Doc<"orders">["status"], Tone> = {
  draft: "neutral",
  offered: "attention",
  awaiting_payment: "neutral",
  paid_in_escrow: "progress",
  awaiting_shipment: "progress",
  shipped: "progress",
  received: "progress",
  in_progress: "progress",
  draft_submitted: "progress",
  revision_requested: "attention",
  draft_approved: "progress",
  posted: "progress",
  live_period: "live",
  completed: "done",
  delivered: "progress",
  approved: "done",
  paid_out: "done",
  declined: "stopped",
  cancelled: "stopped",
  expired: "stopped",
  disputed: "attention",
  refunded: "stopped",
  removed_early: "stopped",
};

/** Shown on every screen that shows a payment amount to a brand or creator. */
export const SIMULATED_PAYMENT_NOTE = "Test mode: payments are simulated and no real money moves.";

const ACTOR_LABELS: Record<Doc<"orderEvents">["actor"], string> = {
  brand: "by the brand",
  creator: "by the creator",
  admin: "by admin",
  system: "automatically",
};

export function actorLabel(actor: Doc<"orderEvents">["actor"]) {
  return ACTOR_LABELS[actor];
}
