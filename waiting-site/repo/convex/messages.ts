import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { MAX_NOTES_PER_ORDER, ORDER_TEXT_MAX_CHARS } from "./lib/config";
import { notify } from "./lib/notify";
import { requireRole } from "./lib/roles";
import { isOpenStatus } from "./orderMachine";

function notesOf(ctx: QueryCtx, orderId: Id<"orders">) {
  return ctx.db
    .query("messages")
    .withIndex("by_order", (q) => q.eq("orderId", orderId));
}

function isParty(
  order: Doc<"orders">,
  userId: Id<"users">,
  role: Doc<"users">["role"],
) {
  return (
    (role === "brand" && order.brandId === userId) ||
    (role === "creator" && order.creatorId === userId)
  );
}

/** Notes can be added once an order is sent, until it closes. */
function takesNotes({ status }: Doc<"orders">) {
  return status !== "draft" && isOpenStatus(status);
}

/**
 * An order's notes, oldest first, and whether more can be added, for its brand
 * or creator. Null for anyone else or a malformed ID. No user IDs.
 */
export const listForOrder = query({
  args: { orderId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId<"users">(ctx);
    const orderId = ctx.db.normalizeId("orders", args.orderId);

    if (userId === null || orderId === null) {
      return null;
    }

    const user = await ctx.db.get("users", userId);
    const order = await ctx.db.get("orders", orderId);

    if (order === null || !isParty(order, userId, user?.role)) {
      return null;
    }

    const notes = await notesOf(ctx, orderId).collect();

    return {
      open: takesNotes(order),
      notes: notes.map(({ _id, body, createdAt, senderId }) => ({
        _id,
        body,
        createdAt,
        side:
          senderId === order.brandId
            ? ("brand" as const)
            : ("creator" as const),
        fromMe: senderId === userId,
      })),
    };
  },
});

export const send = mutation({
  args: { orderId: v.id("orders"), body: v.string() },
  handler: async (ctx, args) => {
    const user = await requireRole(ctx, ["brand", "creator"]);
    const order = await ctx.db.get("orders", args.orderId);

    if (order === null || !isParty(order, user._id, user.role)) {
      throw new ConvexError("Order not found.");
    }
    if (order.status === "draft") {
      throw new ConvexError("Notes open once the order is sent.");
    }
    if (!takesNotes(order)) {
      throw new ConvexError("This order is closed.");
    }

    const body = args.body.trim();

    if (body === "") {
      throw new ConvexError("Write a note first.");
    }
    if (body.length > ORDER_TEXT_MAX_CHARS) {
      throw new ConvexError(
        `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
      );
    }
    // Counted in the same transaction as the insert, so the limit holds.
    const notes = await notesOf(ctx, order._id).collect();
    if (notes.length >= MAX_NOTES_PER_ORDER) {
      throw new ConvexError(
        `This order has reached the limit of ${MAX_NOTES_PER_ORDER} notes.`,
      );
    }

    await ctx.db.insert("messages", {
      orderId: order._id,
      senderId: user._id,
      body,
      createdAt: Date.now(),
    });

    // One unread note notification per order and person, however many notes.
    const to = user.role === "brand" ? order.creatorId : order.brandId;
    const noteRows = await ctx.db
      .query("notifications")
      .withIndex("by_order_and_kind", (q) =>
        q.eq("orderId", order._id).eq("kind", "note"),
      )
      .collect();

    if (!noteRows.some((n) => n.userId === to && n.readAt === undefined)) {
      await notify(ctx, to, {
        kind: "note",
        orderId: order._id,
        actor: user.role,
      });
    }
  },
});
