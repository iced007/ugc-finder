// Plain labels for order statuses and timeline actors. Statuses are listed in
// docs/v2/tech-stack.md section 7.

import type { Doc } from "@/convex/_generated/dataModel";

export const STATUS_LABELS: Record<Doc<"orders">["status"], string> = {
  draft: "Draft",
  awaiting_payment: "Waiting for brand payment",
  paid_in_escrow: "Paid, waiting for the creator",
  awaiting_shipment: "Accepted, waiting for shipment",
  shipped: "Product shipped",
  received: "Product received",
  in_progress: "Work in progress",
  draft_submitted: "Draft sent for review",
  revision_requested: "Changes requested",
  draft_approved: "Draft approved",
  posted: "Posted, waiting for confirmation",
  live_period: "Post is live",
  completed: "Completed",
  delivered: "Video delivered",
  approved: "Video approved",
  paid_out: "Creator paid",
  declined: "Declined, brand refunded",
  cancelled: "Cancelled",
  expired: "Expired, brand refunded",
  disputed: "In dispute",
  refunded: "Brand refunded",
  removed_early: "Post removed early",
};

const ACTOR_LABELS: Record<Doc<"orderEvents">["actor"], string> = {
  brand: "by the brand",
  creator: "by the creator",
  admin: "by admin",
  system: "automatically",
};

export function actorLabel(actor: Doc<"orderEvents">["actor"]) {
  return ACTOR_LABELS[actor];
}
