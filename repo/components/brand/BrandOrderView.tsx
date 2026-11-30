"use client";

import { useMutation, useQuery } from "convex/react";
import { useLayoutEffect, useState } from "react";

import { DeliveryPanel } from "@/components/orders/DeliveryPanel";
import { OrderNotes } from "@/components/orders/OrderNotes";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { PostPanel } from "@/components/orders/PostPanel";
import { ShipmentPanel } from "@/components/orders/ShipmentPanel";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { STATUS_LABELS } from "@/lib/orderStatus";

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
  "Post removed during the live period: report it, and if an admin approves, the amount still held comes back to you.",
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

const cardClass = "rounded-2xl border border-line bg-paper p-5 sm:p-8";
const primaryButton =
  "min-h-11 w-full rounded-full bg-ink px-6 py-3 text-sm font-semibold text-canvas disabled:opacity-50 sm:w-auto";
const secondaryButton =
  "min-h-11 w-full rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink disabled:opacity-50 sm:w-auto";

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
    return <p className="mt-6 text-sm text-ink-soft">Loading…</p>;
  }

  if (order === null) {
    return (
      <div className={`${cardClass} mt-6 text-center`}>
        <p className="text-sm text-ink-soft">Order not found</p>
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
        <h2 className="font-semibold break-words text-ink">{order.title}</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Creator</dt>
          <dd className="min-w-0 break-words">{order.displayName}</dd>
          <dt className="text-ink-soft">Order type</dt>
          <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
          <dt className="text-ink-soft">Price</dt>
          <dd>{taka(order.price)}</dd>
          <dt className="text-ink-soft">Platform fee</dt>
          <dd>{taka(order.platformFee)}</dd>
        </dl>
      </section>

      <OrderTimeline orderId={orderId} status={order.status} />
      {order.status !== "draft" && <OrderNotes orderId={id} viewer="brand" />}

      {order.status === "awaiting_payment" ? (
        <section className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="text-sm font-semibold text-ink">Refund rules</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
              {REFUND_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col items-start gap-3">
            <button
              className={primaryButton}
              disabled={busy !== null}
              onClick={() => run("pay")}
              type="button"
            >
              {busy === "pay"
                ? "Paying…"
                : `Pay ${taka(order.price)} (test payment, no real money)`}
            </button>
            {confirming ? (
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-sm text-ink">Are you sure?</p>
                <button
                  className={secondaryButton}
                  disabled={busy !== null}
                  onClick={() => run("cancel")}
                  type="button"
                >
                  {busy === "cancel" ? "Cancelling…" : "Yes, cancel order"}
                </button>
                <button
                  className={secondaryButton}
                  disabled={busy !== null}
                  onClick={() => setConfirming(false)}
                  type="button"
                >
                  Keep order
                </button>
              </div>
            ) : (
              <button
                className={secondaryButton}
                disabled={busy !== null}
                onClick={() => setConfirming(true)}
                type="button"
              >
                Cancel order
              </button>
            )}
            {error && (
              <p
                className="max-w-full text-sm break-words text-danger"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className={cardClass}>
          <p className="text-sm break-words text-ink">
            {order.status === "paid_in_escrow" &&
            order.acceptDeadline !== undefined
              ? `${taka(order.price)} held in escrow. ${order.displayName} has until ${dateTimeFormat.format(order.acceptDeadline)} to accept.`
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
          <ShipmentPanel
            orderId={id}
            status={order.status}
            viewer="brand"
          />
        )}
    </div>
  );
}
