"use client";

import { useQuery } from "convex/react";
import Link from "next/link";

import { api } from "@/convex/_generated/api";
import { STATUS_LABELS } from "@/lib/orderStatus";

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

function TotalCard({
  label,
  amount,
  note,
}: {
  label: string;
  amount: number;
  note?: string;
}) {
  return (
    <div className="border-line bg-paper rounded-2xl border p-5">
      <p className="text-ink-soft text-sm">{label}</p>
      <p className="text-ink mt-1 text-2xl font-semibold break-words">
        {taka(amount)}
      </p>
      {note && <p className="text-ink-soft mt-2 text-sm leading-6">{note}</p>}
    </div>
  );
}

export function EarningsView() {
  const earnings = useQuery(api.earnings.getMine);

  if (earnings === undefined) {
    return <p className="text-ink-soft mt-6 text-sm">Loading earnings…</p>;
  }

  if (earnings === null) {
    return (
      <p className="text-ink-soft mt-6 text-sm">
        Please{" "}
        <Link
          className="inline-flex min-h-11 items-center font-semibold underline"
          href="/signin"
        >
          sign in
        </Link>{" "}
        as a creator to see earnings.
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TotalCard amount={earnings.paid} label="Paid to you" />
        <TotalCard
          amount={earnings.pending}
          label="Pending"
          note="Held in escrow. Released when the brand confirms, or automatically."
        />
      </div>
      <p className="text-ink-soft text-sm">
        Payments are simulated in this version. No real money moves.
      </p>
      {earnings.orders.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No earnings yet
        </p>
      ) : (
        <ul className="space-y-3">
          {earnings.orders.map((order) => (
            <li key={order._id}>
              <Link
                className="border-line bg-paper hover:bg-line/30 block min-h-11 rounded-2xl border p-4 [overflow-wrap:anywhere]"
                href={`/creator/orders/${order._id}`}
              >
                <h2 className="text-ink font-semibold">{order.title}</h2>
                <p className="text-ink-soft text-sm">{order.businessName}</p>
                <p className="text-ink mt-1 text-sm">
                  {STATUS_LABELS[order.status]}
                </p>
                <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  {[
                    ["Paid", order.paid],
                    ["Pending", order.pending],
                  ].map(([label, amount]) => (
                    <div className="flex gap-2" key={label}>
                      <dt className="text-ink-soft">{label}</dt>
                      <dd className="text-ink font-semibold">
                        {taka(Number(amount))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
