"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { FormEvent, useLayoutEffect, useState } from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { LoadingState } from "@/components/ui/States";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { SHIPMENT_TEXT_MAX_CHARS } from "@/convex/lib/config";
import {
  COURIER_IDS,
  COURIERS,
  type CourierId,
  isSteadfastLink,
  isTrackingNumber,
  normalizeBdPhone,
  stageIndex,
  TRACKING_STAGES,
} from "@/convex/lib/couriers";
import { userMessage } from "@/lib/userError";

type ShipmentData = NonNullable<
  FunctionReturnType<typeof api.shipments.getForOrder>
>;
type Shipment = NonNullable<ShipmentData["shipment"]>;
type ShipTo = NonNullable<ShipmentData["shipTo"]>;

type Props = {
  orderId: Id<"orders">;
  status: string;
  viewer: "brand" | "creator";
};

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const primaryButton = buttonClass({ className: "w-full sm:w-auto" });
const secondaryButton = buttonClass({
  variant: "secondary",
  className: "w-full sm:w-auto",
});
const inputClass =
  "mt-1 block min-h-11 w-full rounded-(--radius-control) border border-line bg-card px-3 text-sm";
const labelClass = "block text-sm font-semibold text-ink";

const shipSchema = z
  .object({
    courier: z.enum(["pathao", "steadfast", "redx"]),
    trackingNumber: z
      .string()
      .trim()
      .refine((value) => isTrackingNumber(value, SHIPMENT_TEXT_MAX_CHARS), {
        message: `Up to ${SHIPMENT_TEXT_MAX_CHARS} letters, digits or hyphens.`,
      }),
    recipientPhone: z.string().trim(),
    trackingLink: z.string().trim(),
  })
  .superRefine((value, ctx) => {
    if (
      value.courier === "pathao" &&
      normalizeBdPhone(value.recipientPhone) === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["recipientPhone"],
        message: "Enter the phone as 01XXXXXXXXX.",
      });
    }

    if (
      value.courier === "steadfast" &&
      value.trackingLink !== "" &&
      !isSteadfastLink(value.trackingLink)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["trackingLink"],
        message: "Use an https steadfast.com.bd link.",
      });
    }
  });

type FieldErrors = Partial<
  Record<"trackingNumber" | "recipientPhone" | "trackingLink", string>
>;

