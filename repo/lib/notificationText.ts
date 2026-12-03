// The line and link for one notification, from the viewer's side.

import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";
import { STATUS_LABELS } from "@/lib/orderStatus";

export type NotificationItem = NonNullable<
  FunctionReturnType<typeof api.notifications.listMine>
>["items"][number];

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const SIDE = { brand: "The brand", creator: "The creator" } as const;

export function notificationText(
  item: NotificationItem,
  role: "brand" | "creator",
): { text: string; href: string } {
  const title = item.briefTitle ?? "an order";
  const orderHref = item.orderId
    ? `/${role}/orders/${item.orderId}`
    : `/${role}`;

  switch (item.kind) {
    case "order_status":
      return {
        text: item.status
          ? `${title}: ${STATUS_LABELS[item.status]}`
          : `${title} was updated`,
        href: orderHref,
      };
    case "note":
      return {
        text:
          item.actor === "brand" || item.actor === "creator"
            ? `${SIDE[item.actor]} left a note on ${title}`
            : `New note on ${title}`,
        href: orderHref,
      };
    case "decision_reminder":
      return {
        text:
          item.autoApproveAt === undefined
            ? `${title} is waiting for your decision`
            : `Decide on ${title} by ${dateFormat.format(item.autoApproveAt)}, or it goes ahead automatically`,
        href: orderHref,
      };
    case "profile_approved":
      return {
        text: "Your profile is approved. Brands can now find you.",
        href: "/creator",
      };
    case "sample_reviewed":
      return {
        text:
          item.outcome === "declined"
            ? "One of your samples was declined"
            : "One of your samples was approved",
        href: "/creator/samples",
      };
  }
}

export function notificationTime(createdAt: number) {
  return dateFormat.format(createdAt);
}
