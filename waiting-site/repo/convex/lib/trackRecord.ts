import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { isOpenStatus } from "../orderMachine";
import { TRACK_RECORD_MIN_ORDERS } from "./config";

export type TrackRecord = NonNullable<Doc<"creatorProfiles">["trackRecord"]>;

const EMPTY: TrackRecord = {
  finished: 0,
  delivered: 0,
  missed: 0,
  revised: 0,
  ratingCount: 0,
  ratingSum: 0,
};

/**
 * Recomputes a creator's track record from their closed orders, those orders'
 * events and their ratings (tech-stack.md section 7, "Track record"), and
 * saves it on the profile. Does nothing without a profile. Safe to run again.
 */
export async function rebuildTrackRecord(
  ctx: MutationCtx,
  creatorId: Id<"users">,
) {
  const profile = await ctx.db
    .query("creatorProfiles")
    .withIndex("by_user", (q) => q.eq("userId", creatorId))
    .unique();

  if (profile === null) {
    return;
  }

  const record = { ...EMPTY };
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_creator", (q) => q.eq("creatorId", creatorId))
    .collect();

  for (const order of orders) {
    if (isOpenStatus(order.status)) {
      continue;
    }

    if (order.status === "completed" || order.status === "paid_out") {
      record.finished += 1;
    }

    const events = await ctx.db
      .query("orderEvents")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    const delivered = events.some(
      (e) =>
        e.from === "in_progress" &&
        (e.to === "draft_submitted" || e.to === "delivered"),
    );

    if (delivered) {
      record.delivered += 1;
      if (order.revisionsUsed >= 1) {
        record.revised += 1;
      }
    } else if (
      events.some((e) => e.from === "in_progress" && e.to === "expired")
    ) {
      record.missed += 1;
    }
  }

  const ratings = await ctx.db
    .query("ratings")
    .withIndex("by_creator", (q) => q.eq("creatorId", creatorId))
    .collect();

  for (const rating of ratings) {
    record.ratingCount += 1;
    record.ratingSum += rating.stars;
  }

  await ctx.db.patch("creatorProfiles", profile._id, { trackRecord: record });
}

const percent = (part: number, whole: number) =>
  Math.round((part / whole) * 100);

/** The numbers shown to others. Rates stay null until there is enough data. */
export function publicTrackRecord(record: TrackRecord | undefined) {
  const r = record ?? EMPTY;
  const judged = r.delivered + r.missed;
  const enough = judged >= TRACK_RECORD_MIN_ORDERS;

  return {
    finished: r.finished,
    ratingCount: r.ratingCount,
    averageRating:
      r.ratingCount === 0
        ? null
        : Math.round((r.ratingSum / r.ratingCount) * 10) / 10,
    onTimePercent: enough ? percent(r.delivered, judged) : null,
    revisionPercent:
      enough && r.delivered > 0 ? percent(r.revised, r.delivered) : null,
  };
}
