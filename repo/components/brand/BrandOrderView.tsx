"use client";

import { useMutation, useQuery } from "convex/react";
import { useLayoutEffect, useState } from "react";

import { DeliveryPanel } from "@/components/orders/DeliveryPanel";
import { OrderNotes } from "@/components/orders/OrderNotes";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { PostPanel } from "@/components/orders/PostPanel";
import { RatingPanel } from "@/components/orders/RatingPanel";
import { ShipmentPanel } from "@/components/orders/ShipmentPanel";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/lib/orderStatus";

const ORDER_TYPE_LABELS = {
  post_on_page: "Post on creator's page",
  deliver_to_brand: "Video file delivery",
  both: "Post and video file",
};

// Refund rules from docs/v2/tech-stack.md section 9.
const REFUND_RULES = [
  "Creator declines, never accepts, never delivers or misses a deadline: full refund.",
  "Delivered but ignores the brief: an admin decides on a refund or another revision round.",
  "Brief followed but you just dislike it: the money goes to the creator.",
  "Post removed during the live period: report it, and if an admin approves, the amount on hold comes back to you.",
];

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

// Orders with a physical product get a shipment once the creator accepts.
const SHIPPED_PRODUCTS: string[] = ["keep", "return_required"];
const BEFORE_SHIPMENT: string[] = [
  "draft",
  "awaiting_payment",
  "paid_in_escrow",
];
// No video yet: the order has not reached in_progress.
const BEFORE_PRODUCTION: string[] = [
  ...BEFORE_SHIPMENT,
  "awaiting_shipment",
  "shipped",
  "received",
  "declined",
  "cancelled",
];
const FROM_POSTING: string[] = [
  "draft_approved",
  "posted",
  "live_period",
  "completed",
  "removed_early",
];
// Orders the brand can rate (7.5b).
const FINISHED: string[] = ["completed", "paid_out"];

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

/** The thrown message without the Convex request details around it. */
function errorMessage(error: unknown, fallback: string) {
  const match =
    error instanceof Error
      ? error.message.match(/Uncaught Error: (.+?)(?:\n|\s+at |$)/)
      : null;

  return match?.[1] ?? fallback;
}

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

export function BrandOrderView({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getMine, { orderId });
  const pay = useMutation(api.orders.pay);
  const cancel = useMutation(api.orders.cancel);

  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);

  if (order === undefined) {
    return <p className="text-ink-soft mt-6 text-sm">Loading…</p>;
  }

  if (order === null) {
    return (
      <div className={`${cardClass} mt-6 text-center`}>
        <p className="text-ink-soft text-sm">Order not found</p>
      </div>
    );
  }

  const id = order._id as Id<"orders">;

  async function run(kind: "pay" | "cancel") {
    setError(null);
    setBusy(kind);
    try {
      await (kind === "pay" ? pay({ orderId: id }) : cancel({ orderId: id }));
    } catch (caught) {
      setError(
        errorMessage(
          caught,
          kind === "pay" ? "Could not take the payment." : "Could not cancel.",
        ),
      );
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <section className={cardClass}>
        <h2 className="text-ink font-semibold break-words">{order.title}</h2>
        <div className="mt-2">
          <StatusChip tone={STATUS_TONES[order.status]}>
            {STATUS_LABELS[order.status]}
          </StatusChip>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Creator</dt>
          <dd className="min-w-0 break-words">{order.displayName}</dd>
          <dt className="text-ink-soft">Order type</dt>
          <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
          <dt className="text-ink-soft">Price</dt>
          <dd>
            <Money amount={order.price} />
          </dd>
          <dt className="text-ink-soft">Platform fee</dt>
          <dd>
            <Money amount={order.platformFee} />
          </dd>
        </dl>
      </section>

      {FINISHED.includes(order.status) && <RatingPanel orderId={id} />}

      <OrderTimeline orderId={orderId} status={order.status} />
      {order.status !== "draft" && <OrderNotes orderId={id} viewer="brand" />}

      {order.status === "awaiting_payment" ? (
        <section className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="text-ink text-sm font-semibold">Refund rules</h2>
            <ul className="text-ink-soft mt-2 list-disc space-y-1 pl-5 text-sm">
              {REFUND_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col items-start gap-3">
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => run("pay")}
              type="button"
            >
              {busy === "pay"
                ? "Paying…"
                : `Pay ${taka(order.price)} (test payment, no real money)`}
            </Button>
            <p className="text-ink-soft text-sm">{SIMULATED_PAYMENT_NOTE}</p>
            {confirming ? (
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-ink text-sm">Are you sure?</p>
                <Button
                  className="w-full sm:w-auto"
                  disabled={busy !== null}
                  onClick={() => run("cancel")}
                  type="button"
                  variant="secondary"
                >
                  {busy === "cancel" ? "Cancelling…" : "Yes, cancel order"}
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  disabled={busy !== null}
                  onClick={() => setConfirming(false)}
                  type="button"
                  variant="secondary"
                >
                  Keep order
                </Button>
              </div>
            ) : (
              <Button
                className="w-full sm:w-auto"
                disabled={busy !== null}
                onClick={() => setConfirming(true)}
                type="button"
                variant="secondary"
              >
                Cancel order
              </Button>
            )}
            {error && (
              <p
                className="text-danger max-w-full text-sm break-words"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className={cardClass}>
          <p className="text-ink text-sm break-words">
            {order.status === "paid_in_escrow" &&
            order.acceptDeadline !== undefined
              ? `${taka(order.price)} on hold for this order. ${order.displayName} has until ${dateTimeFormat.format(order.acceptDeadline)} to accept.`
              : STATUS_LABELS[order.status]}
          </p>
        </section>
      )}

      {!BEFORE_PRODUCTION.includes(order.status) && (
        <DeliveryPanel
          orderId={id}
          orderType={order.orderType}
          status={order.status}
          viewer="brand"
        />
      )}

      {order.orderType !== "deliver_to_brand" &&
        FROM_POSTING.includes(order.status) && (
          <PostPanel
            orderId={id}
            orderType={order.orderType}
            platformFee={order.platformFee}
            price={order.price}
            status={order.status}
            viewer="brand"
          />
        )}

      {SHIPPED_PRODUCTS.includes(order.productType) &&
        !BEFORE_SHIPMENT.includes(order.status) && (
          <ShipmentPanel orderId={id} status={order.status} viewer="brand" />
        )}
    </div>
  );
}
