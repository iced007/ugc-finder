"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { SkeletonList } from "@/components/ui/States";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { orderTurn } from "@/convex/lib/orderTurn";
import { formatDate } from "@/lib/formatDate";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/lib/orderStatus";

type Order = NonNullable<
  FunctionReturnType<typeof api.orders.listForCreator>
>[number];

/** "Cancelled by the brand" and the like; other statuses read as they are. */
function closedLabel(order: Order) {
  const by = order.closed?.by;

  if (order.status === "declined") {
    return "Declined by you";
  }
  if (order.status !== "cancelled" || by === undefined || by === "system") {
    return STATUS_LABELS[order.status];
  }
  return `Cancelled by ${{ brand: "the brand", creator: "you", admin: "JORA" }[by]}`;
}

/** The date an open order turns on: reply by, pay by, posted, accept by, post by or due. */
function dateText(order: Order) {
  if (order.status === "offered") {
    return order.offerBy === "creator" || order.offerExpiresAt === undefined
      ? "Waiting for the brand"
      : `Reply by ${formatDate(order.offerExpiresAt)}`;
  }
  if (order.status === "awaiting_payment" && order.payDeadline !== undefined) {
    return `Brand pays by ${formatDate(order.payDeadline)}`;
  }
  if (order.postedAt !== null) {
    return `Posted ${formatDate(order.postedAt)}`;
  }
  if (order.status === "paid_in_escrow" && order.acceptDeadline !== undefined) {
    return `Accept by ${formatDate(order.acceptDeadline)}`;
  }
  if (order.orderType === "deliver_to_brand") {
    return `Due ${formatDate(order.deadline)}`;
  }
  const postBy =
    order.status === "draft_approved" ? order.stepDueAt : undefined;
  return `Post by ${formatDate(postBy ?? order.deadline)}`;
}

/** The creator's next move on an open order, or null. */
function actionFor(order: Order) {
  const step = orderTurn({
    status: order.status,
    payModel: order.isCampaign ? "fixed_bonus" : undefined,
    offerBy: order.offerBy,
    payDeadline: order.payDeadline,
  });
  return order.open && step.turn === "creator" ? step.label : null;
}

function OrderCard({ order, primary }: { order: Order; primary: boolean }) {
  const href = `/creator/orders/${order._id}`;
  const action = actionFor(order);
  const date = order.open
    ? dateText(order)
    : formatDate(order.closed?.at ?? order.deadline);

  return (
    // Without an action the title link covers the whole card.
    <li
      className={`border-line bg-card relative flex min-w-0 flex-wrap items-center gap-x-5 gap-y-4 rounded-(--radius-card) border p-4 sm:px-6 sm:py-5 ${action ? "" : "hover:bg-canvas"}`}
    >
      <div className="min-w-0 flex-[1_1_240px] [overflow-wrap:anywhere]">
        <h3>
          <Link
            className={`font-display flex min-h-11 items-center text-lg leading-snug font-bold ${action ? "hover:bg-canvas rounded-(--radius-control) -mx-2 w-fit max-w-full px-2" : "after:absolute after:inset-0"}`}
            href={href}
          >
            <span className="min-w-0">{order.title}</span>
          </Link>
        </h3>
        <p className="text-ink-soft text-[15px]">
          {order.businessName} · <Money amount={order.price} /> · {date}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {order.isCampaign ? <StatusChip tone="neutral">Campaign</StatusChip> : null}
          <StatusChip tone={STATUS_TONES[order.status]}>
            {order.open ? STATUS_LABELS[order.status] : closedLabel(order)}
          </StatusChip>
        </div>
        {order.status === "awaiting_payment" && (
          <p className="text-ink-soft mt-2 text-sm">
            {order.agreedAt !== undefined
              ? "Price agreed. Work starts once the brand pays."
              : "You can accept or decline once the brand has paid."}
          </p>
        )}
      </div>
      {action ? (
        <Button
          className="w-full sm:w-auto sm:min-w-44"
          href={href}
          size="lg"
          variant={primary ? "primary" : "secondary"}
        >
          {action}
        </Button>
      ) : (
        <svg
          aria-hidden="true"
          className="text-ink-soft size-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </li>
  );
}

export function IncomingOrderList() {
  const orders = useQuery(api.orders.listForCreator);

  if (orders === undefined) {
    return (
      <div className="mt-6">
        <SkeletonList rows={3} label="Loading orders…" />
      </div>
    );
  }

  if (orders === null) {
    return (
      <p className="text-ink-soft mt-6 text-sm">
        Please{" "}
        <Link
          className="inline-flex min-h-11 items-center font-semibold underline"
          href="/signin"
        >
          sign in
        </Link>{" "}
        as a creator to see orders.
      </p>
    );
  }

  if (orders.length === 0) {
    return (
      <p className="border-line bg-card text-ink-soft mt-7 rounded-(--radius-card) border p-8 text-center text-sm">
        No orders yet
      </p>
    );
  }

  const open = orders.filter((order) => order.open);
  const past = orders.filter((order) => !order.open);
  const firstAction = open.find((order) => actionFor(order) !== null);

  return (
    <div className="mt-7">
      {open.length === 0 ? (
        <p className="text-ink-soft text-sm">No open orders.</p>
      ) : (
        <ul className="rise-list space-y-3.5">
          {open.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              primary={order === firstAction}
            />
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="mt-7 mb-3 text-xl font-bold">Past orders</h2>
          <ul className="space-y-3.5">
            {past.map((order) => (
              <OrderCard key={order._id} order={order} primary={false} />
            ))}
          </ul>
        </section>
      )}
      <p className="text-ink-soft mt-4 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
    </div>
  );
}
