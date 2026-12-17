import { getAuthUserId } from "./lib/auth";
import { ConvexError, v } from "convex/values";

import { internalMutation, mutation, query } from "./_generated/server";
import {
  AUTO_APPROVE_DAYS,
  AUTO_APPROVE_REMINDER_DAYS,
  NOTIFICATION_LIST_SIZE,
  NOTIFICATION_UNREAD_CAP,
  REMINDER_BATCH_SIZE,
} from "./lib/config";
import { notify } from "./lib/notify";
import { requireUser } from "./lib/roles";
import type { OrderStatus } from "./orderMachine";

const DAY_MS = 24 * 60 * 60 * 1000;

// Statuses where the brand reviews a video, approved for it at autoApproveAt.
// Posts and live periods move on by themselves, so they get no reminder.
const DECISION_STATUSES: readonly OrderStatus[] = [
  "draft_submitted",
  "delivered",
];

/**
 * Reminds brands on the AUTO_APPROVE_REMINDER_DAYS of a pending automatic
 * decision: the latest reminder day reached, once per day and autoApproveAt,
 * so a new version with a new autoApproveAt is reminded again.
 */
export const sendReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    for (const status of DECISION_STATUSES) {
      const orders = await ctx.db
        .query("orders")
        .withIndex("by_status", (q) => q.eq("status", status))
        .take(REMINDER_BATCH_SIZE);

      for (const order of orders) {
        const { autoApproveAt } = order;

        if (autoApproveAt === undefined || autoApproveAt <= now) {
          continue;
        }

        const elapsedDays =
          (now - (autoApproveAt - AUTO_APPROVE_DAYS * DAY_MS)) / DAY_MS;
        const day = AUTO_APPROVE_REMINDER_DAYS.filter(
          (d) => d <= elapsedDays,
        ).at(-1);

        if (day === undefined) {
          continue;
        }

        const sent = await ctx.db
          .query("notifications")
          .withIndex("by_order_and_kind", (q) =>
            q.eq("orderId", order._id).eq("kind", "decision_reminder"),
          )
          .collect();

        if (
          sent.some((n) => n.day === day && n.autoApproveAt === autoApproveAt)
        ) {
          continue;
        }

        await notify(ctx, order.brandId, {
          kind: "decision_reminder",
          orderId: order._id,
          status,
          day,
          autoApproveAt,
        });
      }
    }
  },
});

/**
 * The caller's newest notifications with each order's brief title, and the
 * unread count up to NOTIFICATION_UNREAD_CAP + 1 (more shows as "9+"). Null
 * when signed out. No user IDs.
 */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);

    if (userId === null || (await ctx.db.get("users", userId)) === null) {
      return null;
    }

    const unreadRows = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_readAt", (q) =>
        q.eq("userId", userId).eq("readAt", undefined),
      )
      .take(NOTIFICATION_UNREAD_CAP + 1);
    const rows = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(NOTIFICATION_LIST_SIZE);

    const items = await Promise.all(
      rows.map(async (row) => {
        const order = row.orderId
          ? await ctx.db.get("orders", row.orderId)
          : null;
        const brief = order ? await ctx.db.get("briefs", order.briefId) : null;

        const campaign = row.campaignId
          ? await ctx.db.get("campaigns", row.campaignId)
          : null;
        const brand = campaign
          ? await ctx.db
              .query("brandProfiles")
              .withIndex("by_user", (q) => q.eq("userId", campaign.brandId))
              .unique()
          : null;

        return {
          _id: row._id,
          kind: row.kind,
          orderId: row.orderId,
          status: row.status,
          actor: row.actor,
          day: row.day,
          autoApproveAt: row.autoApproveAt,
          outcome: row.outcome,
          readAt: row.readAt,
          createdAt: row.createdAt,
          briefTitle: brief?.title ?? null,
          campaignTitle: campaign?.title ?? null,
          businessName: brand?.businessName ?? null,
        };
      }),
    );

    return { unread: unreadRows.length, items };
  },
});

/** Marks the caller's own notifications read; others' IDs are ignored. */
export const markRead = mutation({
  args: { ids: v.array(v.id("notifications")) },
  handler: async (ctx, { ids }) => {
    const user = await requireUser(ctx);

    if (ids.length > NOTIFICATION_LIST_SIZE) {
      throw new ConvexError(
        `Mark at most ${NOTIFICATION_LIST_SIZE} notifications at a time.`,
      );
    }

    const now = Date.now();

    for (const id of ids) {
      const row = await ctx.db.get("notifications", id);

      if (row?.userId === user._id && row.readAt === undefined) {
        await ctx.db.patch("notifications", id, { readAt: now });
      }
    }
  },
});

/** Marks the caller's newest NOTIFICATION_LIST_SIZE unread rows read. */
export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const rows = await ctx.db
      .query("notifications")
      .withIndex("by_user_and_readAt", (q) =>
        q.eq("userId", user._id).eq("readAt", undefined),
      )
      .order("desc")
      .take(NOTIFICATION_LIST_SIZE);
    const now = Date.now();

    for (const row of rows) {
      await ctx.db.patch("notifications", row._id, { readAt: now });
    }
  },
});
