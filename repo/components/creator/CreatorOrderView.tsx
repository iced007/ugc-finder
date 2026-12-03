"use client";

import { useMutation, useQuery } from "convex/react";
import { useLayoutEffect, useState } from "react";

import { DeliveryPanel } from "@/components/orders/DeliveryPanel";
import { OrderNotes } from "@/components/orders/OrderNotes";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { PostPanel } from "@/components/orders/PostPanel";
import { ShipmentPanel } from "@/components/orders/ShipmentPanel";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import type { Id } from "@/convex/_generated/dataModel";
import { CAMPAIGN_CREATOR_TERMS } from "@/lib/campaignText";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/lib/orderStatus";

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

const PAY_MODEL_LABELS = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
};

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

export function CreatorOrderView({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getMine, { orderId });
  // Campaign orders only (10.5); null for a direct-hire order.
  const offer = useQuery(api.campaignOrders.getOffer, { orderId });
  const accept = useMutation(api.orders.accept);
  const decline = useMutation(api.orders.decline);

  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);

  if (order === undefined) {
    return <p className="text-ink-soft mt-6 text-sm">Loading…</p>;
  }

  if (order === null || order.viewer !== "creator") {
    return (
      <div className={`${cardClass} mt-6 text-center`}>
        <p className="text-ink-soft text-sm">Order not found</p>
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
        <p className="text-ink-soft text-sm">{order.businessName}</p>
        <h2 className="text-ink text-lg font-semibold">{order.title}</h2>
        <div className="mt-2">
          <StatusChip tone={STATUS_TONES[order.status]}>
            {statusLine}
          </StatusChip>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Order type</dt>
          <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
          <dt className="text-ink-soft">You receive</dt>
          <dd>
            <Money amount={order.price - order.platformFee} />
          </dd>
        </dl>
        <p className="text-ink-soft mt-2 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
        <div className="border-line mt-3 space-y-3 border-t pt-3 text-sm">
          {[
            ["Product", order.product],
            ["Goals", order.goals],
            ["Tone", order.tone],
            ["Requirements", order.requirements],
          ].map(([label, text]) => (
            <div key={label}>
              <h3 className="font-semibold">{label}</h3>
              <p className="text-ink-soft whitespace-pre-line">{text}</p>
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

      {offer && (
        <section className={`${cardClass} [overflow-wrap:anywhere]`}>
          <h2 className="text-ink text-base font-semibold">
            Campaign offer: {offer.campaignTitle}
          </h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-ink-soft">Pay model</dt>
            <dd>{PAY_MODEL_LABELS[offer.payModel]}</dd>
            <dt className="text-ink-soft">Pay days</dt>
            <dd>{offer.terms.payDays}</dd>
            {offer.terms.fixedPrice !== undefined && (
              <>
                <dt className="text-ink-soft">Fixed price</dt>
                <dd>
                  <Money amount={offer.terms.fixedPrice} />
                </dd>
              </>
            )}
            {offer.terms.bonus !== undefined && (
              <>
                <dt className="text-ink-soft">Bonus</dt>
                <dd>
                  <Money amount={offer.terms.bonus} />
                </dd>
              </>
            )}
            {offer.terms.maxPrice !== undefined && (
              <>
                <dt className="text-ink-soft">Max price</dt>
                <dd>
                  <Money amount={offer.terms.maxPrice} />
                </dd>
              </>
            )}
            {offer.terms.ratePer1k !== undefined && (
              <>
                <dt className="text-ink-soft">Per 1,000 views</dt>
                <dd>
                  <Money amount={offer.terms.ratePer1k} />
                </dd>
              </>
            )}
            {offer.terms.viewTarget !== undefined && (
              <>
                <dt className="text-ink-soft">View target</dt>
                <dd>{offer.terms.viewTarget.toLocaleString("en-GB")} views</dd>
              </>
            )}
            <dt className="text-ink-soft">Maximum earning</dt>
            <dd>
              <Money amount={offer.maxEarning} /> before the platform fee
            </dd>
          </dl>
          <p className="bg-pending-soft text-pending mt-3 rounded-(--radius-control) p-3 text-sm">
            {CAMPAIGN_CREATOR_TERMS}
          </p>
        </section>
      )}

      {order.status === "paid_in_escrow" ? (
        <section className={`${cardClass} space-y-4`}>
          {order.acceptDeadline !== undefined && (
            <p className="text-ink text-sm font-semibold">
              Accept by {dateTimeFormat.format(order.acceptDeadline)}
            </p>
          )}
          <div className="flex flex-col items-start gap-3">
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => run("accept")}
              type="button"
            >
              {busy === "accept" ? "Accepting…" : "Accept"}
            </Button>
            {confirming ? (
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                <p className="text-ink text-sm">
                  Are you sure? The brand gets a full refund.
                </p>
                <Button
                  className="w-full sm:w-auto"
                  disabled={busy !== null}
                  onClick={() => run("decline")}
                  type="button"
                  variant="secondary"
                >
                  {busy === "decline" ? "Declining…" : "Yes, decline"}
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
                Decline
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
          <p className="text-ink text-sm break-words">{statusLine}</p>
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
          <ShipmentPanel orderId={id} status={order.status} viewer="creator" />
        )}
    </div>
  );
}
