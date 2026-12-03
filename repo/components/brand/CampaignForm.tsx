"use client";

import { useMutation, useQuery } from "convex/react";
import { FormEvent, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { holdFor } from "@/convex/lib/campaignTerms";
import {
  BRIEF_TITLE_MAX_CHARS,
  CAMPAIGN_MAX_SLOTS,
  CAMPAIGN_PAY_DAYS_MAX,
  CAMPAIGN_PAY_DAYS_MIN,
} from "@/convex/lib/config";
import {
  campaignSchema,
  DAY_MS,
  PAY_MODELS,
  PLATFORMS,
  rateFromTarget,
  type PayModelId,
} from "@/lib/validation/campaign";

// Set to "true" only once Meta checks V20 and V21 (task 9.1) are Confirmed.
const FACEBOOK_ENABLED = process.env.NEXT_PUBLIC_FACEBOOK_CAMPAIGNS === "true";

const cardClass =
  "space-y-5 rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const labelClass = "text-sm font-semibold text-ink";
const hintClass = "text-ink-soft mt-1 block text-sm";

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

/** A local calendar date as the yyyy-mm-dd string a date input uses. */
function localDate(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The last moment of the chosen day in local time, or NaN if no day is chosen. */
function endOfLocalDay(value: string) {
  return new Date(`${value}T23:59:59.999`).getTime();
}

/** A number field's value: undefined when empty, NaN when not a number. */
function optionalNumber(value: string) {
  return value.trim() === "" ? undefined : Number(value);
}

const subscribeToNothing = () => () => {};
const noDate = () => "";

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="text-danger mt-1 block text-sm">{message}</span>
  ) : null;
}

type NumberField =
  | "slots"
  | "payDays"
  | "fixedPrice"
  | "bonus"
  | "maxPrice"
  | "ratePer1k"
  | "viewTarget";

const EMPTY_NUMBERS: Record<NumberField, string> = {
  slots: "1",
  payDays: "14",
  fixedPrice: "",
  bonus: "",
  maxPrice: "",
  ratePer1k: "",
  viewTarget: "",
};

