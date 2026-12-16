"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";

import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { UPFRONT_PERCENT } from "@/convex/lib/config";
import { formatDate } from "@/lib/formatDate";
import {
  isPartRefund,
  refundSplitText,
  SIMULATED_PAYMENT_NOTE,
} from "@/lib/orderStatus";

type Timeline = NonNullable<
  FunctionReturnType<typeof api.orders.getTimeline>
>;

type Step = {
  label: string;
  /** "order" and "paid" steps are done; "todo" is still to come. */
  tone: "order" | "paid" | "todo";
  note?: React.ReactNode;
  amount?: number;
  live?: boolean;
};

const PLATFORMS = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
} as const;
const ENDED = [
  "declined",
  "expired",
  "cancelled",
  "refunded",
  "removed_early",
];
const KNOTS = {
  order: "border-thread bg-thread",
  paid: "border-success bg-success",
  todo: "border-field bg-card",
};
const cardClass = "border-line bg-card rounded-(--radius-card) border p-4";

function stepsFor(order: Timeline): Step[] {
  const { status, post, money, split, price, viewer } = order;
  const at = (to: string) =>
    [...order.events].reverse().find((event) => event.to === to)?.createdAt;
  const dated = (time: number | undefined) =>
    time === undefined ? undefined : formatDate(time);

  const hired = money.held > 0;
  const approved =
    post !== null ||
    at("draft_approved") !== undefined ||
    status === "draft_approved";
  // Only the report-window release: a dispute settlement releases money too.
  const firstPaid =
    money.released > 0 &&
    (at("live_period") !== undefined ||
      status === "live_period" ||
      status === "completed");
  const restPaid = status === "completed";
  // A waiting report or a dispute stops both payments until an admin decides.
  const paused = status === "disputed" || post?.reportWaiting === true;
  // The server's report-window timer, set once the post is added.
  const firstDate = firstPaid
    ? at("live_period")
    : post === null || order.autoApproveAt === null
      ? undefined
      : order.autoApproveAt;
  const restDate = restPaid ? at("completed") : (post?.liveUntil ?? undefined);
  const upcoming = (time: number | undefined) =>
    paused ? "Paused" : dated(time);

  const steps: Step[] = [
    {
      label: "Hired",
      tone: hired ? "order" : "todo",
      note: hired ? (
        <>
          {dated(at("paid_in_escrow"))}
          {at("paid_in_escrow") !== undefined && " · "}
          {viewer === "brand" ? "you" : "the brand"} paid{" "}
          <Money amount={price} />, JORA holds it
        </>
      ) : undefined,
    },
    {
      label: "Draft approved",
      tone: approved ? "order" : "todo",
      note: dated(at("draft_approved")),
    },
    {
      label: "Posted",
      tone: post === null ? "todo" : "order",
      note:
        post === null
          ? undefined
          : `${formatDate(post.postedAt)} · ${PLATFORMS[post.platform]}`,
      live: status === "live_period",
    },
  ];

  // An admin's dispute decision closed the order: one step for where it went.
  if (status === "refunded") {
    const brand = viewer === "brand";
    return [
      ...steps,
      {
        label: "Dispute settled",
        tone: "order",
        note: (
          <>
            {dated(at("refunded"))}
            {at("refunded") !== undefined && " · "}
            <Money amount={money.refunded} /> back to{" "}
            {brand ? "you" : "the brand"} · <Money amount={money.released} />{" "}
            paid to {brand ? "the creator" : "you"} ·{" "}
            <Money amount={money.fees} /> JORA fee
          </>
        ),
      },
    ];
  }

  return [
    ...steps,
    {
      label: "First part paid",
      tone: firstPaid ? "paid" : "todo",
      note: [
        firstPaid ? dated(firstDate) : upcoming(firstDate),
        `${UPFRONT_PERCENT}%`,
      ]
        .filter(Boolean)
        .join(" · "),
      amount: split.upfrontRelease,
    },
    {
      label: "The rest",
      tone: restPaid ? "paid" : "todo",
      note: [
        restPaid ? dated(restDate) : upcoming(restDate),
        `${100 - UPFRONT_PERCENT}%`,
      ]
        .filter(Boolean)
        .join(" · "),
      amount: split.finalRelease,
    },
  ];
}

