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
  post_on_page: "Post on your page",
  deliver_to_brand: "Deliver to brand",
  both: "Post on your page and deliver to brand",
};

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

export function CreatorOrderView({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getMine, { orderId });
  const accept = useMutation(api.orders.accept);
  const decline = useMutation(api.orders.decline);

  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);

  if (order === undefined) {
    return <p className="mt-6 text-sm text-ink-soft">Loading…</p>;
  }

  if (order === null || order.viewer !== "creator") {
    return (
      <div className={`${cardClass} mt-6 text-center`}>
        <p className="text-sm text-ink-soft">Order not found</p>
      </div>
    );
  }

  const id = order._id as Id<"orders">;

  async function run(kind: "accept" | "decline") {
    setError(null);
    setBusy(kind);
    try {
      await (kind === "accept"
        ? accept({ orderId: id })
        : decline({ orderId: id }));
    } catch (caught) {
      setError(
        errorMessage(
          caught,
          kind === "accept" ? "Could not accept." : "Could not decline.",
        ),
      );
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  }

  let statusLine = STATUS_LABELS[order.status];

  if (order.status === "in_progress" && order.deliveryDeadline !== undefined) {
    statusLine = `Due ${dateTimeFormat.format(order.deliveryDeadline)}`;
  } else if (order.status === "awaiting_shipment") {
    statusLine = "Waiting for the brand to ship the product";
  } else if (order.status === "declined") {
    statusLine = "You declined this order";
  }

  return (
    <div className="mt-6 space-y-4">
      <section className={`${cardClass} [overflow-wrap:anywhere]`}>
        <p className="text-sm text-ink-soft">{order.businessName}</p>
        <h2 className="text-lg font-semibold text-ink">{order.title}</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Order type</dt>
          <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
          <dt className="text-ink-soft">You receive</dt>
          <dd>{taka(order.price - order.platformFee)}</dd>
        </dl>
        <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm">
          {[
            ["Product", order.product],
            ["Goals", order.goals],
            ["Tone", order.tone],
            ["Requirements", order.requirements],
          ].map(([label, text]) => (
            <div key={label}>
              <h3 className="font-semibold">{label}</h3>
              <p className="whitespace-pre-line text-ink-soft">{text}</p>
            </div>
          ))}
          {order.referenceLinks.length > 0 && (
            <div>
              <h3 className="font-semibold">Reference links</h3>
              <ul>
                {order.referenceLinks.map((link, index) => (
                  <li key={index}>
                    <a
                      className="flex min-h-11 items-center break-all underline"
                      href={link}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <OrderTimeline orderId={orderId} status={order.status} />
      {order.status !== "draft" && <OrderNotes orderId={id} viewer="creator" />}

      {order.status === "paid_in_escrow" ? (
        <section className={`${cardClass} space-y-4`}>
          {order.acceptDeadline !== undefined && (
            <p className="text-sm font-semibold text-ink">
              Accept by {dateTimeFormat.format(order.acceptDeadline)}
            </p>
          )}
          <div className="flex flex-col items-start gap-3">
            <button
              className={primaryButton}
              disabled={busy !== null}
              onClick={() => run("accept")}
              type="button"
            >
              {busy === "accept" ? "Accepting…" : "Accept"}
            </button>
            {confirming ? (
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-sm text-ink">
                  Are you sure? The brand gets a full refund.
                </p>
                <button
                  className={secondaryButton}
                  disabled={busy !== null}
                  onClick={() => run("decline")}
                  type="button"
                >
                  {busy === "decline" ? "Declining…" : "Yes, decline"}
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
                Decline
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
          <p className="text-sm break-words text-ink">{statusLine}</p>
        </section>
      )}

      {!BEFORE_PRODUCTION.includes(order.status) && (
        <DeliveryPanel
          orderId={id}
          orderType={order.orderType}
          status={order.status}
          viewer="creator"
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
            viewer="creator"
          />
        )}

      {SHIPPED_PRODUCTS.includes(order.productType) &&
        !BEFORE_SHIPMENT.includes(order.status) && (
          <ShipmentPanel
            orderId={id}
            status={order.status}
            viewer="creator"
          />
        )}
    </div>
  );
}
