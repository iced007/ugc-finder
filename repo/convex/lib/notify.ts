import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { OrderActor, OrderStatus } from "../orderMachine";

type NotificationFields = Omit<
  Doc<"notifications">,
  "_id" | "_creationTime" | "userId" | "readAt" | "createdAt"
>;

/** Adds an unread notification for one user. */
export async function notify(
  ctx: MutationCtx,
  userId: Id<"users">,
  fields: NotificationFields,
) {
  await ctx.db.insert("notifications", {
    ...fields,
    userId,
    createdAt: Date.now(),
  });
}

/**
 * Tells the other side of an order about a status change: a brand's move
 * notifies the creator, a creator's move the brand, and an admin or system
 * move both. `order` is the row before the move. Skips draft to cancelled, and
 * moves into received and approved, because the next move follows at once.
 */
export async function notifyOrderStatus(
  ctx: MutationCtx,
  order: Doc<"orders">,
  to: OrderStatus,
  actor: OrderActor,
) {
  if (
    (order.status === "draft" && to === "cancelled") ||
    to === "received" ||
    to === "approved"
  ) {
    return;
  }

  const recipients =
    actor === "brand"
      ? [order.creatorId]
      : actor === "creator"
        ? [order.brandId]
        : [order.brandId, order.creatorId];

  for (const userId of recipients) {
    await notify(ctx, userId, {
      kind: "order_status",
      orderId: order._id,
      status: to,
      actor,
    });
  }
}