export function CampaignForm() {
  const briefs = useQuery(api.briefs.listMine);
  const create = useMutation(api.campaigns.create);

  const [briefId, setBriefId] = useState("");
  const [title, setTitle] = useState("");
  const [platforms, setPlatforms] = useState<("instagram" | "facebook")[]>([
    "instagram",
  ]);
  const [model, setModel] = useState<PayModelId>("fixed_bonus");
  const [numbers, setNumbers] = useState(EMPTY_NUMBERS);
  const [hasTarget, setHasTarget] = useState(false);
  const [applyBy, setApplyBy] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Empty on the server, whose time zone may differ from the browser's.
  const minDate = useSyncExternalStore(
    subscribeToNothing,
    () => localDate(Date.now() + DAY_MS),
    noDate,
  );

  const brief = briefs?.find((item) => item._id === briefId);
  const num = (field: NumberField) => optionalNumber(numbers[field]);
  const viewTarget = hasTarget ? num("viewTarget") : undefined;

  // Only the fields for the chosen model, so the server sees clean terms.
  const terms =
    model === "fixed_bonus"
      ? {
          payDays: num("payDays"),
          fixedPrice: num("fixedPrice"),
          bonus: num("bonus"),
          viewTarget,
        }
      : {
          payDays: num("payDays"),
          maxPrice: num("maxPrice"),
          ratePer1k: viewTarget === undefined ? num("ratePer1k") : undefined,
          viewTarget,
        };

  const maxPrice = num("maxPrice");
  const targetRate =
    model === "pay_per_view" &&
    maxPrice !== undefined &&
    viewTarget !== undefined &&
    maxPrice > 0 &&
    viewTarget > 0
      ? rateFromTarget(maxPrice, viewTarget)
      : undefined;

  const hold = holdFor(model, {
    payDays: 0,
    fixedPrice: terms.fixedPrice,
    bonus: "bonus" in terms ? terms.bonus : undefined,
    maxPrice: "maxPrice" in terms ? terms.maxPrice : undefined,
  });
  const showHold = Number.isFinite(hold) && hold > 0;

  function setNumber(field: NumberField, value: string) {
    setNumbers((current) => ({ ...current, [field]: value }));
  }

  function togglePlatform(id: "instagram" | "facebook") {
    setPlatforms((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    setSaved(false);

    const result = campaignSchema.safeParse({
      briefId,
      title,
      platforms,
      slots: num("slots"),
      defaultPayModel: model,
      defaultTerms: terms,
      applyBy: endOfLocalDay(applyBy),
    });
    const next: Record<string, string> = {};
    if (!result.success) {
      for (const issue of result.error.issues) {
        next[issue.path.join(".")] ??= issue.message;
      }
    } else if (brief && result.data.applyBy > brief.deadline) {
      next.applyBy = "Apply-by date must be on or before the brief's deadline.";
    }
    setErrors(next);
    if (!result.success || Object.keys(next).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await create({
        ...result.data,
        briefId: result.data.briefId as Id<"briefs">,
      });
      setTitle("");
      setNumbers(EMPTY_NUMBERS);
      setHasTarget(false);
      setApplyBy("");
      setSaved(true);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "Could not save your campaign.",
      );
    } finally {
      setSaving(false);
    }
  }

  function numberField(field: NumberField, label: string, hint?: string) {
    return (
      <label className="block">
        <span className={labelClass}>{label}</span>
        {hint && <span className={hintClass}>{hint}</span>}
        <input
          className={`mt-2 min-w-0 ${inputClass}`}
          inputMode="numeric"
          onChange={(event) => setNumber(field, event.target.value)}
          value={numbers[field]}
        />
        <FieldError
          message={errors[field] ?? errors[`defaultTerms.${field}`]}
        />
      </label>
    );
  }

  if (briefs === undefined) {
    return <p className="text-ink-soft text-sm">Loading your briefs…</p>;
  }

  if (briefs === null || briefs.length === 0) {
    return (
      <div className="border-line bg-paper flex flex-col items-center gap-4 rounded-2xl border p-8 text-center">
        <p className="text-ink-soft text-sm">
          A campaign starts from a brief. Write one first.
        </p>
        <Button href="/brand/briefs/new">New brief</Button>
      </div>
    );
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <section className={cardClass}>
        <label className="block">
          <span className={labelClass}>Brief</span>
          <select
            className={`mt-2 min-w-0 ${inputClass}`}
            onChange={(event) => setBriefId(event.target.value)}
            value={briefId}
          >
            <option value="">Choose a brief</option>
            {briefs.map((item) => (
              <option key={item._id} value={item._id}>
                {item.title}
              </option>
            ))}
          </select>
          <FieldError message={errors.briefId} />
        </label>
        <label className="block">
          <span className={labelClass}>Title</span>
          <input
            className={`mt-2 min-w-0 ${inputClass}`}
            maxLength={BRIEF_TITLE_MAX_CHARS}
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
          <FieldError message={errors.title} />
        </label>
        <fieldset>
          <legend className={labelClass}>Platforms</legend>
          <div className="mt-2 space-y-1">
            {PLATFORMS.map((item) => {
              const disabled = item.id === "facebook" && !FACEBOOK_ENABLED;
              return (
                <label
                  className={`flex min-h-11 items-start gap-3 py-1 ${disabled ? "opacity-60" : "cursor-pointer"}`}
                  key={item.id}
                >
                  <input
                    checked={platforms.includes(item.id)}
                    className="accent-primary mt-1 size-4 shrink-0"
                    disabled={disabled}
                    onChange={() => togglePlatform(item.id)}
                    type="checkbox"
                  />
                  <span className="text-sm">
                    <span className="text-ink block font-medium">
                      {item.label}
                    </span>
                    {disabled && (
                      <span className="text-ink-soft block">
                        Facebook campaigns are coming soon
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
          <FieldError message={errors.platforms} />
        </fieldset>
        {numberField(
          "slots",
          "Creators",
          `How many creators you want, 1 to ${CAMPAIGN_MAX_SLOTS}.`,
        )}
        <label className="block">
          <span className={labelClass}>Apply by</span>
          <input
            className={`mt-2 min-w-0 ${inputClass}`}
            max={brief ? localDate(brief.deadline) : undefined}
            min={minDate}
            onChange={(event) => setApplyBy(event.target.value)}
            type="date"
            value={applyBy}
          />
          {brief && (
            <span className={hintClass}>
              The brief is due {dateFormat.format(brief.deadline)}.
            </span>
          )}
          <FieldError message={errors.applyBy} />
        </label>
      </section>

      <section className={cardClass}>
        <fieldset>
          <legend className={labelClass}>How creators are paid</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {PAY_MODELS.map((item) => (
              <button
                aria-pressed={model === item.id}
                className={`min-h-11 rounded-2xl border p-4 text-left ${model === item.id ? "border-primary bg-primary-soft" : "border-line bg-card"}`}
                key={item.id}
                onClick={() => {
                  setModel(item.id);
                  setErrors({});
                }}
                type="button"
              >
                <span
                  className={`block text-sm font-semibold ${model === item.id ? "text-primary" : "text-ink"}`}
                >
                  {item.label}
                </span>
                <span className="text-ink-soft mt-1 block text-sm">
                  {item.hint}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        {model === "fixed_bonus" ? (
          <>
            {numberField("fixedPrice", "Fixed price (taka)")}
            {numberField(
              "bonus",
              "Bonus (taka, optional)",
              "Paid once the video reaches your view target.",
            )}
          </>
        ) : (
          <>
            {numberField(
              "maxPrice",
              "Max price (taka)",
              "The most a creator can earn.",
            )}
            {!hasTarget &&
              numberField("ratePer1k", "Rate per 1,000 views (taka)")}
          </>
        )}
        {numberField(
          "payDays",
          "Pay days",
          `Days the video is paid for, ${CAMPAIGN_PAY_DAYS_MIN} to ${CAMPAIGN_PAY_DAYS_MAX}.`,
        )}
        <div>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
            <input
              checked={hasTarget}
              className="accent-primary mt-1 size-4 shrink-0"
              onChange={(event) => setHasTarget(event.target.checked)}
              type="checkbox"
            />
            <span className="text-sm">
              <span className="text-ink block font-medium">
                Add a view target (optional)
              </span>
              <span className="text-ink-soft block">
                A view target encourages more engagement with your product.
              </span>
            </span>
          </label>
          {hasTarget && numberField("viewTarget", "View target (views)")}
          {targetRate !== undefined && (
            <p className="text-ink mt-2 text-sm">
              Rate: <Money amount={targetRate} /> per 1,000 views (worked out
              from your target)
            </p>
          )}
        </div>
        {showHold && (
          <p className="border-line bg-paper rounded-2xl border p-4 text-sm">
            Each creator can earn up to <Money amount={hold} />. You pay{" "}
            <Money amount={hold} /> per creator when you accept them; anything
            they don&apos;t earn comes back to you.
          </p>
        )}
      </section>

      <div className="flex flex-col items-start gap-3">
        <Button className="w-full sm:w-auto" disabled={saving} type="submit">
          {saving ? "Saving…" : "Save campaign"}
        </Button>
        {saved && (
          <p className="text-ink-soft text-sm" role="status">
            Campaign saved.
          </p>
        )}
        {serverError && (
          <p className="text-danger max-w-full text-sm break-words">
            {serverError}
          </p>
        )}
      </div>
    </form>
  );
}

const STATUS_LABELS = {
  open: "Open",
  closed: "Closed",
  cancelled: "Cancelled",
} as const;

const CONFIRM_TEXT = {
  close:
    "Close this campaign? No new creators can apply. Orders already made carry on.",
  cancel: "Cancel this campaign? It can't be reopened.",
} as const;

/** The signed-in brand's campaigns, with Close and Cancel. */
export function CampaignList() {
  const campaigns = useQuery(api.campaigns.listMine);
  const close = useMutation(api.campaigns.close);
  const cancel = useMutation(api.campaigns.cancel);
  const [confirming, setConfirming] = useState<{
    id: Id<"campaigns">;
    action: "close" | "cancel";
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (confirming === null) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const run = confirming.action === "close" ? close : cancel;
      await run({ campaignId: confirming.id });
      setConfirming(null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update the campaign.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (campaigns === undefined) {
    return <p className="text-ink-soft text-sm">Loading your campaigns…</p>;
  }

  if (campaigns === null || campaigns.length === 0) {
    return (
      <p className="border-line bg-paper text-ink-soft rounded-2xl border p-8 text-center text-sm">
        No campaigns yet
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {campaigns.map((campaign) => {
        const isConfirming = confirming?.id === campaign._id;
        return (
          <li
            className="border-line bg-paper rounded-2xl border p-5"
            key={campaign._id}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-ink min-w-0 font-semibold break-words">
                {campaign.title}
              </h3>
              <span className="text-ink-soft text-sm font-medium">
                {STATUS_LABELS[campaign.status]}
              </span>
            </div>
            <p className="text-ink-soft mt-1 text-sm">
              {
                PAY_MODELS.find((item) => item.id === campaign.defaultPayModel)
                  ?.label
              }
              {" · Up to "}
              <Money
                amount={holdFor(
                  campaign.defaultPayModel,
                  campaign.defaultTerms,
                )}
              />
              {" per creator · "}
              {campaign.slots} {campaign.slots === 1 ? "creator" : "creators"}
              {" · Apply by "}
              {dateFormat.format(campaign.applyBy)}
            </p>
            {campaign.status === "open" && !isConfirming && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  onClick={() => {
                    setError(null);
                    setConfirming({ id: campaign._id, action: "close" });
                  }}
                  variant="secondary"
                >
                  Close
                </Button>
                <Button
                  onClick={() => {
                    setError(null);
                    setConfirming({ id: campaign._id, action: "cancel" });
                  }}
                  variant="ghost"
                >
                  Cancel campaign
                </Button>
              </div>
            )}
            {isConfirming && (
              <div className="border-line mt-3 space-y-3 border-t pt-3">
                <p className="text-ink text-sm">
                  {CONFIRM_TEXT[confirming.action]}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy} onClick={confirm}>
                    {confirming.action === "close"
                      ? "Yes, close it"
                      : "Yes, cancel it"}
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => setConfirming(null)}
                    variant="secondary"
                  >
                    Keep it open
                  </Button>
                </div>
                {error && (
                  <p className="text-danger text-sm break-words">{error}</p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
