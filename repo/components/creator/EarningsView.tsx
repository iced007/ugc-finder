"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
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

function WalletCard() {
  const wallet = useQuery(api.wallet.getMine);
  const withdraw = useMutation(api.wallet.withdraw);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!wallet) {
    return null;
  }

  async function onWithdraw(balance: number) {
    const ok = window.confirm(
      `Send ৳${balance.toLocaleString("en-US")} to you? This is a test payout; no real money moves.`,
    );

    if (!ok) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await withdraw();
    } catch {
      setError("Could not withdraw. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border-line bg-paper rounded-2xl border p-5">
      <h2 className="text-ink text-2xl font-semibold break-words">
        Wallet <Money amount={wallet.balance} />
      </h2>
      <Button
        className="mt-3 w-full sm:w-auto"
        disabled={!wallet.canWithdraw || busy}
        onClick={() => void onWithdraw(wallet.balance)}
        type="button"
      >
        {busy ? "Withdrawing…" : "Withdraw"}
      </Button>
      {!wallet.canWithdraw && (
        <p className="text-ink-soft mt-2 text-sm leading-6">
          You can withdraw from <Money amount={wallet.minimum} />.{" "}
          <Money amount={wallet.toGo} /> to go.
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
          <ul className="mt-2 space-y-1 text-sm">
            {wallet.withdrawals.map((row) => (
              <li
                className="flex flex-wrap justify-between gap-x-4"
                key={row._id}
              >
                <span className="text-ink-soft">
                  {dateFormat.format(row.createdAt)}
                </span>
                <span className="text-ink font-semibold">
                  <Money amount={row.amount} /> sent
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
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
