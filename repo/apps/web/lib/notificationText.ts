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
    case "step_overdue": {
      const step =
        item.status === "draft_approved" ? "posting" : "sending the changes";
      return {
        text:
          role === "creator"
            ? `You are late ${step} for ${title}. The brand can now cancel the order.`
            : `The creator is late ${step} for ${title}`,
        href: orderHref,
      };
    }
    case "extension_requested":
      return {
        text: `The creator asks for more time on ${title}`,
        href: orderHref,
      };
    case "extension_answered":
      return {
        text:
          item.outcome === "declined"
            ? `The brand declined your request for more time on ${title}`
            : `The brand gave you more time on ${title}`,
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
    case "application_rejected":
      return {
        text: `${item.businessName ?? "A brand"} did not pick you for ${item.campaignTitle ?? "a campaign"}`,
        href: "/creator/campaigns",
      };
    case "payout":
      return {
        text:
          item.outcome === "rejected"
            ? "Your payout was not sent. The amount is back in your wallet. Open Earnings for the reason."
            : "Your payout was sent. Open Earnings for the transaction ID.",
        href: "/creator/earnings",
      };
  }
}

export function notificationTime(createdAt: number) {
  return dateFormat.format(createdAt);
}
