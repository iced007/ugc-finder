"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { PAYOUT_METHODS, type PayoutMethod } from "@/convex/lib/validation";
import { userMessage } from "@/lib/userError";

const cardClass =
  "border-line bg-card min-w-0 rounded-(--radius-card) border p-5 sm:p-6";

export const PAYOUT_LABELS: Record<PayoutMethod, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

type Payout = { method: PayoutMethod; maskedNumber: string } | null;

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
                    {method === item && (
                      <span className="bg-primary size-2 rounded-full" />
                    )}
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
              <Button
                onClick={() => setEditing(false)}
                size="lg"
                variant="ghost"
              >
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

/** The creator's payout number, shown and edited on Earnings and the profile. */
export function PayoutNumberForm() {
  const wallet = useQuery(api.wallet.getMine);

  if (!wallet) {
    return null;
  }

  return (
    <PayoutCard
      hasProfile={wallet.hasProfile}
      // Remounted when the saved number changes, so the form starts clean.
      key={wallet.payout?.maskedNumber ?? "none"}
      payout={wallet.payout}
    />
  );
}
