import type { Doc } from "../_generated/dataModel";

type OrderStatus = Doc<"orders">["status"];

/** Whose move an order is waiting on, from the actor column in tech-stack.md section 7. */
export type Turn = "brand" | "creator" | "none";

/** Which stored time the current step runs out at. `liveUntil` is on the order's post. */
export type DeadlineField =
  | "acceptDeadline"
  | "deliveryDeadline"
  | "autoApproveAt"
  | "offerExpiresAt"
  | "payDeadline"
  | "liveUntil";

/** 0 Start, 1 Making, 2 Review, 3 Posting, 4 Done. */
export type Stage = 0 | 1 | 2 | 3 | 4;

export type OrderTurn = {
  turn: Turn;
  label: string | null;
  stage: Stage;
  deadline: DeadlineField | null;
};

const step = (
  turn: Turn,
  label: string | null,
  stage: Stage,
  deadline: DeadlineField | null = null,
): OrderTurn => ({ turn, label, stage, deadline });

const TURNS: Record<OrderStatus, OrderTurn> = {
  draft: step("brand", "Pay now", 0),
  offered: step("creator", "Answer offer", 0, "offerExpiresAt"),
  awaiting_payment: step("brand", "Pay now", 0),
  paid_in_escrow: step("creator", "Accept or decline", 0, "acceptDeadline"),
  awaiting_shipment: step("brand", "Add tracking", 1),
  shipped: step("creator", "Confirm parcel", 1),
  received: step("none", null, 1),
  in_progress: step("creator", "Upload draft", 1, "deliveryDeadline"),
  draft_submitted: step("brand", "Review draft", 2, "autoApproveAt"),
  delivered: step("brand", "Review draft", 2, "autoApproveAt"),
  revision_requested: step("creator", "See changes", 2),
  disputed: step("none", null, 2),
  draft_approved: step("creator", "Add post link", 3),
  posted: step("brand", "Check post", 3, "autoApproveAt"),
  live_period: step("none", null, 3, "liveUntil"),
  approved: step("none", null, 4),
  completed: step("none", null, 4),
  paid_out: step("none", null, 4),
  declined: step("none", null, 4),
  cancelled: step("none", null, 4),
  expired: step("none", null, 4),
  refunded: step("none", null, 4),
  removed_early: step("none", null, 4),
};

/**
 * Whose turn an order is, its button label, stage and deadline field. A price
 * offer waits on the side that did not make it (`offerBy`), and an agreed
 * offer must be paid by `payDeadline` (NP.2). A campaign order (`payModel`
 * set) is accepted from "See offer", and only `system` confirms its post, so
 * `posted` waits on no one.
 */
export function orderTurn(
  order: Pick<Doc<"orders">, "status" | "payModel" | "offerBy" | "payDeadline">,
): OrderTurn {
  const base = TURNS[order.status];

  if (order.status === "offered" && order.offerBy === "creator") {
    return { ...base, turn: "brand" };
  }
  if (order.status === "awaiting_payment" && order.payDeadline !== undefined) {
    return { ...base, deadline: "payDeadline" };
  }
  if (order.payModel === undefined) {
    return base;
  }
  if (order.status === "paid_in_escrow") {
    return { ...base, label: "See offer" };
  }
  if (order.status === "posted") {
    return step("none", null, 3);
  }
  return base;
}
