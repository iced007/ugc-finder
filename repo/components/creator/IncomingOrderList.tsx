"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useId, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { STATUS_TONES } from "@/lib/orderStatus";

type Order = NonNullable<
  FunctionReturnType<typeof api.orders.listForCreator>
>[number];

const ORDER_TYPE_LABELS: Record<Order["orderType"], string> = {
  post_on_page: "Post on your page",
  deliver_to_brand: "Deliver to brand",
  both: "Post on your page and deliver to brand",
};

const PRODUCT_TYPE_LABELS: Record<Order["productType"], string> = {
  none: "No product",
  reimbursed: "Product cost reimbursed",
  keep: "You keep the product",
  return_required: "Return required",
};

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

function statusLabel(order: Order) {
  if (order.status === "awaiting_payment") {
    return "Waiting for brand payment";
  }

  if (order.status === "paid_in_escrow" && order.acceptDeadline !== undefined) {
    return `Paid — accept by ${dateFormat.format(order.acceptDeadline)}`;
  }

  return order.status.replaceAll("_", " ");
}

function OrderCard({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const briefId = useId();

  return (
    <li className="border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]">
      <p className="text-ink-soft text-sm">{order.businessName}</p>
      <h2 className="text-lg font-semibold">
        <Link
          className="flex min-h-11 items-center underline-offset-2 hover:underline"
          href={`/creator/orders/${order._id}`}
        >
          {order.title}
        </Link>
      </h2>
      <div className="mt-1">
        <StatusChip tone={STATUS_TONES[order.status]}>
          {statusLabel(order)}
        </StatusChip>
      </div>
      {order.status === "awaiting_payment" && (
        <p className="text-ink-soft mt-2 text-sm">
          You can accept or decline once the brand has paid.
        </p>
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">Order type</dt>
        <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
        <dt className="text-ink-soft">Price</dt>
        <dd>
          <Money amount={order.price} />
        </dd>
        <dt className="text-ink-soft">Deadline</dt>
        <dd>{new Date(order.deadline).toLocaleDateString("en-GB")}</dd>
        <dt className="text-ink-soft">Product type</dt>
        <dd>
          {PRODUCT_TYPE_LABELS[order.productType]}
          {order.declaredValue !== undefined && (
            <>
              {" (declared value "}
              <Money amount={order.declaredValue} />
              {")"}
            </>
          )}
        </dd>
      </dl>
      <Button className="mt-3 w-full" href={`/creator/orders/${order._id}`}>
        Open order
      </Button>
      <Button
        aria-controls={briefId}
        aria-expanded={open}
        className="mt-3 w-full sm:hidden"
        onClick={() => setOpen(!open)}
        type="button"
        variant="secondary"
      >
        {open ? "Hide brief" : "Show brief"}
      </Button>
      <div
        className={`border-line mt-3 space-y-3 border-t pt-3 text-sm sm:block ${open ? "block" : "hidden"}`}
        id={briefId}
      >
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
    </li>
  );
}

export function IncomingOrderList() {
  const orders = useQuery(api.orders.listForCreator);

  if (orders === undefined) {
    return <p className="text-ink-soft mt-6 text-sm">Loading orders…</p>;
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
      <p className="bg-paper text-ink-soft mt-6 rounded-2xl p-4 text-sm">
        No orders yet
      </p>
    );
  }

  return (
    <ul className="rise-list mt-6 grid items-start gap-4 sm:grid-cols-2">
      {orders.map((order) => (
        <OrderCard key={order._id} order={order} />
      ))}
    </ul>
  );
}
