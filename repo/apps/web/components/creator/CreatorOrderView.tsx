"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useLayoutEffect, useState } from "react";

import { DeliveryPanel } from "@/components/orders/DeliveryPanel";
import { OfferPanel } from "@/components/orders/OfferPanel";
import { OrderNotes, useNewMessageCount } from "@/components/orders/OrderNotes";
import { OrderTabs } from "@/components/orders/OrderTabs";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { PostPanel } from "@/components/orders/PostPanel";
import { ShipmentPanel } from "@/components/orders/ShipmentPanel";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import type { Id } from "@/convex/_generated/dataModel";
import {
  EXTENSION_CHOICES_HOURS,
  EXTENSION_NOTE_MAX,
} from "@/convex/lib/config";
import { CAMPAIGN_CREATOR_TERMS } from "@/lib/campaignText";
import { dueText } from "@/lib/dueText";
import {
  SIMULATED_PAYMENT_NOTE,
  statusLabel,
  STATUS_TONES,
} from "@/lib/orderStatus";
import { userMessage } from "@/lib/userError";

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
  "offered",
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

// Closed without the full payment, so no "You receive" line.
const UNPAID_ENDS: string[] = [
  "declined",
  "expired",
  "cancelled",
  "refunded",
  "removed_early",
];

const PAY_MODEL_LABELS = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
};

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

// Timers 01: what the creator must send by the due time, per step.
const STEP_DUE_LABELS: Record<string, string> = {
  in_progress: "Send your first draft by",
  revision_requested: "Send your changes by",
  draft_approved: "Post by",
};

function hoursLabel(hours: number) {
  return hours % 24 === 0
    ? `${hours / 24} ${hours === 24 ? "day" : "days"}`
    : `${hours} hours`;
}

