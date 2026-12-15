import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import {
  MAX_FREE_REVISIONS,
  POST_DUE_HOURS,
  REVISION_DUE_HOURS,
} from "./lib/config";
import { addEntry, ledgerTotals } from "./lib/ledger";
import { notifyOrderStatus } from "./lib/notify";
import {
  campaignEarned,
  campaignTranche,
  partialRefundSplit,
  splitPayout,
} from "./lib/orderRules";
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
  // true: campaign orders only; false: direct-hire only; missing: both.
  campaign?: boolean;
};

const POSTED_TYPES = ["post_on_page", "both"] as const;
const DELIVERED_TYPES = ["deliver_to_brand"] as const;

// tech-stack.md section 7. "system" is its "auto".
// prettier-ignore
const TRANSITIONS: readonly Transition[] = [
  { from: "draft", to: "awaiting_payment", actors: ["brand"] },
  { from: "draft", to: "cancelled", actors: ["brand"] },
  { from: "draft", to: "offered", actors: ["brand"], campaign: false },
  { from: "offered", to: "offered", actors: ["brand", "creator"] },
  { from: "offered", to: "awaiting_payment", actors: ["brand", "creator"] },
  { from: "offered", to: "declined", actors: ["creator"] },
  { from: "offered", to: "expired", actors: ["system"] },
  { from: "offered", to: "cancelled", actors: ["brand"] },
  { from: "awaiting_payment", to: "expired", actors: ["system"], campaign: false },
  { from: "awaiting_payment", to: "cancelled", actors: ["brand"] },
  { from: "awaiting_payment", to: "paid_in_escrow", actors: ["brand", "system"] },
  // "system": an agreed offer starts right after payment (NP.2).
  { from: "paid_in_escrow", to: "in_progress", actors: ["creator", "system"], productTypes: ["none", "reimbursed"] },
  { from: "paid_in_escrow", to: "awaiting_shipment", actors: ["creator", "system"], productTypes: ["keep", "return_required"] },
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
  { from: "revision_requested", to: "cancelled", actors: ["brand"] },
  { from: "draft_approved", to: "cancelled", actors: ["brand"] },
  { from: "posted", to: "live_period", actors: ["system"], campaign: false },
  { from: "live_period", to: "completed", actors: ["system"], campaign: false },
  { from: "posted", to: "removed_early", actors: ["admin"], campaign: false },
  { from: "live_period", to: "removed_early", actors: ["admin"], campaign: false },
  { from: "posted", to: "live_period", actors: ["system"], campaign: true },
  { from: "live_period", to: "completed", actors: ["system"], campaign: true },
  { from: "live_period", to: "removed_early", actors: ["system"], campaign: true },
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

// Creator steps with a clock in `stepDueAt` (Timers 01). Missing one only
// warns; then the brand may cancel (only while `stepOverdue`).
const STEP_DUE_HOURS: Partial<Record<OrderStatus, number>> = {
  revision_requested: REVISION_DUE_HOURS,
  draft_approved: POST_DUE_HOURS,
};

function isCampaignOrder(order: Doc<"orders">) {
  return order.payModel !== undefined;
}

// Ledger effect of a move (tech-stack.md section 7, "Money rules"). Campaign
// orders have no upfront or final split; `completed` refunds what is held.
async function applyLedgerEffect(
  ctx: MutationCtx,
  order: Doc<"orders">,
  to: OrderStatus,
  refundAmount?: number,
) {
  const { _id: orderId, price, platformFee } = order;
  const from = order.status;
  const split = splitPayout(price, platformFee);
  const campaign = isCampaignOrder(order);

  if (to === "paid_in_escrow") {
    await addEntry(ctx, orderId, "hold", price);
  } else if (REFUND_STATUSES.includes(to) || (campaign && to === "completed")) {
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
  } else if (campaign) {
    // Campaign pay is written by payCampaign during the live period.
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

// Adds 1 to the creator's completed orders, which sets their rank (10.12).
async function countCompletedOrder(ctx: MutationCtx, creatorId: Id<"users">) {
  const profile = await ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", creatorId))
    .unique();

  if (profile !== null) {
    await ctx.db.patch("creatorProfiles", profile._id, {
      completedOrders: (profile.completedOrders ?? 0) + 1,
    });
  }
}

/**
 * The only way to change an order's status. Checks the current status, actor,
 * order type, product type and revision count, saves `fields` with the new
 * status, writes the move's ledger entries, logs it in `orderEvents` and
 * notifies the other side, all in the caller's mutation. Callers check that the user may act on this order.
 * Only an admin moves an order out of `disputed`; that revision is not limited
 * by the free count, and `refundAmount` makes that refund a partial one.
 * Rows marked `campaign` apply only to campaign orders (`payModel` set), or
 * only to direct-hire orders: `system` alone moves a campaign order from
 * `posted` and `live_period`, with no upfront or final split. A move to
 * `completed` or `paid_out` adds 1 to the creator's `completedOrders`.
 */
export async function transition(
  ctx: MutationCtx,
  orderId: Id<"orders">,
  to: OrderStatus,
  actor: OrderActor,
  fields?: Partial<
    Pick<
      Doc<"orders">,
      | "acceptDeadline"
      | "deliveryDeadline"
      | "autoApproveAt"
      | "revisionsUsed"
      | "price"
      | "platformFee"
      | "offerBy"
      | "offerExpiresAt"
      | "brandCounters"
      | "creatorCounters"
      | "agreedAt"
      | "payDeadline"
    >
  >,
  refundAmount?: number,
) {
  const order = await ctx.db.get("orders", orderId);

  if (order === null) {
    throw new ConvexError("Order not found.");
  }

  const from = order.status;
  const rejected = `This order can't move from ${from} to ${to}.`;
  const campaign = isCampaignOrder(order);
  const row = TRANSITIONS.find(
    (t) =>
      t.from === from &&
      t.to === to &&
      (t.campaign === undefined || t.campaign === campaign),
  );

  if (
    row === undefined ||
    !row.actors.includes(actor) ||
    (row.orderTypes && !row.orderTypes.includes(order.orderType)) ||
    (to === "revision_requested" &&
      from !== "disputed" &&
      order.revisionsUsed >= MAX_FREE_REVISIONS) ||
    (to === "cancelled" &&
      STEP_DUE_HOURS[from] !== undefined &&
      order.stepOverdue !== true)
  ) {
    throw new ConvexError(rejected);
  }

  if (row.productTypes) {
    const brief = await ctx.db.get("briefs", order.briefId);

    if (brief === null || !row.productTypes.includes(brief.productType)) {
      throw new ConvexError(rejected);
    }
  }

  // Entering a clocked step starts a fresh clock; leaving one clears it.
  // Every brand, auto and admin move passes here, disputes included.
  const stepHours = STEP_DUE_HOURS[to];
  const stepDueAt =
    stepHours === undefined ? undefined : Date.now() + stepHours * 60 * 60 * 1000;
  await ctx.db.patch("orders", orderId, {
    ...fields,
    status: to,
    stepDueAt,
    stepOverdue: undefined,
  });
  if (stepDueAt !== undefined) {
    await ctx.scheduler.runAt(stepDueAt, internal.orderTimers.warnStepOverdue, {
      orderId,
    });
  }
  await applyLedgerEffect(ctx, order, to, refundAmount);
  await ctx.db.insert("orderEvents", {
    orderId,
    from,
    to,
    actor,
    createdAt: Date.now(),
  });
  if (to === "completed" || to === "paid_out") {
    await countCompletedOrder(ctx, order.creatorId);
  }
  if (!isOpenStatus(to)) {
    await rebuildTrackRecord(ctx, order.creatorId);
  }
  await notifyOrderStatus(ctx, order, to, actor);
}

/**
 * Pays a `live_period` campaign order what its `api` post has earned so far,
 * less what the ledger already shows as paid (`release + fee`). Safe to call
 * again: it writes nothing when nothing new is earned. Writes no `orderEvents`
 * row. See docs/v2/tech-stack.md section 7, "Earning in the live period".
 */
export async function payCampaign(ctx: MutationCtx, orderId: Id<"orders">) {
  const order = await ctx.db.get("orders", orderId);

  if (
    order === null ||
    order.status !== "live_period" ||
    order.payModel === undefined ||
    order.terms === undefined
  ) {
    throw new Error("Only a live campaign order can be paid.");
  }

  const post = await ctx.db
    .query("posts")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .filter((q) => q.eq(q.field("source"), "api"))
    .first();

  if (post === null) {
    throw new Error("This campaign order has no linked post.");
  }

  const earned = campaignEarned(order.payModel, order.terms, {
    postedAt: post.postedAt,
    liveUntil:
      post.liveUntil ??
      post.postedAt + order.terms.payDays * 24 * 60 * 60 * 1000,
    lastSeenAt: post.lastSeenAt ?? post.postedAt,
    views: post.views ?? 0,
  });
  const { released, fees } = await ledgerTotals(ctx, orderId);
  const paid = Math.max(0, earned - (released + fees));

  if (paid > 0) {
    const { release, fee } = campaignTranche(
      paid,
      order.price,
      order.platformFee,
    );
    await addEntry(ctx, orderId, "release", release);
    await addEntry(ctx, orderId, "fee", fee);
  }

  return { earned, paid };
}
