"use client";

import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { dueText } from "@/lib/dueText";
import { userMessage } from "@/lib/userError";
import { parseOfferPrice } from "@/lib/validation/offer";

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

type Props = {
  orderId: Id<"orders">;
  viewer: "brand" | "creator";
  /** The other side's name: the creator for a brand, the brand for a creator. */
  otherName: string;
  price: number;
  offerBy?: "brand" | "creator";
  offerExpiresAt?: number;
  countersLeft: number;
};

/**
 * A price offer (NP.4, docs/v2/tasks/brief-price.md). The side whose turn it is
 * accepts, counters or walks away (the brand withdraws, the creator declines);
 * the other side sees who it is waiting for. Either side may walk away.
 */
export function OfferPanel({
  orderId,
  viewer,
  otherName,
  price,
  offerBy,
  offerExpiresAt,
  countersLeft,
}: Props) {
  const accept = useMutation(api.orders.acceptOffer);
  const counter = useMutation(api.orders.counterOffer);
  const decline = useMutation(api.orders.declineOffer);
  const withdraw = useMutation(api.orders.withdrawOffer);

  const [countering, setCountering] = useState(false);
  const [priceText, setPriceText] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const [busy, setBusy] = useState<"accept" | "counter" | "exit" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const myTurn = offerBy !== viewer;
  const fromMe = offerBy === viewer;
  const exitLabel = viewer === "brand" ? "Withdraw offer" : "Decline offer";

  async function run(kind: "accept" | "counter" | "exit", action: () => Promise<unknown>) {
    setError(null);
    setBusy(kind);
    try {
      await action();
      setCountering(false);
      setConfirmingExit(false);
    } catch (caught) {
      setError(userMessage(caught, "Could not save your answer."));
    }
    setBusy(null);
  }

  function submitCounter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseOfferPrice(priceText);

    if (parsed.price === null) {
      setFieldError(parsed.error);
      return;
    }
    setFieldError(null);
    const next = parsed.price;
    void run("counter", () => counter({ orderId, price: next }));
  }

  const exit = () =>
    run("exit", () =>
      viewer === "brand" ? withdraw({ orderId }) : decline({ orderId }),
    );

  return (
    <section className={`${cardClass} space-y-4 [overflow-wrap:anywhere]`}>
      <div>
        <h2 className="text-ink text-sm font-semibold">Price offer</h2>
        <p className="text-ink mt-1 text-2xl font-semibold">
          <Money amount={price} />
        </p>
        <p className="text-ink-soft mt-1 text-sm">
          {fromMe ? "Your offer" : `Offer from ${otherName}`}
          {offerExpiresAt !== undefined && (
            <>
              {myTurn ? " · Reply by " : " · Answer due by "}
              {dateTimeFormat.format(offerExpiresAt)} ({dueText(offerExpiresAt)})
            </>
          )}
        </p>
        <p className="text-ink-soft mt-2 text-sm">
          {viewer === "brand"
            ? "Nothing is charged until you both agree. Then you pay, and work starts right away."
            : "Once you both agree, the brand pays and work starts right away. You do not accept again."}
        </p>
      </div>

      {myTurn ? (
        <div className="flex flex-col items-start gap-3">
          <Button
            className="w-full sm:w-auto"
            disabled={busy !== null}
            loading={busy === "accept"}
            onClick={() => run("accept", () => accept({ orderId }))}
            type="button"
          >
            Accept <Money amount={price} />
          </Button>

          {countersLeft > 0 && !countering && (
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => setCountering(true)}
              type="button"
              variant="secondary"
            >
              Offer a different price
            </Button>
          )}
          {countering && (
            <form className="w-full space-y-2" noValidate onSubmit={submitCounter}>
              <label className="block">
                <span className="text-ink text-sm font-semibold">Your price (৳)</span>
                <input
                  aria-describedby="counter-help"
                  autoFocus
                  className={`mt-2 min-w-0 ${inputClass}`}
                  inputMode="numeric"
                  onChange={(event) => setPriceText(event.target.value)}
                  value={priceText}
                />
              </label>
              <p className="text-ink-soft text-sm" id="counter-help">
                {countersLeft === 1
                  ? "This is your last counter-offer."
                  : `You can counter ${countersLeft} more times.`}
              </p>
              {fieldError && <p className="text-danger text-sm">{fieldError}</p>}
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  className="w-full sm:w-auto"
                  disabled={busy !== null}
                  loading={busy === "counter"}
                  type="submit"
                >
                  Send counter-offer
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  disabled={busy !== null}
                  onClick={() => {
                    setCountering(false);
                    setFieldError(null);
                  }}
                  type="button"
                  variant="secondary"
                >
                  Keep this price
                </Button>
              </div>
            </form>
          )}
          {countersLeft === 0 && (
            <p className="text-ink-soft text-sm">
              You have used all your counter-offers.
            </p>
          )}
        </div>
      ) : (
        <p className="text-ink text-sm">Waiting for {otherName} to reply.</p>
      )}

      <div className="flex flex-col items-start gap-2">
        {confirmingExit ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <p className="text-ink text-sm">Are you sure? This ends the offer.</p>
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              loading={busy === "exit"}
              onClick={exit}
              type="button"
              variant="secondary"
            >
              {`Yes, ${exitLabel.toLowerCase()}`}
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => setConfirmingExit(false)}
              type="button"
              variant="secondary"
            >
              Go back
            </Button>
          </div>
        ) : (
          <Button
            className="w-full sm:w-auto"
            disabled={busy !== null}
            onClick={() => setConfirmingExit(true)}
            type="button"
            variant="secondary"
          >
            {exitLabel}
          </Button>
        )}
        {error && (
          <p className="text-danger max-w-full text-sm break-words" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