/** The current step's due time, the late line, and "Ask for more time". */
function StepClock({
  orderId,
  status,
  dueAt,
  overdue,
  orderType,
}: {
  orderId: Id<"orders">;
  orderType: string;
  status: string;
  dueAt: number;
  overdue: boolean;
}) {
  const open = useQuery(api.extensions.getOpen, { orderId });
  const request = useMutation(api.extensions.request);
  const [asking, setAsking] = useState(false);
  const [hours, setHours] = useState<number>(EXTENSION_CHOICES_HOURS[1]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canAsk = status === "in_progress" || status === "revision_requested";

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await request({ orderId, hours, note: note.trim() || undefined });
      setAsking(false);
      setNote("");
    } catch (caught) {
      setError(userMessage(caught, "Could not send your request."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} space-y-3`}>
      <p className="text-ink text-sm font-semibold">
        {status === "in_progress" && orderType === "deliver_to_brand"
          ? "Send your video by"
          : STEP_DUE_LABELS[status]}{" "}
        {dateTimeFormat.format(dueAt)}
        <span className="text-ink-soft font-normal"> ({dueText(dueAt)})</span>
      </p>
      {overdue && (
        <p className="text-danger text-sm" role="status">
          This is late. The brand can cancel the order.
        </p>
      )}
      {canAsk && open && (
        <p className="text-ink-soft text-sm">
          Waiting for the brand to answer your request for{" "}
          {hoursLabel(open.hours)} more.
        </p>
      )}
      {canAsk && open === null && !asking && (
        <Button
          className="w-full sm:w-auto"
          onClick={() => setAsking(true)}
          type="button"
          variant="secondary"
        >
          Ask for more time
        </Button>
      )}
      {canAsk && open === null && asking && (
        <div className="space-y-3">
          <fieldset>
            <legend className="text-ink text-sm font-semibold">
              How much more time?
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXTENSION_CHOICES_HOURS.map((choice) => (
                <button
                  aria-pressed={hours === choice}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium ${hours === choice ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                  key={choice}
                  onClick={() => setHours(choice)}
                  type="button"
                >
                  {hoursLabel(choice)}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Note for the brand (optional)
            </span>
            <textarea
              className={`${inputClass} py-3`}
              maxLength={EXTENSION_NOTE_MAX}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              value={note}
            />
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              className="w-full sm:w-auto"
              disabled={busy}
              onClick={send}
              type="button"
            >
              {busy ? "Sending…" : "Send request"}
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={busy}
              onClick={() => setAsking(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p className="text-danger text-sm break-words" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** The brand's logo through a signed URL, or its initials when there is none. */
function BrandLogo({ orderId, name }: { orderId: Id<"orders">; name: string }) {
  const getUrl = useAction(api.brandLogo.getUrl);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getUrl({ orderId })
      .then((result) => live && setUrl(result?.url ?? null))
      .catch(() => live && setUrl(null));
    return () => {
      live = false;
    };
  }, [getUrl, orderId]);

  if (url) {
    return (
      // A short-lived signed URL, so next/image optimisation does not apply.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        className="border-line size-10 shrink-0 rounded-xl border object-cover"
        src={url}
      />
    );
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className="bg-primary-soft text-primary flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
    >
      {initials}
    </span>
  );
}

export function CreatorOrderView({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getMine, { orderId });
  // Campaign orders only (10.5); null for a direct-hire order.
  const offer = useQuery(api.campaignOrders.getOffer, { orderId });
  // For the money totals, which tell a partial refund from a full one.
  const timeline = useQuery(api.orders.getTimeline, { orderId });
  const accept = useMutation(api.orders.accept);
  const decline = useMutation(api.orders.decline);

  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);
  const newMessages = useNewMessageCount(
    order && order.status !== "draft" ? (order._id as Id<"orders">) : null,
  );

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
        userMessage(
          caught,
          kind === "accept" ? "Could not accept." : "Could not decline.",
        ),
      );
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  }

  let statusLine = statusLabel(order.status, timeline?.money);

  if (order.status === "in_progress" && order.deliveryDeadline !== undefined) {
    statusLine = `Due ${dateTimeFormat.format(order.deliveryDeadline)}`;
  } else if (order.status === "awaiting_shipment") {
    statusLine = "Waiting for the brand to ship the product";
  } else if (order.status === "declined") {
    statusLine = "You declined this order";
  } else if (
    order.status === "awaiting_payment" &&
    order.payDeadline !== undefined
  ) {
    statusLine = `Price agreed. The brand pays by ${dateTimeFormat.format(order.payDeadline)}; work starts once they do.`;
  }

  // A campaign offer is the next step until accepted, then part of the details.
  const offerCard = offer ? (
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
  ) : null;
  const offerIsStep = order.status === "paid_in_escrow";

  const summary = (
    <section className={`${cardClass} [overflow-wrap:anywhere]`}>
      <div className="flex items-center gap-3">
        <BrandLogo name={order.businessName} orderId={order._id} />
        <p className="text-ink-soft text-sm">{order.businessName}</p>
      </div>
      <h2 className="text-ink mt-2 text-lg font-semibold">{order.title}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <StatusChip tone={STATUS_TONES[order.status]}>{statusLine}</StatusChip>
        {!UNPAID_ENDS.includes(order.status) && (
          <span className="text-ink">
            You receive{" "}
            <span className="font-semibold">
              <Money amount={order.price - order.platformFee} />
            </span>
          </span>
        )}
      </div>
    </section>
  );

  const details = (
    <>
      {!offerIsStep && offerCard}
      <section className={`${cardClass} [overflow-wrap:anywhere]`}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Order type</dt>
          <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
          {!UNPAID_ENDS.includes(order.status) && (
            <>
              <dt className="text-ink-soft">You receive</dt>
              <dd>
                <Money amount={order.price - order.platformFee} />
              </dd>
            </>
          )}
        </dl>
        <p className="text-ink-soft mt-2 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
        <div className="border-line mt-3 space-y-3 border-t pt-3 text-sm">
          {[
            ["Product", order.product],
            ["Goals", order.goals],
            ["Tone", order.tone],
            ["Requirements", order.requirements],
          ]
            .filter(([, text]) => text !== "")
            .map(([label, text]) => (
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
    </>
  );

  // Newest phase first, so the current step is at the top.
  const step = (
    <>
      {offerIsStep && offerCard}

      {order.status === "offered" ? (
        <OfferPanel
          countersLeft={order.countersLeft}
          offerBy={order.offerBy}
          offerExpiresAt={order.offerExpiresAt}
          orderId={id}
          otherName={order.businessName}
          price={order.price}
          viewer="creator"
        />
      ) : order.status === "paid_in_escrow" ? (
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

      {order.status === "in_progress" &&
        order.deliveryDeadline !== undefined && (
          <StepClock
            dueAt={order.deliveryDeadline}
            orderId={id}
            orderType={order.orderType}
            overdue={false}
            status={order.status}
          />
        )}
      {(order.status === "revision_requested" ||
        order.status === "draft_approved") &&
        order.stepDueAt !== undefined && (
          <StepClock
            dueAt={order.stepDueAt}
            orderId={id}
            orderType={order.orderType}
            overdue={order.stepOverdue}
            status={order.status}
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

      {!BEFORE_PRODUCTION.includes(order.status) && (
        <DeliveryPanel
          orderId={id}
          orderType={order.orderType}
          status={order.status}
          viewer="creator"
        />
      )}

      {SHIPPED_PRODUCTS.includes(order.productType) &&
        !BEFORE_SHIPMENT.includes(order.status) && (
          <ShipmentPanel orderId={id} status={order.status} viewer="creator" />
        )}
    </>
  );

  return (
    <OrderTabs
      details={details}
      messages={
        order.status === "draft" ? null : (
          <OrderNotes orderId={id} viewer="creator" />
        )
      }
      newMessages={newMessages}
      orderId={orderId}
      step={step}
      summary={summary}
      timeline={<OrderTimeline orderId={orderId} status={order.status} />}
    />
  );
}
