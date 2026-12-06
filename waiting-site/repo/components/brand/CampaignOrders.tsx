"use client";

import { useQuery } from "convex/react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";

/** The orders made through one of the signed-in brand's campaigns. */
export function CampaignOrders({
  campaignId,
}: {
  campaignId: Id<"campaigns">;
}) {
  const orders = useQuery(api.campaignOrders.listOrders, { campaignId });

  return (
    <section aria-label="Hired creators" className="space-y-3">
      <h4 className="font-semibold">Hired creators</h4>
      {orders === undefined ? (
        <p className="text-ink-soft text-sm">Loading hired creators…</p>
      ) : orders === null || orders.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No hired creators yet
        </p>
      ) : (
        <ul className="space-y-2">
          {orders.map((order) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 text-sm [overflow-wrap:anywhere]"
              key={order._id}
            >
              <Link
                className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1"
                href={`/brand/orders/${order._id}`}
              >
                <span>
                  <StatusChip tone={STATUS_TONES[order.status]}>
                    {STATUS_LABELS[order.status]}
                  </StatusChip>
                </span>
                <span className="text-ink font-medium underline-offset-2 hover:underline">
                  {order.displayName}
                </span>
                <span className="text-ink-soft">
                  <Money amount={order.price} />
                </span>
              </Link>
              {order.status === "awaiting_payment" && (
                <Button
                  className="shrink-0"
                  href={`/brand/orders/${order._id}`}
                >
                  Pay now
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
