"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { LoadingState } from "@/components/ui/States";
import {
  actorLabel,
  isPartRefund,
  refundSplitText,
  SIMULATED_PAYMENT_NOTE,
  statusLabel,
  STATUS_TONES,
} from "@/lib/orderStatus";

type Props = {
  orderId: string;
  status: Doc<"orders">["status"];
};

// The viewer's own time zone.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

/** Status history and money for one order, live for both sides. */
export function OrderTimeline({ orderId, status }: Props) {
  const timeline = useQuery(api.orders.getTimeline, { orderId });

  if (timeline === undefined) {
    return <LoadingState label="Loading timeline…" />;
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
      label: statusLabel(event.to, money),
      detail: `${dateTimeFormat.format(event.createdAt)} · ${actorLabel(event.actor)}`,
    })),
  ];

  // Orders from before status history have only their current status.
  if (events.length === 0) {
    lines.push({ label: statusLabel(status, money) });
  }

  // The last line is where the order stands now.
  const current = lines.length - 1;
  const amounts = [
    { label: "On hold for this order", amount: money.remaining },
    { label: "Released to creator", amount: money.released },
    { label: "Refunded to brand", amount: money.refunded },
    { label: "Platform fee", amount: money.fees },
  ].filter(({ amount }) => amount !== 0);

  return (
    <section className={`${cardClass} space-y-4 text-sm`}>
      <h2 className="text-ink font-semibold">Timeline</h2>
      <ol className="space-y-3">
        {lines.map((line, index) => (
          <li
            aria-current={index === current ? "step" : undefined}
            className={`border-l-2 pl-3 break-words ${
              index === current ? "border-accent" : "border-line"
            }`}
            key={index}
          >
            {index === current ? (
              <StatusChip tone={STATUS_TONES[status]}>{line.label}</StatusChip>
            ) : (
              <p className="text-ink-soft">{line.label}</p>
            )}
            {line.detail && <p className="text-ink-soft">{line.detail}</p>}
          </li>
        ))}
      </ol>
      {amounts.length > 0 && (
        <div className="space-y-2">
          <dl className="border-line grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-xl border p-3">
            {amounts.map(({ label, amount }) => (
              <div className="contents" key={label}>
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-ink font-medium">
                  <Money amount={amount} />
                </dd>
              </div>
            ))}
          </dl>
          {isPartRefund(status, money) && (
            <p className="text-ink break-words">
              {refundSplitText(money, timeline.viewer)}
            </p>
          )}
          <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
        </div>
      )}
    </section>
  );
}
