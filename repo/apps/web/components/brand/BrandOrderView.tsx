"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";

import { DeliveryPanel } from "@/components/orders/DeliveryPanel";
import { OfferPanel } from "@/components/orders/OfferPanel";
import { OrderNotes, useNewMessageCount } from "@/components/orders/OrderNotes";
import { OrderTabs } from "@/components/orders/OrderTabs";
import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { PostPanel } from "@/components/orders/PostPanel";
import { RatingPanel } from "@/components/orders/RatingPanel";
import { ShipmentPanel } from "@/components/orders/ShipmentPanel";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { EXTENSION_CHOICES_HOURS } from "@/convex/lib/config";
import { dueText } from "@/lib/dueText";
import {
  SIMULATED_PAYMENT_NOTE,
  statusLabel,
  STATUS_TONES,
} from "@/lib/orderStatus";
import { userMessage } from "@/lib/userError";

const ORDER_TYPE_LABELS = {
  post_on_page: "Post on creator's page",
  deliver_to_brand: "Video file delivery",
  both: "Post and video file",
};

// Refund rules from docs/v2/tech-stack.md section 9.
const REFUND_RULES = [
  "Creator declines, never accepts, never delivers or misses the draft deadline: full refund.",
  "Creator is late with the changes or the post: you are warned and may cancel for a full refund.",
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
// `?payment=` on the way back from SSLCommerz (convex/http.ts).
type PaymentReturn = "success" | "failed" | "cancelled";

function isPaymentReturn(value: string | null): value is PaymentReturn {
  return value === "success" || value === "failed" || value === "cancelled";
}

// Closed without the full payment, so no "Creator gets" line.
const UNPAID_ENDS: string[] = [
  "declined",
  "expired",
  "cancelled",
  "refunded",
  "removed_early",
];

// Orders the brand can rate (7.5b).
const FINISHED: string[] = ["completed", "paid_out"];

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

// Timers 01: what the creator must send by the due time, per step.
const STEP_DUE_TEXT: Record<string, string> = {
  in_progress: "send the first draft",
  revision_requested: "send the changes",
  draft_approved: "send the post link",
};

function hoursLabel(hours: number) {
  return hours % 24 === 0
    ? `${hours / 24} ${hours === 24 ? "day" : "days"}`
    : `${hours} hours`;
}

/**
 * The creator's due time, their request for more time, "Give more time" on
 * the draft and revision steps, and "Cancel and refund" once a step is late.
 */
function StepClock({
  orderId,
  status,
  dueAt,
  overdue,
  creatorName,
}: {
  orderId: Id<"orders">;
  status: string;
  dueAt: number;
  overdue: boolean;
  creatorName: string;
}) {
  const open = useQuery(api.extensions.getOpen, { orderId });
  const timeline = useQuery(api.orders.getTimeline, { orderId });
  const grant = useMutation(api.extensions.grant);
  const declineRequest = useMutation(api.extensions.decline);
  const cancelOverdue = useMutation(api.orders.cancelOverdue);
  const [giving, setGiving] = useState(false);
  const [hours, setHours] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canExtend = status === "in_progress" || status === "revision_requested";
  const chosen = hours ?? open?.hours ?? EXTENSION_CHOICES_HOURS[1];
  const refund = timeline?.money.remaining;

  async function act(kind: string, action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
      setGiving(false);
      setHours(null);
      setCancelling(false);
    } catch (caught) {
      setError(userMessage(caught, "Something went wrong. Try again."));
    } finally {
      setBusy(null);
    }
  }

  const chooser = (
    <fieldset>
      <legend className="text-ink text-sm font-semibold">
        How much more time?
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {EXTENSION_CHOICES_HOURS.map((choice) => (
          <button
            aria-pressed={chosen === choice}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium ${chosen === choice ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
            key={choice}
            onClick={() => setHours(choice)}
            type="button"
          >
            {hoursLabel(choice)}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const giveButton = (
    <Button
      className="w-full sm:w-auto"
      disabled={busy !== null}
      onClick={() => act("grant", () => grant({ orderId, hours: chosen }))}
      type="button"
    >
      {busy === "grant" ? "Saving…" : `Give ${hoursLabel(chosen)} more`}
    </Button>
  );

  return (
    <section className={`${cardClass} space-y-3 [overflow-wrap:anywhere]`}>
      <p className="text-ink text-sm font-semibold">
        {creatorName} has until {dateTimeFormat.format(dueAt)} to{" "}
        {STEP_DUE_TEXT[status]}
        <span className="text-ink-soft font-normal"> ({dueText(dueAt)})</span>
      </p>

      {overdue && (
        <div className="space-y-2">
          <p className="text-danger text-sm" role="status">
            {creatorName} is late. You can wait, or cancel the order and get
            back what is on hold.
          </p>
          {cancelling ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <p className="text-ink text-sm">
                Cancel and refund{" "}
                {refund === undefined ? "the amount on hold" : taka(refund)} to
                you?
              </p>
              <Button
                className="w-full sm:w-auto"
                disabled={busy !== null}
                onClick={() => act("cancel", () => cancelOverdue({ orderId }))}
                type="button"
                variant="secondary"
              >
                {busy === "cancel" ? "Cancelling…" : "Yes, cancel and refund"}
              </Button>
              <Button
                className="w-full sm:w-auto"
                disabled={busy !== null}
                onClick={() => setCancelling(false)}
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
              onClick={() => setCancelling(true)}
              type="button"
              variant="secondary"
            >
              Cancel and refund
            </Button>
          )}
        </div>
      )}

      {canExtend && open && (
        <div className="space-y-3">
          <p className="text-ink text-sm">
            {creatorName} asks for {hoursLabel(open.hours)} more.
          </p>
          {open.note && (
            <p className="text-ink-soft text-sm break-words">“{open.note}”</p>
          )}
          {chooser}
          <div className="flex flex-col gap-2 sm:flex-row">
            {giveButton}
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => act("decline", () => declineRequest({ orderId }))}
              type="button"
              variant="secondary"
            >
              {busy === "decline" ? "Declining…" : "Decline"}
            </Button>
          </div>
        </div>
      )}

      {canExtend && open === null && !giving && (
        <Button
          className="w-full sm:w-auto"
          onClick={() => setGiving(true)}
          type="button"
          variant="secondary"
        >
          Give more time
        </Button>
      )}
      {canExtend && open === null && giving && (
        <div className="space-y-3">
          {chooser}
          <div className="flex flex-col gap-2 sm:flex-row">
            {giveButton}
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => setGiving(false)}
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

/** The creator's photo through a signed URL, or initials until it loads. */
function CreatorAvatar({
  name,
  profileId,
}: {
  name: string;
  profileId: string;
}) {
  const getUrls = useAction(api.creatorPhoto.getUrls);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getUrls({ profileIds: [profileId] })
      .then((result) => live && setUrl(result[0]?.url ?? null))
      .catch(() => live && setUrl(null));
    return () => {
      live = false;
    };
  }, [getUrls, profileId]);

  return <Avatar name={name} url={url} />;
}

export function BrandOrderView({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getMine, { orderId });
  // For the money totals, which tell a partial refund from a full one.
  const timeline = useQuery(api.orders.getTimeline, { orderId });
  const latestPayment = useQuery(api.payments.latestForOrder, { orderId });
  const startCheckout = useAction(api.payments.startCheckout);
  const cancel = useMutation(api.orders.cancel);

  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from SSLCommerz with ?payment=…: read it once. The page shows
  // "Loading…" until the order arrives, so the server render never uses it.
  const [returned] = useState<PaymentReturn | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }
    const result = new URL(window.location.href).searchParams.get("payment");
    return isPaymentReturn(result) ? result : null;
  });

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);

  // Drop ?payment= from the address once it has been read.
  useEffect(() => {
    const url = new URL(window.location.href);

    if (url.searchParams.has("payment")) {
      url.searchParams.delete("payment");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
  }, []);
  const newMessages = useNewMessageCount(
    order && order.status !== "draft" ? (order._id as Id<"orders">) : null,
  );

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
      if (kind === "pay") {
        const { url } = await startCheckout({ orderId: id });
        // Stays busy while the browser leaves for the SSLCommerz page.
        window.location.href = url;
        return;
      }
      await cancel({ orderId: id });
    } catch (caught) {
      setError(
        userMessage(
          caught,
          kind === "pay" ? "Could not start the payment." : "Could not cancel.",
        ),
      );
    }
    setBusy(null);
    setConfirming(false);
  }

  const unpaid = order.status === "awaiting_payment";
  const checking =
    latestPayment?.status === "review" ||
    latestPayment?.status === "needs_refund";
  const paymentNote = checking
    ? "We are checking this payment. Contact support if it takes more than a day."
    : !unpaid
      ? null
      : returned === "failed" ||
          (returned === "success" && latestPayment?.status === "failed")
        ? "Payment failed. Nothing was charged."
        : returned === "cancelled"
          ? "Payment cancelled."
          : returned === "success"
            ? "Confirming your payment…"
            : null;
  const needsProfile =
    error !== null && /brand profile|email to your account/.test(error);

  const summary = (
    <section className={`${cardClass} [overflow-wrap:anywhere]`}>
      <h2 className="text-ink font-semibold">{order.title}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <StatusChip tone={STATUS_TONES[order.status]}>
          {statusLabel(order.status, timeline?.money)}
        </StatusChip>
        <span className="flex min-w-0 items-center gap-2">
          {order.creatorProfileId !== null && (
            <CreatorAvatar
              name={order.displayName}
              profileId={order.creatorProfileId}
            />
          )}
          <span className="min-w-0">{order.displayName}</span>
        </span>
        <span className="text-ink font-semibold">
          <Money amount={order.price} />
        </span>
      </div>
      {!UNPAID_ENDS.includes(order.status) && (
        <p className="text-ink-soft mt-1 text-sm">
          Creator gets <Money amount={order.price - order.platformFee} /> after
          JORA&apos;s fee
        </p>
      )}
    </section>
  );

  const details = (
    <section className={cardClass}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">Creator</dt>
        <dd className="break-words">{order.displayName}</dd>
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
  );

  // Newest phase first, so the current step is at the top.
  const step = (
    <>
      {paymentNote && (
        <section className={cardClass} role="status">
          <p
            className={`text-sm break-words ${paymentNote.startsWith("Payment failed") ? "text-danger" : "text-ink"}`}
          >
            {paymentNote}
          </p>
        </section>
      )}
      {order.status === "offered" ? (
        <OfferPanel
          countersLeft={order.countersLeft}
          offerBy={order.offerBy}
          offerExpiresAt={order.offerExpiresAt}
          orderId={id}
          otherName={order.displayName}
          price={order.price}
          viewer="brand"
        />
      ) : order.status === "awaiting_payment" ? (
        <section className={`${cardClass} space-y-4`}>
          {order.payDeadline !== undefined && (
            <p className="text-ink text-sm font-semibold">
              {order.displayName} agreed to {taka(order.price)}. Pay by{" "}
              {dateTimeFormat.format(order.payDeadline)}
              <span className="text-ink-soft font-normal">
                {" "}
                ({dueText(order.payDeadline)})
              </span>
              , or the offer expires. Work starts as soon as you pay.
            </p>
          )}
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
              loading={busy === "pay"}
              onClick={() => run("pay")}
              type="button"
            >
              {`Pay ${taka(order.price)} with SSLCommerz (sandbox)`}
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
            {needsProfile && (
              <Link
                className="text-accent-ink inline-flex min-h-11 items-center text-sm font-medium underline"
                href="/brand/profile"
              >
                Go to your profile
              </Link>
            )}
          </div>
        </section>
      ) : (
        <section className={cardClass}>
          <p className="text-ink text-sm break-words">
            {order.status === "paid_in_escrow" &&
            order.acceptDeadline !== undefined
              ? `${taka(order.price)} on hold for this order. ${order.displayName} has until ${dateTimeFormat.format(order.acceptDeadline)} to accept.`
              : statusLabel(order.status, timeline?.money)}
          </p>
        </section>
      )}

      {order.status === "in_progress" &&
        order.deliveryDeadline !== undefined && (
          <StepClock
            creatorName={order.displayName}
            dueAt={order.deliveryDeadline}
            orderId={id}
            overdue={false}
            status={order.status}
          />
        )}
      {(order.status === "revision_requested" ||
        order.status === "draft_approved") &&
        order.stepDueAt !== undefined && (
          <StepClock
            creatorName={order.displayName}
            dueAt={order.stepDueAt}
            orderId={id}
            overdue={order.stepOverdue}
            status={order.status}
          />
        )}

      {FINISHED.includes(order.status) && <RatingPanel orderId={id} />}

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

      {!BEFORE_PRODUCTION.includes(order.status) && (
        <DeliveryPanel
          orderId={id}
          orderType={order.orderType}
          status={order.status}
          viewer="brand"
        />
      )}

      {SHIPPED_PRODUCTS.includes(order.productType) &&
        !BEFORE_SHIPMENT.includes(order.status) && (
          <ShipmentPanel orderId={id} status={order.status} viewer="brand" />
        )}
    </>
  );

  return (
    <OrderTabs
      details={details}
      messages={
        order.status === "draft" ? null : (
          <OrderNotes orderId={id} viewer="brand" />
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
