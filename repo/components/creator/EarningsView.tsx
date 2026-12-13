"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { FormEvent, type ReactNode, useState } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { PAYOUT_METHODS, type PayoutMethod } from "@/convex/lib/validation";
import { userMessage } from "@/lib/userError";
import { formatDate } from "@/lib/formatDate";
import { SIMULATED_PAYMENT_NOTE, type Tone } from "@/lib/orderStatus";

type Earnings = NonNullable<FunctionReturnType<typeof api.earnings.getMine>>;
type EarningRow = Earnings["orders"][number];

const cardClass =
  "border-line bg-card min-w-0 rounded-(--radius-card) border p-5 sm:p-6";
const totalClass =
  "font-display mt-1.5 text-[34px] leading-tight font-extrabold break-words";

/** When the pending part of an order is paid. */
function whenPaid(order: EarningRow) {
  if (order.isCampaign) {
    return "Paid day by day while your post is up";
  }
  if (order.next?.part === "final") {
    return `${formatDate(order.next.at)}, when the live period ends`;
  }
  if (order.next?.part === "upfront") {
    return (
      <>
        First part <Money amount={order.next.amount} /> on{" "}
        {formatDate(order.next.at)}, after the report window
      </>
    );
  }
  if (["posted", "live_period", "disputed"].includes(order.status)) {
    return "Paused while JORA checks a problem";
  }
  if (order.orderType === "deliver_to_brand") {
    return "After your video is approved";
  }
  return "In two parts, after you post and the live period ends";
}

function StillToCome({ total, orders }: { total: number; orders: EarningRow[] }) {
  const rows = orders.filter((order) => order.pending > 0);

  return (
    <section className={cardClass}>
      <h2 className="text-ink-soft text-[15px] font-normal">Still to come</h2>
      <p className={totalClass}>
        <Money amount={total} pop />
      </p>
      {rows.length === 0 ? (
        <p className="text-ink-soft mt-2 text-sm">Nothing is waiting to be paid.</p>
      ) : (
        <ul className="divide-line -mx-2 mt-1 divide-y">
          {rows.map((order) => (
            <li key={order._id}>
              <Link
                className="hover:bg-canvas rounded-(--radius-control) flex min-h-11 items-baseline justify-between gap-4 px-2 py-3.5 [overflow-wrap:anywhere]"
                href={`/creator/orders/${order._id}`}
              >
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {order.businessName}
                    {order.paid > 0 && !order.isCampaign ? " · the rest" : ""}
                  </span>
                  <span className="text-ink-soft block text-sm">{whenPaid(order)}</span>
                </span>
                <span className="shrink-0 text-[17px] font-semibold">
                  {order.isCampaign && "up to "}
                  <Money amount={order.pending} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
    <section className={cardClass}>
      <h2 className="text-ink text-xl font-bold">Payout number</h2>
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
                  className={`choice-card relative flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border px-4.5 ${method === item ? "border-primary bg-primary-soft font-semibold shadow-[inset_0_0_0_1px_var(--color-primary)]" : "border-field bg-card font-medium"}`}
                  key={item}
                >
                  <input
                    checked={method === item}
                    className="sr-only"
                    name="payoutMethod"
                    onChange={() => setMethod(item)}
                    type="radio"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex size-[18px] items-center justify-center rounded-full border-2 ${method === item ? "border-primary" : "border-field"}`}
                  >
                    {method === item && <span className="bg-primary size-2 rounded-full" />}
                  </span>
                  {PAYOUT_LABELS[item]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="text-ink text-sm font-semibold">Number</span>
            <input
              autoComplete="tel"
              className={`mt-2 sm:max-w-80 ${inputClass}`}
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
            <Button
              className="w-full sm:w-auto"
              disabled={busy}
              size="lg"
              type="submit"
              variant="secondary"
            >
              {busy ? "Saving…" : "Save number"}
            </Button>
            {payout !== null && (
              <Button onClick={() => setEditing(false)} size="lg" variant="ghost">
                Cancel
              </Button>
            )}
          </div>
        </form>
      ) : (
        <Button
          className="mt-3"
          onClick={() => setEditing(true)}
          size="lg"
          variant="secondary"
        >
          Change number
        </Button>
      )}
      {error && (
        <p className="text-danger mt-2 text-sm break-words" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

/** The wallet beside `children` (still to come), then the payout number. */
function WalletCard({ children }: { children: ReactNode }) {
  const wallet = useQuery(api.wallet.getMine);
  const withdraw = useMutation(api.wallet.withdraw);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!wallet) {
    return children;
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
      <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={cardClass}>
        <h2 className="text-ink-soft text-[15px] font-normal">
          Paid to you, ready to withdraw
        </h2>
        <p className={`text-success ${totalClass}`}>
          <Money amount={wallet.balance} pop />
        </p>
        <Button
          className="mt-4 w-full sm:w-auto"
          disabled={
            hasOpen || !wallet.canWithdraw || wallet.payout === null || busy
          }
          onClick={() => void onWithdraw(wallet.balance)}
          size="lg"
          type="button"
        >
          {busy ? (
            "Withdrawing…"
          ) : wallet.balance > 0 ? (
            <>
              Withdraw <Money amount={wallet.balance} />
            </>
          ) : (
            "Withdraw"
          )}
        </Button>
        {wallet.payout !== null && (
          <p className="text-ink-soft mt-2.5 text-sm">
            To your {PAYOUT_LABELS[wallet.payout.method]} number. You can
            withdraw from <Money amount={wallet.minimum} />.
          </p>
        )}
        {hasOpen && (
          <p className="text-ink-soft mt-2 text-sm leading-6" role="status">
            You have a payout on the way. Requested. We send it to your{" "}
            {wallet.payout ? PAYOUT_LABELS[wallet.payout.method] : "number"}{" "}
            within {wallet.payoutDueDays} days.
          </p>
        )}
        {!hasOpen && !wallet.canWithdraw && (
          <p className="text-ink-soft mt-2 text-sm leading-6">
            {wallet.payout === null && (
              <>
                You can withdraw from <Money amount={wallet.minimum} />.{" "}
              </>
            )}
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
                      {formatDate(row.createdAt)}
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
      {children}
      </div>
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
    <div className="mt-6 max-w-[820px] space-y-5">
      <WalletCard>
        <StillToCome orders={earnings.orders} total={earnings.pending} />
      </WalletCard>
      <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
    </div>
  );
}
