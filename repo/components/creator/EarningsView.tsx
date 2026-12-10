"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { PAYOUT_METHODS, type PayoutMethod } from "@/convex/lib/validation";
import { userMessage } from "@/lib/userError";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
  type Tone,
} from "@/lib/orderStatus";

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
        <Money amount={amount} />
      </p>
      {note && <p className="text-ink-soft mt-2 text-sm leading-6">{note}</p>}
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const PAYOUT_LABELS: Record<PayoutMethod, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

const NO_PAYOUT_MESSAGE =
  "Add a bKash, Nagad or Rocket number before withdrawing.";

type Payout = { method: PayoutMethod; maskedNumber: string } | null;

type WithdrawalStatus = "requested" | "paid" | "rejected";

const WITHDRAWAL_STATUS: Record<
  WithdrawalStatus,
  { label: string; tone: Tone }
> = {
  requested: { label: "Requested", tone: "progress" },
  paid: { label: "Paid", tone: "done" },
  rejected: { label: "Rejected", tone: "stopped" },
};

function PayoutCard({
  hasProfile,
  payout,
}: {
  hasProfile: boolean;
  payout: Payout;
}) {
  const setPayout = useMutation(api.wallet.setPayout);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<PayoutMethod>(payout?.method ?? "bkash");
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await setPayout({ method, number });
      setNumber("");
      setEditing(false);
    } catch (caught) {
      setError(userMessage(caught, "Could not save your payout number."));
    } finally {
      setBusy(false);
    }
  }

  const showForm = editing || payout === null;

  return (
    <section className="border-line bg-paper rounded-2xl border p-5">
      <h2 className="text-ink text-lg font-semibold">Payout number</h2>
      {payout !== null && (
        <p className="text-ink mt-2 text-sm">
          {PAYOUT_LABELS[payout.method]}{" "}
          <span className="font-semibold tracking-wide">
            {payout.maskedNumber}
          </span>
        </p>
      )}
      {!hasProfile ? (
        <p className="text-ink-soft mt-2 text-sm">
          <Link
            className="inline-flex min-h-11 items-center font-semibold underline"
            href="/creator/profile"
          >
            Save your profile
          </Link>{" "}
          first.
        </p>
      ) : showForm ? (
        <form className="mt-3 space-y-3" noValidate onSubmit={onSubmit}>
          <fieldset>
            <legend className="text-ink text-sm font-semibold">Service</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PAYOUT_METHODS.map((item) => (
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium ${method === item ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                  key={item}
                >
                  <input
                    checked={method === item}
                    className="accent-primary size-4"
                    name="payoutMethod"
                    onChange={() => setMethod(item)}
                    type="radio"
                  />
                  {PAYOUT_LABELS[item]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-ink text-sm font-semibold">Number</span>
            <input
              autoComplete="tel"
              className={`mt-2 ${inputClass}`}
              inputMode="tel"
              onChange={(event) => setNumber(event.target.value)}
              placeholder="01712345678"
              type="tel"
              value={number}
            />
            <span className="text-ink-soft mt-1 block text-sm">
              Only the JORA team can see this.
            </span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="w-full sm:w-auto" disabled={busy} type="submit">
              {busy ? "Saving…" : "Save number"}
            </Button>
            {payout !== null && (
              <button
                className="border-line min-h-11 rounded-full border px-4 text-sm font-semibold"
                onClick={() => setEditing(false)}
                type="button"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <button
          className="border-line mt-3 min-h-11 rounded-full border px-4 text-sm font-semibold"
          onClick={() => setEditing(true)}
          type="button"
        >
          Change number
        </button>
      )}
      {error && (
        <p className="text-danger mt-2 text-sm break-words" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function WalletCard() {
  const wallet = useQuery(api.wallet.getMine);
  const withdraw = useMutation(api.wallet.withdraw);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!wallet) {
    return null;
  }

  const hasOpen = wallet.withdrawals.some((row) => row.status === "requested");

  async function onWithdraw(balance: number) {
    const ok = window.confirm(
      `Ask JORA to send ৳${balance.toLocaleString("en-US")} to your payout number?`,
    );

    if (!ok) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await withdraw();
    } catch (caught) {
      setError(userMessage(caught, "Could not withdraw. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="border-line bg-paper rounded-2xl border p-5">
        <h2 className="text-ink text-2xl font-semibold break-words">
          Wallet <Money amount={wallet.balance} />
        </h2>
        <Button
          className="mt-3 w-full sm:w-auto"
          disabled={
            hasOpen || !wallet.canWithdraw || wallet.payout === null || busy
          }
          onClick={() => void onWithdraw(wallet.balance)}
          type="button"
        >
          {busy ? "Withdrawing…" : "Withdraw"}
        </Button>
        {hasOpen && (
          <p className="text-ink-soft mt-2 text-sm leading-6" role="status">
            You have a payout on the way. Requested. We send it to your{" "}
            {wallet.payout ? PAYOUT_LABELS[wallet.payout.method] : "number"}{" "}
            within {wallet.payoutDueDays} days.
          </p>
        )}
        {!hasOpen && !wallet.canWithdraw && (
          <p className="text-ink-soft mt-2 text-sm leading-6">
            You can withdraw from <Money amount={wallet.minimum} />.{" "}
            <Money amount={wallet.toGo} /> to go.
          </p>
        )}
        {wallet.payout === null && (
          <p className="text-ink-soft mt-2 text-sm leading-6">
            {NO_PAYOUT_MESSAGE}
          </p>
        )}
        {error && (
          <p className="text-danger mt-2 text-sm break-words" role="alert">
            {error}
          </p>
        )}
        {wallet.withdrawals.length > 0 && (
          <div className="mt-4">
            <h3 className="text-ink text-sm font-semibold">Withdrawals</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {wallet.withdrawals.map((row) => (
                <li className="[overflow-wrap:anywhere]" key={row._id}>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <span className="text-ink-soft">
                      {dateFormat.format(row.createdAt)}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-ink font-semibold">
                        <Money amount={row.amount} />
                      </span>
                      <StatusChip tone={WITHDRAWAL_STATUS[row.status].tone}>
                        {WITHDRAWAL_STATUS[row.status].label}
                      </StatusChip>
                    </span>
                  </div>
                  {row.reference && (
                    <p className="text-ink-soft mt-0.5">
                      Transaction ID{" "}
                      <span className="text-ink font-semibold">
                        {row.reference}
                      </span>
                    </p>
                  )}
                  {row.rejectNote && (
                    <p className="text-ink-soft mt-0.5">{row.rejectNote}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <PayoutCard
        hasProfile={wallet.hasProfile}
        key={wallet.payout?.maskedNumber ?? "none"}
        payout={wallet.payout}
      />
    </>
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
      <WalletCard />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TotalCard amount={earnings.paid} label="Paid to you" />
        <TotalCard
          amount={earnings.pending}
          label="Pending"
          note="On hold for this order. Released when the brand confirms, or automatically."
        />
      </div>
      <p className="text-ink-soft text-sm">{SIMULATED_PAYMENT_NOTE}</p>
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
                <div className="mt-1">
                  <StatusChip tone={STATUS_TONES[order.status]}>
                    {STATUS_LABELS[order.status]}
                  </StatusChip>
                </div>
                <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  {[
                    ["Paid", order.paid],
                    ["Pending", order.pending],
                  ].map(([label, amount]) => (
                    <div className="flex gap-2" key={label}>
                      <dt className="text-ink-soft">{label}</dt>
                      <dd className="text-ink font-semibold">
                        {label === "Pending" && order.isCampaign && "up to "}
                        <Money amount={Number(amount)} />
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
