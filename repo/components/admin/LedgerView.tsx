"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { useState } from "react";

import { api } from "@/convex/_generated/api";
import { ADMIN_PAGE_SIZE, LEDGER_RANGE_DAYS } from "@/convex/lib/config";
import { STATUS_LABELS } from "@/lib/orderStatus";

type EntryType = NonNullable<FunctionArgs<typeof api.admin.listLedger>["type"]>;

// An undefined value is the default: all time, or every type.
const RANGES = [
  ...LEDGER_RANGE_DAYS.map((days) => ({
    value: days,
    label: `${days} days`,
  })),
  { value: undefined, label: "All time" },
];

const TYPE_LABELS: Record<EntryType, string> = {
  hold: "Held",
  release: "Released",
  fee: "Fee",
  refund: "Refund",
};

const TYPE_FILTERS = [
  { value: undefined, label: "All" },
  ...(Object.keys(TYPE_LABELS) as EntryType[]).map((type) => ({
    value: type,
    label: TYPE_LABELS[type],
  })),
];

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const taka = (amount: number) => `৳${amount.toLocaleString("en-US")}`;

/** A row of buttons where one is pressed. */
function Choices<Value>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: { value: Value; label: string }[];
  selected: Value;
  onSelect: (value: Value) => void;
}) {
  return (
    <div aria-label={label} className="flex flex-wrap gap-2" role="group">
      {options.map((option) => (
        <button
          aria-pressed={selected === option.value}
          className="border-line bg-paper text-ink aria-pressed:bg-ink aria-pressed:text-canvas min-h-11 min-w-11 rounded-full border px-4 text-sm font-semibold"
          key={option.label}
          onClick={() => onSelect(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Totals() {
  const [days, setDays] = useState<number | undefined>(undefined);
  const summary = useQuery(api.admin.ledgerSummary, { days });

  return (
    <div className="space-y-4">
      <Choices
        label="Range"
        onSelect={setDays}
        options={RANGES}
        selected={days}
      />
      {summary === undefined ? (
        <p className="text-ink-soft text-sm">Loading totals…</p>
      ) : summary === null ? (
        <p className="text-ink-soft text-sm">
          Sign in as an admin to see the ledger.
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            ["Paid in", taka(summary.paidIn)],
            ["Fees earned", taka(summary.fees)],
            ["Released to creators", taka(summary.released)],
            ["Refunded to brands", taka(summary.refunded)],
            ["Held in escrow now (all time)", taka(summary.heldNow)],
            ["Orders", summary.orders.toLocaleString("en-US")],
          ].map(([label, value]) => (
            <div
              className="border-line bg-paper flex flex-col justify-between gap-1 rounded-2xl border p-4 [overflow-wrap:anywhere]"
              key={label}
            >
              <dt className="text-ink-soft text-sm">{label}</dt>
              <dd className="text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Entries() {
  const [type, setType] = useState<EntryType | undefined>(undefined);
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listLedger,
    { type },
    { initialNumItems: ADMIN_PAGE_SIZE },
  );

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Entries</h2>
      <Choices
        label="Entry type"
        onSelect={setType}
        options={TYPE_FILTERS}
        selected={type}
      />

      {status === "LoadingFirstPage" ? (
        <p className="text-ink-soft text-sm">Loading entries…</p>
      ) : results.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No entries
        </p>
      ) : (
        <ul className="space-y-2">
          {results.map((entry) => (
            <li
              className="border-line bg-paper rounded-2xl border p-4 text-sm [overflow-wrap:anywhere]"
              key={entry._id}
            >
              {[
                dateTimeFormat.format(entry.createdAt),
                TYPE_LABELS[entry.type],
                taka(entry.amount),
                entry.title,
                entry.status && STATUS_LABELS[entry.status],
              ]
                .filter(Boolean)
                .join(" · ")}
            </li>
          ))}
        </ul>
      )}

      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <button
          className="border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(ADMIN_PAGE_SIZE)}
          type="button"
        >
          {status === "LoadingMore" ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );
}

/** The platform's money totals and every ledger entry. */
export function LedgerView() {
  return (
    <div className="space-y-8">
      <Totals />
      <Entries />
    </div>
  );
}
