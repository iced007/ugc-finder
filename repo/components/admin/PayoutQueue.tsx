"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { type FormEvent, useState } from "react";

import { api } from "@/convex/_generated/api";
import { PAYOUT_DUE_DAYS, PAYOUT_NOTE_MAX } from "@/convex/lib/config";

type Payout = NonNullable<
  FunctionReturnType<typeof api.payouts.listRequested>
>[number];

const METHOD_LABELS: Record<string, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const takaFormat = new Intl.NumberFormat("en-BD");
const taka = (amount: number) => `৳${takaFormat.format(amount)}`;

const BUTTON =
  "min-h-11 rounded-(--radius-control) px-4 text-sm font-semibold disabled:opacity-50";
const SECONDARY = `${BUTTON} border-line bg-paper text-ink border`;
const FIELD =
  "border-line bg-paper text-ink min-h-11 w-full rounded-(--radius-control) border px-3 text-base";

function errorText(error: unknown) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : "Something went wrong. Try again.";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button className={SECONDARY} onClick={copy} type="button">
      <span aria-live="polite">{copied ? "Copied" : "Copy number"}</span>
    </button>
  );
}

function PayoutRow({ payout }: { payout: Payout }) {
  const markPaid = useMutation(api.payouts.markPaid);
  const reject = useMutation(api.payouts.reject);
  const [mode, setMode] = useState<"pay" | "reject" | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  function open(next: "pay" | "reject") {
    setMode(next);
    setValue("");
    setError(undefined);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      if (mode === "pay") {
        await markPaid({
          withdrawalId: payout._id,
          reference: value,
        });
      } else {
        await reject({
          withdrawalId: payout._id,
          note: value,
        });
      }
      // The row leaves the list once the query updates.
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  const fieldId = `payout-${payout._id}-${mode}`;
  const method = payout.method ? METHOD_LABELS[payout.method] : null;

  return (
    <li className="border-line bg-paper space-y-3 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">
            {payout.creatorName ?? "Unnamed creator"}
          </h3>
          <p className="text-ink-soft text-sm">
            Requested {dateTimeFormat.format(payout.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {payout.overdue && (
            <span
              className="bg-pending-soft text-pending rounded-full px-3 py-1 text-xs font-semibold"
              title={`Waiting more than ${PAYOUT_DUE_DAYS} days`}
            >
              Overdue
            </span>
          )}
          <p className="text-xl font-bold tabular-nums">
            {taka(payout.amount)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-sm">
          <span className="text-ink-soft">{method ?? "No method"}: </span>
          <span className="font-semibold tabular-nums">
            {payout.number ?? "No number saved"}
          </span>
        </p>
        {payout.number && <CopyButton text={payout.number} />}
      </div>

      {mode === null ? (
        <div className="flex flex-wrap gap-2">
          <button
            className={`${BUTTON} bg-primary text-paper`}
            onClick={() => open("pay")}
            type="button"
          >
            Mark paid
          </button>
          <button
            className={SECONDARY}
            onClick={() => open("reject")}
            type="button"
          >
            Reject
          </button>
        </div>
      ) : (
        <form className="space-y-2" onSubmit={submit}>
          <label className="block text-sm font-medium" htmlFor={fieldId}>
            {mode === "pay"
              ? `Transaction ID from ${method ?? "the payment app"}`
              : "Why is this rejected? The creator sees this note."}
          </label>
          {mode === "pay" ? (
            <input
              autoComplete="off"
              className={FIELD}
              id={fieldId}
              maxLength={40}
              onChange={(event) => setValue(event.target.value)}
              pattern="[A-Za-z0-9]{4,40}"
              required
              value={value}
            />
          ) : (
            <textarea
              className={`${FIELD} py-2`}
              id={fieldId}
              maxLength={PAYOUT_NOTE_MAX}
              onChange={(event) => setValue(event.target.value)}
              required
              rows={3}
              value={value}
            />
          )}
          {error && (
            <p className="text-danger text-sm" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              aria-busy={busy}
              className={`${BUTTON} ${mode === "pay" ? "bg-primary" : "bg-danger"} text-paper`}
              disabled={busy}
              type="submit"
            >
              {busy ? "Saving…" : mode === "pay" ? "Save as paid" : "Reject"}
            </button>
            <button
              className={SECONDARY}
              disabled={busy}
              onClick={() => setMode(null)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

/** Open withdrawal requests for an admin to pay by hand, oldest first. */
export function PayoutQueue() {
  const payouts = useQuery(api.payouts.listRequested);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Payouts</h2>
        <p className="text-ink-soft text-sm">
          Send each payout from the business app, then record it here.
        </p>
      </div>
      {payouts === undefined ? (
        <p className="text-ink-soft text-sm">Loading payouts…</p>
      ) : payouts === null ? (
        <p className="text-ink-soft text-sm">
          Sign in as an admin to see payouts.
        </p>
      ) : payouts.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-(--radius-card) p-4 text-sm">
          No payouts waiting
        </p>
      ) : (
        <ul className="space-y-3">
          {payouts.map((payout) => (
            <PayoutRow key={payout._id} payout={payout} />
          ))}
        </ul>
      )}
    </section>
  );
}
