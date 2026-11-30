"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { actorLabel, STATUS_LABELS } from "@/lib/orderStatus";

type Props = {
  orderId: string;
  status: Doc<"orders">["status"];
};

// The viewer's own time zone.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

const cardClass = "rounded-2xl border border-line bg-paper p-5 sm:p-8";

/** Status history and money for one order, live for both sides. */
export function OrderTimeline({ orderId, status }: Props) {
  const timeline = useQuery(api.orders.getTimeline, { orderId });

  if (timeline === undefined) {
    return <p className="text-sm text-ink-soft">Loading timeline…</p>;
  }

  if (timeline === null) {
    return null;
  }

  const { events, money } = timeline;
  const lines: { label: string; detail?: string }[] = [
    {
      label: "Order created",
      detail: dateTimeFormat.format(timeline._creationTime),
    },
    ...events.map((event) => ({
      label: STATUS_LABELS[event.to],
      detail: `${dateTimeFormat.format(event.createdAt)} · ${actorLabel(event.actor)}`,
    })),
  ];

  // Orders from before status history have only their current status.
  if (events.length === 0) {
    lines.push({ label: STATUS_LABELS[status] });
  }

  // The last line is where the order stands now.
  const current = lines.length - 1;
  const amounts = [
    { label: "Held in escrow", amount: money.remaining },
    { label: "Released to creator", amount: money.released },
    { label: "Refunded to brand", amount: money.refunded },
    { label: "Platform fee", amount: money.fees },
  ].filter(({ amount }) => amount !== 0);

  return (
    <section className={`${cardClass} space-y-4 text-sm`}>
      <h2 className="font-semibold text-ink">Timeline</h2>
      <ol className="space-y-3">
        {lines.map((line, index) => (
          <li
            aria-current={index === current ? "step" : undefined}
            className={`border-l-2 pl-3 break-words ${
              index === current ? "border-accent" : "border-line"
            }`}
            key={index}
          >
            <p
              className={
                index === current ? "font-semibold text-ink" : "text-ink-soft"
              }
            >
              {line.label}
            </p>
            {line.detail && <p className="text-ink-soft">{line.detail}</p>}
          </li>
        ))}
      </ol>
      {amounts.length > 0 && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-xl border border-line p-3">
          {amounts.map(({ label, amount }) => (
            <div className="contents" key={label}>
              <dt className="text-ink-soft">{label}</dt>
              <dd className="font-medium text-ink">
                ৳{amount.toLocaleString("en-US")}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
