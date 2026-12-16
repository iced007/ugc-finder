// Order wording, copied from the website (apps/web/lib/orderStatus.ts,
// apps/web/lib/campaignText.ts and CreatorOrderView.tsx) so both read the same.
// Statuses are listed in docs/v2/tech-stack.md section 7.

import type { Doc } from "@jora/backend/convex/_generated/dataModel";

import { colors } from "@/lib/theme";

export type OrderStatus = Doc<"orders">["status"];
type Actor = Doc<"orderEvents">["actor"];

export const STATUS_LABELS: Record<OrderStatus, string> = {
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

export type Tone = "neutral" | "progress" | "done" | "attention" | "stopped" | "live";

export const STATUS_TONES: Record<OrderStatus, Tone> = {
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

export const TONE_COLORS: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.sand, fg: colors.inkSoft },
  progress: { bg: colors.progressSoft, fg: colors.progress },
  done: { bg: colors.doneSoft, fg: colors.done },
  attention: { bg: colors.attentionSoft, fg: colors.attention },
  stopped: { bg: colors.sand, fg: colors.inkSoft },
  live: { bg: colors.liveSoft, fg: colors.live },
};

/** Shown on every screen that shows a payment amount. */
export const SIMULATED_PAYMENT_NOTE = "Test mode: payments are simulated and no real money moves.";

const ACTOR_LABELS: Record<Actor, string> = {
  brand: "by the brand",
  creator: "by the creator",
  admin: "by admin",
  system: "automatically",
};

export function actorLabel(actor: Actor) {
  return ACTOR_LABELS[actor];
}

export const ORDER_TYPE_LABELS = {
  post_on_page: "Post on your page",
  deliver_to_brand: "Deliver to brand",
  both: "Post on your page and deliver to brand",
} as const;

export const PAY_MODEL_LABELS = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
} as const;

export const CAMPAIGN_CREATOR_TERMS =
  "Keep the video up at all times, even after the paid days end. Removing it may count against your profile.";

// Bangladesh-first: the phone's own time zone must not shift the time.
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const dateOnly = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export const formatDateTime = (ms: number) => dateTime.format(ms);
export const formatDate = (ms: number) => dateOnly.format(ms);

/** "Cancelled by the brand" and the like; other closed statuses read as they are. */
export function closedLabel(status: OrderStatus, by: Actor | undefined) {
  if (status === "declined") return "Declined by you";
  if (status !== "cancelled" || by === undefined || by === "system") return STATUS_LABELS[status];
  return `Cancelled by ${{ brand: "the brand", creator: "you", admin: "JORA" }[by]}`;
}

/** What happens next on the order page, as the website's status line. */
export function nextLine(status: OrderStatus, deliveryDeadline: number | undefined) {
  if (status === "in_progress" && deliveryDeadline !== undefined) {
    return `Due ${formatDateTime(deliveryDeadline)}`;
  }
  if (status === "awaiting_shipment") return "Waiting for the brand to ship the product";
  if (status === "declined") return "You declined this order";
  return STATUS_LABELS[status];
}

/** "5 h 12 min left to accept", or null once the window has closed. */
export function timeLeft(deadline: number, now: number) {
  const minutes = Math.floor((deadline - now) / 60_000);
  if (minutes < 0) return null;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