/** The sentence under the money: what happens to the part still held. */
function outlook(order: Timeline) {
  const { status, post, money, viewer } = order;
  const brand = viewer === "brand";

  if (isPartRefund(status, money)) {
    return refundSplitText(money, viewer);
  }
  if (ENDED.includes(status)) {
    return money.refunded > 0 ? (
      <>
        <Money amount={money.refunded} /> went back to{" "}
        {brand ? "you" : "the brand"}.
      </>
    ) : null;
  }
  if (status === "completed") {
    return null;
  }
  if (status === "disputed" || post?.reportWaiting) {
    return "Payments are paused while JORA checks a problem.";
  }

  const when = post?.liveUntil
    ? `on ${formatDate(post.liveUntil)}, when`
    : "when";
  const early = brand
    ? "you get back what is still held"
    : "what is still held goes back to the brand";

  return `The rest is paid ${when} the live period ends. If the post comes down early, ${early}.`;
}

/** Where a direct-hire post order has got to, and its money. */
export function OrderProgress({ orderId }: { orderId: string }) {
  const order = useQuery(api.orders.getTimeline, { orderId });

  if (!order || order.orderType !== "post_on_page" || order.isCampaign) {
    return null;
  }

  const ended = ENDED.includes(order.status);
  // An ended order has nothing still coming up.
  const steps = stepsFor(order).filter(
    (step) => !ended || step.tone !== "todo",
  );
  const line = outlook(order);
  const money = [
    { label: "Order total", amount: order.price },
    {
      label: `Paid to ${order.viewer === "creator" ? "you" : order.creatorName}`,
      amount: order.money.released,
      className: "text-success",
    },
    { label: "Still held", amount: order.money.remaining },
  ];

  return (
    <>
      <section className={cardClass}>
        <h2 className="text-ink text-[17px] font-bold">Where it&apos;s got to</h2>
        <ol className="mt-3">
          {steps.map((step, index) => (
            <li className="flex min-h-13 gap-3" key={step.label}>
              <div
                aria-hidden="true"
                className="flex w-4 flex-col items-center"
              >
                <span
                  className={`mt-0.5 size-4 shrink-0 rounded-full border-2 ${KNOTS[step.tone]}`}
                />
                {index < steps.length - 1 && (
                  <span className="bg-line my-0.5 w-0.5 flex-1" />
                )}
              </div>
              <div
                className={`flex min-w-0 flex-1 justify-between gap-2 pb-3 ${step.tone === "todo" ? "text-ink-soft" : "text-ink"}`}
              >
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                    {step.tone !== "todo" && (
                      <span className="sr-only">Done:</span>
                    )}
                    {step.label}
                    {step.live && <StatusChip tone="live">Live</StatusChip>}
                  </p>
                  <p className="text-ink-soft text-[13px]">
                    {step.tone === "todo" && "Coming up"}
                    {step.tone === "todo" && step.note ? " · " : ""}
                    {step.note}
                  </p>
                </div>
                {step.amount !== undefined && (
                  <span className="shrink-0 text-[15px] font-semibold">
                    <Money amount={step.amount} />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
      <dl className={`${cardClass} grid grid-cols-3 gap-2`}>
        {money.map(({ label, amount, className }) => (
          <div className="min-w-0 [overflow-wrap:anywhere]" key={label}>
            <dt className="text-ink-soft text-xs font-medium">{label}</dt>
            <dd className={`mt-0.5 text-lg font-semibold ${className ?? ""}`}>
              <Money amount={amount} />
            </dd>
          </div>
        ))}
      </dl>
      <div>
        {line && <p className="text-ink-soft text-sm">{line}</p>}
        <p className="text-ink-soft mt-1 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
      </div>
    </>
  );
}
