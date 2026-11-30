"use client";

import { usePaginatedQuery } from "convex/react";
import { useState } from "react";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ADMIN_PAGE_SIZE } from "@/convex/lib/config";
import { STATUS_LABELS } from "@/lib/orderStatus";

type Status = Doc<"orders">["status"];

const ORDER_TYPE_LABELS: Record<Doc<"orders">["orderType"], string> = {
  post_on_page: "Post on page",
  deliver_to_brand: "Deliver to brand",
  both: "Both",
};

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const taka = (amount: number) => `৳${amount.toLocaleString("en-US")}`;

/**
 * Every order, newest first, optionally in one status. With `party`, only that
 * brand's or creator's orders.
 */
export function OrderList({
  onShowActivity,
  party,
}: {
  onShowActivity: (orderId: Id<"orders">) => void;
  party?: { side: "brand" | "creator"; userId: Id<"users"> };
}) {
  // "" is every status.
  const [status, setStatus] = useState<Status | "">("");
  const {
    results,
    status: paging,
    loadMore,
  } = usePaginatedQuery(
    api.admin.listOrders,
    { status: status || undefined, party },
    { initialNumItems: ADMIN_PAGE_SIZE },
  );

  return (
    <div className="space-y-4">
      <label className="block" hidden={party !== undefined}>
        <span className="text-ink text-sm font-semibold">Status</span>
        <select
          className="border-line bg-paper text-ink mt-2 block min-h-11 w-full rounded-xl border px-3 text-base sm:w-72 sm:text-sm"
          onChange={(event) =>
            setStatus(event.currentTarget.value as Status | "")
          }
          value={status}
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {paging === "LoadingFirstPage" ? (
        <p className="text-ink-soft text-sm">Loading orders…</p>
      ) : results.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No orders
        </p>
      ) : (
        <ul className="space-y-4">
          {results.map((order) => (
            <li
              className="border-line bg-paper space-y-3 rounded-2xl border p-4 [overflow-wrap:anywhere]"
              key={order._id}
            >
              <div>
                <h2 className="text-lg font-semibold">{order.title}</h2>
                <p className="text-ink-soft text-sm">
                  {order.businessName} → {order.displayName}
                </p>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                {[
                  ["Type", ORDER_TYPE_LABELS[order.orderType]],
                  ["Price", taka(order.price)],
                  ["Held now", taka(order.held)],
                  ["Status", STATUS_LABELS[order.status]],
                  ["Created", dateTimeFormat.format(order.createdAt)],
                ].map(([label, value]) => (
                  <div className="contents" key={label}>
                    <dt className="text-ink-soft">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <button
                className="border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold sm:w-auto"
                onClick={() => onShowActivity(order._id)}
                type="button"
              >
                Activity
              </button>
            </li>
          ))}
        </ul>
      )}

      {(paging === "CanLoadMore" || paging === "LoadingMore") && (
        <button
          className="border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto"
          disabled={paging === "LoadingMore"}
          onClick={() => loadMore(ADMIN_PAGE_SIZE)}
          type="button"
        >
          {paging === "LoadingMore" ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
