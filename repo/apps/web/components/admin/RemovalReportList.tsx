"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { type ReactNode, useState } from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { Money } from "@/components/ui/Money";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ORDER_TEXT_MAX_CHARS } from "@/convex/lib/config";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

type Report = NonNullable<
  FunctionReturnType<typeof api.posts.listRemovalReports>
>[number];

type ProofKind = "proof" | "insights" | "removal";

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Write why the report is rejected.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The reason must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const primaryButton = buttonClass({ className: "w-full sm:w-auto" });
const secondaryButton = buttonClass({
  variant: "secondary",
  className: "w-full sm:w-auto",
});
const dangerButton = buttonClass({
  variant: "secondary",
  className: "w-full !text-danger sm:w-auto",
});

function messageFor(error: unknown) {
  return error instanceof ConvexError
    ? String(error.data)
    : "Something went wrong. Please try again.";
}

function Screenshots({
  orderId,
  kind,
  label,
  count,
}: {
  orderId: Id<"orders">;
  kind: ProofKind;
  label: string;
  count: number;
}) {
  const getProofUrl = useAction(api.posts.getProofUrl);
  // Null until asked for, so images load only on request.
  const [urls, setUrls] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (count === 0) {
    return <p className="text-ink-soft text-sm">No {label}.</p>;
  }

  async function load() {
    setError(null);
    setLoading(true);
    try {
      const signed = await Promise.all(
        Array.from({ length: count }, (_, index) =>
          getProofUrl({ orderId, kind, index }),
        ),
      );
      setUrls(signed.map(({ url }) => url));
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {urls === null ? (
        <button
          className={secondaryButton}
          disabled={loading}
          onClick={load}
          type="button"
        >
          {loading ? "Loading…" : `Show ${label}`}
        </button>
      ) : (
        <ul className="space-y-2">
          {urls.map((url, index) => (
            <li key={url}>
              <p className="text-ink-soft text-sm">
                {index + 1} of the {label}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL */}
              <img
                alt={`${index + 1} of the ${label}`}
                className="border-line w-full max-w-xs rounded-lg border"
                src={url}
              />
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/** Approve with a confirm step, or reject with a reason. */
function Decision({ orderId, held }: { orderId: Id<"orders">; held: number }) {
  const approve = useMutation(api.posts.approveRemoval);
  const reject = useMutation(api.posts.rejectRemoval);
  const [step, setStep] = useState<"choose" | "approve" | "reject">("choose");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = `৳${held.toLocaleString("en-US")}`;

  function show(next: typeof step) {
    setError(null);
    setStep(next);
  }

  async function send(request: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await request();
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  function sendRejection() {
    const result = reasonSchema.safeParse(reason);
    if (result.success) send(() => reject({ orderId, reason: result.data }));
    else setError(result.error.issues[0].message);
  }

  return (
    <div className="border-line space-y-3 border-t pt-4">
      {step === "approve" && (
        <p className="text-ink text-sm">
          Returns everything still on hold ({amount}) to the brand and ends the
          order. This can&apos;t be undone.
        </p>
      )}
      {step === "reject" && (
        <div>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Why is the report rejected? Both sides see this.
            </span>
            <textarea
              className="border-line bg-card text-ink mt-2 block w-full rounded-(--radius-control) border p-3 text-base disabled:opacity-50 sm:text-sm"
              disabled={busy}
              maxLength={ORDER_TEXT_MAX_CHARS}
              onChange={(event) => setReason(event.currentTarget.value)}
              rows={3}
              value={reason}
            />
          </label>
          <p className="text-ink-soft mt-1 text-right text-sm">
            {reason.length}/{ORDER_TEXT_MAX_CHARS}
          </p>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        {step === "choose" ? (
          <>
            <button
              className={primaryButton}
              onClick={() => show("approve")}
              type="button"
            >
              Approve and return {amount}
            </button>
            <button
              className={dangerButton}
              onClick={() => show("reject")}
              type="button"
            >
              Reject
            </button>
          </>
        ) : (
          <>
            <button
              className={primaryButton}
              disabled={busy}
              onClick={
                step === "approve"
                  ? () => send(() => approve({ orderId }))
                  : sendRejection
              }
              type="button"
            >
              {busy
                ? "Saving…"
                : step === "approve"
                  ? "Yes, approve"
                  : "Reject report"}
            </button>
            <button
              className={secondaryButton}
              disabled={busy}
              onClick={() => show("choose")}
              type="button"
            >
              Go back
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

function ReportCard({ report }: { report: Report }) {
  const when = (time: number | undefined) =>
    time === undefined ? "Unknown" : dateTimeFormat.format(time);

  return (
    <li className="border-line bg-card space-y-3 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]">
      <div>
        <h2 className="text-lg font-semibold">{report.title}</h2>
        <div className="mt-1">
          <StatusChip tone="attention">Problem reported</StatusChip>
        </div>
        <p className="text-ink-soft text-sm">
          Brand: {report.businessName || "Unknown"} · Creator:{" "}
          {report.displayName || "Unknown"}
        </p>
        <a
          className="flex min-h-11 items-center text-sm break-all underline"
          href={report.postUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          {report.postUrl}
        </a>
      </div>
      {report.reason && (
        <p className="text-sm whitespace-pre-line">
          <span className="font-semibold">What is wrong:</span> {report.reason}
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {(
          [
            [
              "Posted",
              report.liveUntil === undefined
                ? `${when(report.postedAt)}, first payment on hold`
                : when(report.postedAt),
            ],
            ...(report.liveUntil === undefined
              ? []
              : [["Live until", when(report.liveUntil)]]),
            ["Reported", when(report.removedAt)],
            ["On hold", <Money amount={report.held} key="held" />],
          ] as [string, ReactNode][]
        ).map(([label, value]) => (
          <div className="contents" key={label}>
            <dt className="text-ink-soft">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
      <Screenshots
        count={report.removalCount}
        kind="removal"
        label="report screenshots"
        orderId={report.orderId}
      />
      <Screenshots
        count={report.proofCount}
        kind="proof"
        label="post screenshots"
        orderId={report.orderId}
      />
      <Screenshots
        count={report.insightsCount}
        kind="insights"
        label="insights screenshots"
        orderId={report.orderId}
      />
      <Decision held={report.held} orderId={report.orderId} />
    </li>
  );
}

/**
 * Post reports (missing, wrong or removed posts) waiting for an admin, oldest
 * first. A report can come before the live period, so `liveUntil` may be unset.
 */
export function RemovalReportList() {
  const reports = useQuery(api.posts.listRemovalReports);

  if (reports === undefined) {
    return <p className="text-ink-soft text-sm">Loading reports…</p>;
  }
  if (reports === null) {
    return (
      <p className="text-ink-soft text-sm">
        Sign in as an admin to see post reports.
      </p>
    );
  }
  if (reports.length === 0) {
    return (
      <p className="bg-card text-ink-soft rounded-(--radius-card) p-4 text-sm">
        No post reports waiting
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {reports.map((report) => (
        <ReportCard key={report.orderId} report={report} />
      ))}
    </ul>
  );
}
