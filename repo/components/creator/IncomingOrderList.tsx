"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useId, useState } from "react";

import { api } from "@/convex/_generated/api";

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

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

function OrderCard({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const briefId = useId();

  return (
    <li className="min-w-0 rounded-2xl border border-line bg-paper p-4 [overflow-wrap:anywhere]">
      <p className="text-sm text-ink-soft">{order.businessName}</p>
      <h2 className="text-lg font-semibold">{order.title}</h2>
      <span className="mt-2 inline-block rounded-full bg-pending-soft px-3 py-1 text-xs font-semibold text-pending">
        {order.status === "awaiting_payment"
          ? "Waiting for brand payment"
          : order.status}
      </span>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">Order type</dt>
        <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
        <dt className="text-ink-soft">Price</dt>
        <dd>{taka(order.price)}</dd>
        <dt className="text-ink-soft">Deadline</dt>
        <dd>{new Date(order.deadline).toLocaleDateString("en-GB")}</dd>
        <dt className="text-ink-soft">Product type</dt>
        <dd>
          {PRODUCT_TYPE_LABELS[order.productType]}
          {order.declaredValue !== undefined &&
            ` (declared value ${taka(order.declaredValue)})`}
        </dd>
      </dl>
      <button
        aria-controls={briefId}
        aria-expanded={open}
        className="mt-3 min-h-11 w-full rounded-full border border-line px-4 text-sm font-semibold sm:hidden"
        onClick={() => setOpen(!open)}
        type="button"
      >
        {open ? "Hide brief" : "Show brief"}
      </button>
      <div
        className={`mt-3 space-y-3 border-t border-line pt-3 text-sm sm:block ${open ? "block" : "hidden"}`}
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
    </li>
  );
}

export function IncomingOrderList() {
  const orders = useQuery(api.orders.listForCreator);

  if (orders === undefined) {
    return <p className="mt-6 text-sm text-ink-soft">Loading orders…</p>;
  }

  if (orders === null) {
    return (
      <p className="mt-6 text-sm text-ink-soft">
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
      <p className="mt-6 rounded-2xl bg-paper p-4 text-sm text-ink-soft">
        No orders yet
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-ink-soft">
        You can accept or decline once the brand has paid.
      </p>
      <ul className="grid items-start gap-4 sm:grid-cols-2">
        {orders.map((order) => (
          <OrderCard key={order._id} order={order} />
        ))}
      </ul>
    </div>
  );
}