/** One pending key at a time, and the last server error. */
function useRunner() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setBusy(null), []);

  async function run(key: string, task: () => Promise<unknown>) {
    setError(null);
    setBusy(key);
    try {
      await task();
      return true;
    } catch (caught) {
      setError(userMessage(caught, "Something went wrong. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, run };
}

function ErrorLine({ text }: { text: string | null }) {
  return text ? (
    <p className="text-danger max-w-full text-sm break-words" role="alert">
      {text}
    </p>
  ) : null;
}

function ShipForm({
  orderId,
  shipToPhone,
}: {
  orderId: Id<"orders">;
  shipToPhone: string;
}) {
  const markShipped = useMutation(api.shipments.markShipped);
  const cancel = useMutation(api.shipments.cancelBeforeShipping);
  const { busy, error, run } = useRunner();

  const [courier, setCourier] = useState<CourierId>("pathao");
  const [trackingNumber, setTrackingNumber] = useState("");
  // Starts as the Ship-to phone until the brand types another.
  const [typedPhone, setTypedPhone] = useState<string | null>(null);
  const recipientPhone = typedPhone ?? shipToPhone;
  const [trackingLink, setTrackingLink] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [confirming, setConfirming] = useState(false);

  const info = COURIERS[courier];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = shipSchema.safeParse({
      courier,
      trackingNumber,
      recipientPhone,
      trackingLink,
    });

    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        next[key] ??= issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setFieldErrors({});
    const data = result.data;
    await run("ship", () =>
      markShipped({
        orderId,
        courier: data.courier,
        trackingNumber: data.trackingNumber,
        ...(info.needsPhone && { recipientPhone: data.recipientPhone }),
        ...(info.allowsLink &&
          data.trackingLink !== "" && { trackingLink: data.trackingLink }),
      }),
    );
  }

  return (
    <section className={`${cardClass} space-y-5`}>
      <h2 className="text-ink text-sm font-semibold">Ship the product</h2>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <fieldset>
          <legend className={labelClass}>Courier</legend>
          <div className="mt-2 space-y-1">
            {COURIER_IDS.map((id) => (
              <label
                className="flex min-h-11 cursor-pointer items-center gap-3"
                key={id}
              >
                <input
                  checked={courier === id}
                  className="accent-primary size-4 shrink-0"
                  name="courier"
                  onChange={() => {
                    setCourier(id);
                    setFieldErrors({});
                  }}
                  type="radio"
                />
                <span className="text-sm">{COURIERS[id].label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className={labelClass} htmlFor="trackingNumber">
            {info.numberLabel}
          </label>
          <input
            aria-invalid={fieldErrors.trackingNumber !== undefined}
            autoComplete="off"
            className={inputClass}
            id="trackingNumber"
            maxLength={SHIPMENT_TEXT_MAX_CHARS}
            onChange={(event) => setTrackingNumber(event.target.value)}
            value={trackingNumber}
          />
          <ErrorLine text={fieldErrors.trackingNumber ?? null} />
        </div>
        {info.needsPhone && (
          <div>
            <label className={labelClass} htmlFor="recipientPhone">
              Recipient&apos;s phone
            </label>
            <input
              aria-invalid={fieldErrors.recipientPhone !== undefined}
              autoComplete="off"
              className={inputClass}
              id="recipientPhone"
              inputMode="tel"
              onChange={(event) => setTypedPhone(event.target.value)}
              placeholder="01XXXXXXXXX"
              type="tel"
              value={recipientPhone}
            />
            <ErrorLine text={fieldErrors.recipientPhone ?? null} />
          </div>
        )}
        {info.allowsLink && (
          <div>
            <label className={labelClass} htmlFor="trackingLink">
              Tracking link (optional)
            </label>
            <input
              aria-invalid={fieldErrors.trackingLink !== undefined}
              autoComplete="off"
              className={inputClass}
              id="trackingLink"
              inputMode="url"
              onChange={(event) => setTrackingLink(event.target.value)}
              placeholder="https://steadfast.com.bd/…"
              type="url"
              value={trackingLink}
            />
            <ErrorLine text={fieldErrors.trackingLink ?? null} />
          </div>
        )}
        <button
          className={primaryButton}
          disabled={busy !== null}
          type="submit"
        >
          {busy === "ship" ? "Saving…" : "Mark as shipped"}
        </button>
      </form>

      <div className="border-line flex flex-col items-start gap-3 border-t pt-4">
        {confirming ? (
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <p className="text-ink text-sm">Are you sure?</p>
            <button
              className={secondaryButton}
              disabled={busy !== null}
              onClick={async () => {
                await run("cancel", () => cancel({ orderId }));
                setConfirming(false);
              }}
              type="button"
            >
              {busy === "cancel" ? "Cancelling…" : "Yes, cancel order"}
            </button>
            <button
              className={secondaryButton}
              disabled={busy !== null}
              onClick={() => setConfirming(false)}
              type="button"
            >
              Keep order
            </button>
          </div>
        ) : (
          <button
            className={secondaryButton}
            disabled={busy !== null}
            onClick={() => setConfirming(true)}
            type="button"
          >
            Cancel order (full refund)
          </button>
        )}
        <ErrorLine text={error} />
      </div>
    </section>
  );
}

/** The creator's name, phone and address, shown only to the order's brand. */
function ShipToCard({ shipTo }: { shipTo: ShipTo }) {
  return (
    <section className="border-line bg-card rounded-(--radius-card) border p-5 text-sm sm:p-6">
      <h2 className="text-ink text-lg font-bold">Ship to</h2>
      <p className="text-ink mt-3 font-semibold">{shipTo.name}</p>
      <a
        className="text-accent-ink mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        href={`tel:${shipTo.phone}`}
      >
        {shipTo.phone}
      </a>
      <p className="text-ink break-words whitespace-pre-line">
        {shipTo.address}
      </p>
    </section>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-ink-soft">{label}</p>
        {label === "Tracking link" ? (
          <a
            className="text-accent-ink font-medium break-all underline underline-offset-4"
            href={value}
            rel="noopener noreferrer"
            target="_blank"
          >
            {value}
          </a>
        ) : (
          <p className="text-ink font-medium break-all">{value}</p>
        )}
      </div>
      <button
        className="border-line min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold"
        onClick={copy}
        type="button"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Tracking({
  orderId,
  shipment,
  status,
  viewer,
}: Props & { shipment: Shipment }) {
  const updateStage = useMutation(api.shipments.updateStage);
  const confirmReceived = useMutation(api.shipments.confirmReceived);
  const reportNotReceived = useMutation(api.shipments.reportNotReceived);
  const { busy, error, run } = useRunner();

  const info = COURIERS[shipment.courier];
  const reached = new Map(shipment.stages.map((s) => [s.stage, s.at]));
  const current = stageIndex(shipment.stage);
  const onTheWay = status === "shipped";
  const delivered = shipment.stage === "delivered";
  const stageChip =
    shipment.receivedAt !== undefined
      ? { tone: "done" as const, label: "Received" }
      : shipment.problemReportedAt !== undefined
        ? { tone: "attention" as const, label: "Problem reported" }
        : onTheWay
          ? { tone: "progress" as const, label: "On the way" }
          : { tone: "neutral" as const, label: "Waiting to ship" };

  return (
    <section className={`${cardClass} space-y-4 text-sm`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink font-semibold">Shipment · {info.label}</h2>
        <StatusChip tone={stageChip.tone}>{stageChip.label}</StatusChip>
      </div>
      <div className="space-y-3">
        <CopyRow label={info.numberLabel} value={shipment.trackingNumber} />
        {shipment.recipientPhone !== undefined && (
          <CopyRow label="Recipient's phone" value={shipment.recipientPhone} />
        )}
        {shipment.trackingLink !== undefined && (
          <CopyRow label="Tracking link" value={shipment.trackingLink} />
        )}
      </div>
      <a
        className={secondaryButton}
        href={shipment.trackingLink ?? info.portal}
        rel="noopener noreferrer"
        target="_blank"
      >
        Track on {info.label}
      </a>

      <div>
        <ol className="space-y-1">
          {TRACKING_STAGES.map((stage) => {
            const at = reached.get(stage.id);

            return (
              <li
                className="flex flex-wrap justify-between gap-x-3"
                key={stage.id}
              >
                <span className={at ? "text-ink font-medium" : "text-ink-soft"}>
                  {stage.label}
                </span>
                <span className="text-ink-soft">
                  {at ? dateTimeFormat.format(at) : "—"}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="text-ink-soft mt-2">
          Progress is updated by hand by the brand, not read from the courier.
        </p>
      </div>

      {shipment.receivedAt !== undefined && (
        <p className="text-ink font-medium">
          Received {dateTimeFormat.format(shipment.receivedAt)}
        </p>
      )}

      {onTheWay && shipment.problemReportedAt !== undefined && (
        <p className="bg-pending-soft text-pending rounded-xl p-3">
          {viewer === "brand"
            ? `The creator says it hasn't arrived. Check with ${info.label}.`
            : "You reported that it hasn't arrived. The brand is checking with the courier."}
        </p>
      )}

      {onTheWay &&
        viewer === "brand" &&
        current < TRACKING_STAGES.length - 1 && (
          <div className="border-line space-y-2 border-t pt-4">
            <h3 className="text-ink font-semibold">Update progress</h3>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {TRACKING_STAGES.slice(current + 1).map((stage) => (
                <button
                  className={secondaryButton}
                  disabled={busy !== null}
                  key={stage.id}
                  onClick={() =>
                    run(stage.id, () =>
                      updateStage({ orderId, stage: stage.id }),
                    )
                  }
                  type="button"
                >
                  {busy === stage.id ? "Saving…" : stage.label}
                </button>
              ))}
            </div>
          </div>
        )}

      {onTheWay && viewer === "creator" && (
        <div className="border-line space-y-2 border-t pt-4">
          {delivered && shipment.autoReceiveAt !== undefined && (
            <p className="text-ink">
              Confirms automatically on{" "}
              {dateTimeFormat.format(shipment.autoReceiveAt)}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              className={primaryButton}
              disabled={busy !== null}
              onClick={() =>
                run("received", () => confirmReceived({ orderId }))
              }
              type="button"
            >
              {busy === "received" ? "Saving…" : "I received the product"}
            </button>
            {delivered && shipment.problemReportedAt === undefined && (
              <button
                className={secondaryButton}
                disabled={busy !== null}
                onClick={() =>
                  run("report", () => reportNotReceived({ orderId }))
                }
                type="button"
              >
                {busy === "report" ? "Saving…" : "Not received yet"}
              </button>
            )}
          </div>
        </div>
      )}

      <ErrorLine text={error} />
    </section>
  );
}

/** Courier details, progress and receipt for orders with a physical product. */
export function ShipmentPanel({ orderId, status, viewer }: Props) {
  const data = useQuery(api.shipments.getForOrder, { orderId });
  const shipTo =
    viewer === "brand" && data?.shipTo ? (
      <ShipToCard shipTo={data.shipTo} />
    ) : null;

  if (status === "awaiting_shipment") {
    // The creator's order view already says it is waiting for the brand.
    return viewer === "brand" ? (
      <div className="space-y-4">
        {shipTo}
        <ShipForm orderId={orderId} shipToPhone={data?.shipTo?.phone ?? ""} />
      </div>
    ) : null;
  }

  if (data === undefined) {
    return <LoadingState label="Loading shipment…" />;
  }

  if (data === null || data.shipment === null) {
    return shipTo;
  }

  return (
    <div className="space-y-4">
      {shipTo}
      <Tracking
        orderId={orderId}
        shipment={data.shipment}
        status={status}
        viewer={viewer}
      />
    </div>
  );
}
