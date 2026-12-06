"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import { MAX_FREE_REVISIONS, ORDER_TEXT_MAX_CHARS } from "@/convex/lib/config";
import { partialRefundSplit } from "@/convex/lib/orderRules";
import { STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";

type Dispute = NonNullable<
  FunctionReturnType<typeof api.admin.listDisputes>
>[number];

type Outcome = FunctionArgs<typeof api.admin.resolveDispute>["outcome"];

const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note about the decision.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

const primaryButton = buttonClass({ className: "w-full sm:w-auto" });
const secondaryButton = buttonClass({
  variant: "secondary",
  className: "w-full sm:w-auto",
});
const dangerButton = buttonClass({
  variant: "secondary",
  className: "w-full !text-danger sm:w-auto",
});
const field =
  "border-line bg-card text-ink mt-2 block w-full rounded-(--radius-control) border p-3 text-base disabled:opacity-50 sm:text-sm";

const taka = (amount: number) => `৳${amount.toLocaleString("en-US")}`;

function messageFor(error: unknown) {
  return error instanceof ConvexError
    ? String(error.data)
    : "Something went wrong. Please try again.";
}

/** What the confirm box says and does for one outcome. */
function confirmation(outcome: Outcome, { held, orderType }: Dispute) {
  switch (outcome) {
    case "refund":
      return {
        warning: `Refunds ${taka(held)} to the brand and ends the order. This can't be undone.`,
        button: "Yes, refund",
      };
    case "partial_refund":
      return {
        warning: `Splits the ${taka(held)} on hold and ends the order. This can't be undone.`,
        button: "Yes, refund part",
      };
    case "revision":
      return {
        warning:
          "The creator sends a new version. This does not use a free revision.",
        button: "Yes, ask for a revision",
      };
    case "release":
      return {
        warning:
          orderType === "deliver_to_brand"
            ? "Approves the video and pays the creator now. This can't be undone."
            : "Approves the draft. The creator posts it and is paid through the post steps.",
        button: "Yes, release",
      };
  }
}

/** The four decisions, each with a confirm step and a required note. */
function Actions({ dispute }: { dispute: Dispute }) {
  const resolve = useMutation(api.admin.resolveDispute);
  // Null until an action is picked.
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { held, price, platformFee, disputeId } = dispute;
  const amountRange = `Enter a whole amount from ${taka(1)} to ${taka(held - 1)}.`;
  const parsedAmount = z
    .number()
    .int()
    .min(1)
    .max(held - 1)
    .safeParse(Number(amount));
  const shares = parsedAmount.success
    ? partialRefundSplit(price, platformFee, held, parsedAmount.data)
    : null;

  function show(next: Outcome | null) {
    setError(null);
    setOutcome(next);
  }

  async function send(chosen: Outcome) {
    const checked = noteSchema.safeParse(note);

    if (!checked.success) {
      setError(checked.error.issues[0].message);
      return;
    }
    if (chosen === "partial_refund" && shares === null) {
      setError(amountRange);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await resolve({
        disputeId,
        outcome: chosen,
        note: checked.data,
        refundAmount: chosen === "partial_refund" ? shares?.refund : undefined,
      });
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  if (outcome === null) {
    const choices: [Outcome, string][] = [
      ["refund", `Refund ${taka(held)}`],
      ["partial_refund", "Partial refund"],
      ["revision", "Allow another revision"],
      ["release", "Release to creator"],
    ];

    return (
      <div className="border-line flex flex-col gap-2 border-t pt-4 sm:flex-row sm:flex-wrap">
        {choices.map(([value, label]) => (
          <button
            className={value === "refund" ? dangerButton : secondaryButton}
            key={value}
            onClick={() => show(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
    );
  }

  const { warning, button } = confirmation(outcome, dispute);

  return (
    <div className="border-line space-y-3 border-t pt-4">
      <p className="bg-danger-soft text-ink rounded-(--radius-control) p-3 text-sm">
        {warning}
      </p>
      {outcome === "partial_refund" && (
        <div>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Refund to the brand (৳)
            </span>
            <input
              className={`${field} min-h-11`}
              disabled={busy}
              inputMode="numeric"
              max={held - 1}
              min={1}
              onChange={(event) => setAmount(event.currentTarget.value)}
              step={1}
              type="number"
              value={amount}
            />
          </label>
          <p aria-live="polite" className="text-ink-soft mt-1 text-sm">
            {shares === null
              ? amountRange
              : `Brand gets ${taka(shares.refund)} · Creator gets ${taka(shares.release)} · Platform fee ${taka(shares.fee)}`}
          </p>
        </div>
      )}
      <div>
        <label className="block">
          <span className="text-ink text-sm font-semibold">
            {outcome === "revision"
              ? "What should change? Both sides see this."
              : "Note on your decision"}
          </span>
          <textarea
            className={field}
            disabled={busy}
            maxLength={ORDER_TEXT_MAX_CHARS}
            onChange={(event) => setNote(event.currentTarget.value)}
            required
            rows={3}
            value={note}
          />
        </label>
        <p className="text-ink-soft mt-1 text-right text-sm">
          {note.length}/{ORDER_TEXT_MAX_CHARS}
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          className={primaryButton}
          disabled={busy}
          onClick={() => send(outcome)}
          type="button"
        >
          {busy ? "Saving…" : button}
        </button>
        <button
          className={secondaryButton}
          disabled={busy}
          onClick={() => show(null)}
          type="button"
        >
          Go back
        </button>
      </div>
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

function DisputeCard({ dispute }: { dispute: Dispute }) {
  const { delivery } = dispute;

  return (
    <li className="border-line bg-card space-y-3 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]">
      <div>
        <h2 className="text-lg font-semibold">{dispute.title}</h2>
        <p className="text-ink-soft text-sm">
          {dispute.businessName} → {dispute.displayName}
        </p>
        <p className="text-ink-soft text-sm">
          Disputed from{" "}
          <StatusChip tone={STATUS_TONES[dispute.fromStatus]}>
            {STATUS_LABELS[dispute.fromStatus]}
          </StatusChip>
        </p>
      </div>
      <div className="text-sm">
        <h3 className="font-semibold">Reason</h3>
        <p className="whitespace-pre-wrap">{dispute.reason}</p>
      </div>
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          Brief requirements
        </summary>
        <p className="whitespace-pre-wrap">{dispute.requirements}</p>
      </details>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">On hold</dt>
        <dd>
          <Money amount={dispute.held} />
        </dd>
        <dt className="text-ink-soft">Revisions used</dt>
        <dd>
          {dispute.revisionsUsed} of {MAX_FREE_REVISIONS} free
        </dd>
      </dl>
      {delivery === null ? (
        <p className="text-ink-soft text-sm">No video sent.</p>
      ) : (
        <div className="max-w-xs space-y-2 text-sm">
          <h3 className="font-semibold">
            Latest video: version {delivery.version}
          </h3>
          {delivery.notes && (
            <p className="whitespace-pre-wrap">{delivery.notes}</p>
          )}
          <SignedVideo deliveryId={delivery.deliveryId} />
        </div>
      )}
      <Actions dispute={dispute} />
    </li>
  );
}

/** Open disputes waiting for an admin, oldest first. */
export function DisputeList() {
  const disputes = useQuery(api.admin.listDisputes);

  if (disputes === undefined) {
    return <p className="text-ink-soft text-sm">Loading disputes…</p>;
  }
  if (disputes === null) {
    return (
      <p className="text-ink-soft text-sm">
        Sign in as an admin to see disputes.
      </p>
    );
  }
  if (disputes.length === 0) {
    return (
      <p className="bg-card text-ink-soft rounded-(--radius-card) p-4 text-sm">
        No open disputes
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {disputes.map((dispute) => (
        <DisputeCard dispute={dispute} key={dispute.disputeId} />
      ))}
    </ul>
  );
}
