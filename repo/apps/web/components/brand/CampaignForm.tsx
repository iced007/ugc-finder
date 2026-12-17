"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useSyncExternalStore } from "react";

import { CampaignSection } from "@/components/brand/CampaignApplicants";
import { CampaignOrders } from "@/components/brand/CampaignOrders";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { holdFor } from "@/convex/lib/campaignTerms";
import {
  BRIEF_TITLE_MAX_CHARS,
  CAMPAIGN_MAX_SLOTS,
  CAMPAIGN_MIN_SLOTS,
  CAMPAIGN_PAY_DAYS_MAX,
  CAMPAIGN_DAILY_WARN_TAKA,
  CAMPAIGN_PAY_DAYS_MIN,
  CAMPAIGN_PRICE_MAX_TAKA,
  CAMPAIGN_PRICE_MIN_TAKA,
  CAMPAIGN_RATE_PER_1K_MAX_TAKA,
  CAMPAIGN_RATE_PER_1K_MIN_TAKA,
  CAMPAIGN_VIEW_TARGET_MAX,
  CAMPAIGN_VIEW_TARGET_MIN,
} from "@/convex/lib/config";
import {
  campaignSchema,
  DAY_MS,
  PAY_MODELS,
  PLATFORMS,
  rateFromTarget,
  type PayModelId,
} from "@/lib/validation/campaign";
import { formatDate } from "@/lib/formatDate";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";
import { userMessage } from "@/lib/userError";

// Set to "true" only once Meta checks V20 and V21 (task 9.1) are Confirmed.
const FACEBOOK_ENABLED = process.env.NEXT_PUBLIC_FACEBOOK_CAMPAIGNS === "true";

const cardClass =
  "space-y-5 rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const labelClass = "text-sm font-semibold text-ink";
const hintClass = "text-ink-soft mt-1 block text-sm";
const headingClass = "text-xl font-bold";
const stepClass =
  "border-field bg-card text-ink disabled:bg-neutral-soft disabled:text-muted size-12 border text-xl font-semibold disabled:cursor-not-allowed";

/** A radio or checkbox card; the focus ring is in globals.css. */
function choiceClass(selected: boolean, disabled = false) {
  return `choice-card relative flex min-h-11 items-start gap-3 rounded-xl border p-4 ${selected ? "border-primary bg-primary-soft shadow-[inset_0_0_0_1px_var(--color-primary)]" : "border-field bg-card"} ${disabled ? "opacity-60" : "cursor-pointer"}`;
}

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

/** True for a whole number from min to max. */
function inLimits(
  value: number | undefined,
  min: number,
  max: number,
): value is number {
  return (
    value !== undefined &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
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
  slots: String(CAMPAIGN_MIN_SLOTS),
  payDays: "14",
  fixedPrice: "",
  bonus: "",
  maxPrice: "",
  ratePer1k: "",
  viewTarget: "",
};

export function CampaignForm() {
  const router = useRouter();
  const briefs = useQuery(api.briefs.listMine);
  const create = useMutation(api.campaigns.create);

  const [briefId, setBriefId] = useState("");
  // Read once; the server checks the dates again on save.
  const [openedAt] = useState(() => Date.now());
  const [title, setTitle] = useState("");
  const [platforms, setPlatforms] = useState<("instagram" | "facebook")[]>([]);
  const [model, setModel] = useState<PayModelId>("fixed_bonus");
  const [numbers, setNumbers] = useState(EMPTY_NUMBERS);
  const [hasTarget, setHasTarget] = useState(false);
  const [applyBy, setApplyBy] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Empty on the server, whose time zone may differ from the browser's.
  const minDate = useSyncExternalStore(
    subscribeToNothing,
    () => localDate(Date.now() + DAY_MS),
    noDate,
  );

  const brief = briefs?.find((item) => item._id === briefId);
  const slots = Number(numbers.slots);
  const num = (field: NumberField) => optionalNumber(numbers[field]);
  // For fixed price the target only decides the bonus: hidden, and not sent,
  // until a bonus is entered, then required. For pay per view it is optional.
  const hasBonus = numbers.bonus.trim() !== "";
  const viewTarget = (model === "fixed_bonus" ? hasBonus : hasTarget)
    ? num("viewTarget")
    : undefined;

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
  // Only from numbers inside their limits, so the preview never shows a rate
  // the server would reject.
  const targetRate =
    model === "pay_per_view" &&
    inLimits(maxPrice, CAMPAIGN_PRICE_MIN_TAKA, CAMPAIGN_PRICE_MAX_TAKA) &&
    inLimits(viewTarget, CAMPAIGN_VIEW_TARGET_MIN, CAMPAIGN_VIEW_TARGET_MAX)
      ? rateFromTarget(maxPrice, viewTarget)
      : undefined;

  const hold = holdFor(model, {
    payDays: 0,
    fixedPrice: terms.fixedPrice,
    bonus: "bonus" in terms ? terms.bonus : undefined,
    maxPrice: "maxPrice" in terms ? terms.maxPrice : undefined,
  });
  // Fixed price is paid day by day; shown once both numbers are in range.
  const dailyPay =
    model === "fixed_bonus" &&
    inLimits(
      terms.fixedPrice,
      CAMPAIGN_PRICE_MIN_TAKA,
      CAMPAIGN_PRICE_MAX_TAKA,
    ) &&
    inLimits(terms.payDays, CAMPAIGN_PAY_DAYS_MIN, CAMPAIGN_PAY_DAYS_MAX)
      ? terms.fixedPrice / terms.payDays
      : undefined;

  // A bonus alone is not a price: fixed price needs its fixed price first.
  const showHold =
    Number.isFinite(hold) &&
    hold > 0 &&
    (model === "pay_per_view" || terms.fixedPrice !== undefined);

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
      const id = await create({
        ...result.data,
        briefId: result.data.briefId as Id<"briefs">,
      });
      setTitle("");
      setNumbers(EMPTY_NUMBERS);
      setHasTarget(false);
      setApplyBy("");
      router.push(`/brand/campaigns?created=${id}`);
    } catch (error) {
      setServerError(userMessage(error, "Could not save your campaign."));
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

  // Pay per view only, under the rate, which a target replaces.
  const targetBlock = (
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
            Set a view target instead (optional)
          </span>
          <span className="text-ink-soft block">
            A view target encourages more engagement with your product.
          </span>
        </span>
      </label>
      {hasTarget && numberField("viewTarget", "View target (views)")}
      {targetRate !== undefined ? (
        <>
          <p className="text-ink mt-2 text-sm">
            Rate: <Money amount={targetRate} /> per 1,000 views (worked out from
            your target)
          </p>
          {targetRate > CAMPAIGN_RATE_PER_1K_MAX_TAKA && (
            <p className="text-danger mt-1 text-sm">
              That is more than <Money amount={CAMPAIGN_RATE_PER_1K_MAX_TAKA} />{" "}
              per 1,000 views. Raise the target or lower the max price.
            </p>
          )}
          {targetRate < CAMPAIGN_RATE_PER_1K_MIN_TAKA && (
            <p className="text-danger mt-1 text-sm">
              That is less than <Money amount={CAMPAIGN_RATE_PER_1K_MIN_TAKA} />{" "}
              per 1,000 views. Lower the target or raise the max price.
            </p>
          )}
        </>
      ) : (
        model === "pay_per_view" &&
        hasTarget && (
          <p className="text-ink-soft mt-2 text-sm">
            The rate shows once the max price is{" "}
            <Money amount={CAMPAIGN_PRICE_MIN_TAKA} /> to{" "}
            <Money amount={CAMPAIGN_PRICE_MAX_TAKA} /> and the target is{" "}
            {CAMPAIGN_VIEW_TARGET_MIN.toLocaleString("en-BD")} to{" "}
            {CAMPAIGN_VIEW_TARGET_MAX.toLocaleString("en-BD")} views.
          </p>
        )
      )}
    </div>
  );

  if (briefs === undefined) {
    return <p className="text-ink-soft text-sm">Loading your briefs…</p>;
  }

  const usable = (briefs ?? []).filter((item) => item.deadline >= openedAt);

  if (briefs === null || usable.length === 0) {
    return (
      <div className="border-line bg-paper flex flex-col items-center gap-4 rounded-2xl border p-8 text-center">
        <p className="text-ink-soft text-sm">
          {briefs === null || briefs.length === 0
            ? "A campaign starts from a brief. Write one first."
            : "The due dates on all your briefs have passed. Write a new one first."}
        </p>
        <Button href="/brand/briefs/new">New brief</Button>
      </div>
    );
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <section className={cardClass}>
        <h2 className={headingClass}>What it is</h2>
        <label className="block">
          <span className={labelClass}>Brief</span>
          <select
            className={`mt-2 min-w-0 ${inputClass}`}
            onChange={(event) => setBriefId(event.target.value)}
            value={briefId}
          >
            <option value="">Choose a brief</option>
            {briefs.map((item) => (
              <option
                disabled={item.deadline < openedAt}
                key={item._id}
                value={item._id}
              >
                {item.title}
                {item.deadline < openedAt ? " (Due date passed)" : ""}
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
          <p className="text-ink-soft mt-1 text-sm">
            Only creators with that account connected can apply.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            {PLATFORMS.map((item) => {
              const disabled = item.id === "facebook" && !FACEBOOK_ENABLED;
              const selected = platforms.includes(item.id);
              return (
                <label
                  className={`flex-[1_1_240px] ${choiceClass(selected, disabled)}`}
                  key={item.id}
                >
                  <input
                    checked={selected}
                    className="accent-primary mt-1 size-4 shrink-0"
                    disabled={disabled}
                    onChange={() => togglePlatform(item.id)}
                    type="checkbox"
                  />
                  <span>
                    <span className="text-ink block font-semibold">
                      {item.label}
                    </span>
                    {disabled && (
                      <span className="text-ink-soft block text-sm">
                        Coming soon
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
          <FieldError message={errors.platforms} />
        </fieldset>
      </section>

      <section className={cardClass}>
        <h2 className={headingClass}>Who can apply</h2>
        <div>
          <span className={`block ${labelClass}`} id="campaign-slots-label">
            Creators who can apply
          </span>
          <div
            aria-labelledby="campaign-slots-label"
            className="mt-2 flex"
            role="group"
          >
            <button
              aria-label="Fewer creators"
              className={`rounded-l-(--radius-control) ${stepClass}`}
              disabled={slots <= CAMPAIGN_MIN_SLOTS}
              onClick={() => setNumber("slots", String(slots - 1))}
              type="button"
            >
              −
            </button>
            <output
              aria-live="polite"
              className="border-field bg-card flex h-12 w-16 items-center justify-center border-y text-lg font-semibold tabular-nums"
            >
              {slots}
            </output>
            <button
              aria-label="More creators"
              className={`rounded-r-(--radius-control) ${stepClass}`}
              disabled={slots >= CAMPAIGN_MAX_SLOTS}
              onClick={() => setNumber("slots", String(slots + 1))}
              type="button"
            >
              +
            </button>
          </div>
          <span className={hintClass}>
            From {CAMPAIGN_MIN_SLOTS} to {CAMPAIGN_MAX_SLOTS}. You can hire any
            of them.
          </span>
          <FieldError message={errors.slots} />
        </div>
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
              The brief is due {formatDate(brief.deadline)}.
            </span>
          )}
          <FieldError message={errors.applyBy} />
        </label>
      </section>

      <section className={cardClass}>
        <h2 className={headingClass}>How creators are paid</h2>
        <fieldset>
          <legend className="sr-only">How creators are paid</legend>
          <div className="flex flex-wrap gap-3">
            {PAY_MODELS.map((item) => {
              const selected = model === item.id;
              return (
                <label
                  className={`flex-[1_1_240px] ${choiceClass(selected)}`}
                  key={item.id}
                >
                  <input
                    checked={selected}
                    className="sr-only"
                    name="payModel"
                    onChange={() => {
                      setModel(item.id);
                      setErrors({});
                    }}
                    type="radio"
                  />
                  <span
                    aria-hidden="true"
                    className={`mt-1 flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-primary" : "border-field"}`}
                  >
                    {selected && (
                      <span className="bg-primary size-2 rounded-full" />
                    )}
                  </span>
                  <span>
                    <span className="text-ink block font-semibold">
                      {item.label}
                    </span>
                    <span className="text-ink-soft block text-sm">
                      {item.hint}
                    </span>
                  </span>
                </label>
              );
            })}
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
            {hasBonus &&
              numberField(
                "viewTarget",
                "View target (views)",
                "Needed for the bonus. A view target encourages more engagement with your product.",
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
            {targetBlock}
          </>
        )}
        {numberField(
          "payDays",
          "Pay days",
          `Days the video is paid for, ${CAMPAIGN_PAY_DAYS_MIN} to ${CAMPAIGN_PAY_DAYS_MAX}.`,
        )}
        {dailyPay !== undefined && (
          <div className="-mt-3 text-sm">
            <p className="text-ink">
              About <Money amount={Math.floor(dailyPay)} /> a day per creator,
              before the platform fee.
            </p>
            {dailyPay < CAMPAIGN_DAILY_WARN_TAKA && (
              <p className="text-danger mt-1">
                That is under <Money amount={CAMPAIGN_DAILY_WARN_TAKA} /> a day.
                Consider a fixed price of at least{" "}
                <Money
                  amount={CAMPAIGN_DAILY_WARN_TAKA * (terms.payDays ?? 0)}
                />{" "}
                or fewer pay days.
              </p>
            )}
          </div>
        )}
        {showHold && (
          <p className="border-line bg-paper rounded-2xl border p-4 text-sm">
            Each creator can earn up to <Money amount={hold} />. You pay{" "}
            <Money amount={hold} /> per creator when you accept them; anything
            they don&apos;t earn comes back to you.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-3">
        {serverError && (
          <p
            className="text-danger max-w-full text-sm break-words"
            role="alert"
          >
            {serverError}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            className="w-full sm:w-auto"
            disabled={saving}
            size="lg"
            type="submit"
          >
            {saving ? "Saving…" : "Create campaign"}
          </Button>
          <Button
            className="w-full sm:w-auto"
            href="/brand/campaigns"
            size="lg"
            variant="secondary"
          >
            Cancel
          </Button>
        </div>
        <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
      </div>
    </form>
  );
}

const STATUS_CHIPS = {
  open: { label: "Open for applications", tone: "progress" },
  closed: { label: "Closed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "stopped" },
} as const;

type CampaignRow = NonNullable<
  FunctionReturnType<typeof api.campaigns.listMine>
>[number];

const CONFIRM_TEXT = {
  close:
    "Close this campaign? No new creators can apply. Orders already made carry on.",
  cancel: "Cancel this campaign? It can't be reopened.",
} as const;

/** The signed-in brand's open campaigns as cards that open in place, then past ones. */
export function CampaignList({
  openId,
  createdId,
  onToggle,
}: {
  openId: string | null;
  // Just created: its top matches are highlighted.
  createdId: string | null;
  onToggle: (id: string | null) => void;
}) {
  const campaigns = useQuery(api.campaigns.listMine);
  const [openedAt] = useState(() => Date.now());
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
      setError(userMessage(caught, "Could not update the campaign."));
    } finally {
      setBusy(false);
    }
  }

  if (campaigns === undefined) {
    return <p className="text-ink-soft text-sm">Loading your campaigns…</p>;
  }

  const open = (campaigns ?? []).filter((item) => item.status === "open");
  const past = (campaigns ?? []).filter((item) => item.status !== "open");

  function card(campaign: CampaignRow) {
    const isOpenStatus = campaign.status === "open";
    const isConfirming = confirming?.id === campaign._id;
    const expanded = openId === campaign._id;
    const cardId = `campaign-${campaign._id}`;
    const panelId = `${cardId}-panel`;
    const chip =
      isOpenStatus && campaign.applyBy < openedAt
        ? { label: "Open", tone: "neutral" as const }
        : STATUS_CHIPS[campaign.status];

    function show(next: boolean) {
      setConfirming(null);
      onToggle(next ? campaign._id : null);
    }

    return (
      <li
        className="border-line bg-card min-w-0 rounded-(--radius-card) border"
        id={cardId}
        key={campaign._id}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 p-4 sm:px-6 sm:py-5">
          <div className="min-w-0 flex-[1_1_240px]">
            <h3>
              <a
                className="text-ink hover:bg-canvas -mx-2 flex min-h-11 w-fit max-w-full items-center rounded-(--radius-control) px-2 text-lg leading-snug font-bold"
                href={`#${cardId}`}
                onClick={() => show(true)}
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {campaign.title}
                </span>
              </a>
            </h3>
            <p className="text-ink-soft text-sm">
              {PLATFORMS.filter((item) => campaign.platforms.includes(item.id))
                .map((item) => item.label)
                .join(" and ")}
              {" · "}
              {
                PAY_MODELS.find((item) => item.id === campaign.defaultPayModel)
                  ?.label
              }
              {" · Apply by "}
              {formatDate(campaign.applyBy)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
              <span className="text-[15px]">
                {campaign.applied} of {campaign.slots} creators applied
              </span>
            </div>
          </div>
          <Button
            aria-controls={expanded ? panelId : undefined}
            aria-expanded={expanded}
            className="w-full sm:w-auto"
            disabled={busy}
            onClick={() => show(!expanded)}
            size="lg"
            variant="secondary"
          >
            {expanded ? "Hide" : "See"}{" "}
            {isOpenStatus ? "applications" : "details"}
          </Button>
        </div>
        {expanded && (
          <div
            className="border-line space-y-5 border-t p-4 sm:px-6"
            id={panelId}
          >
            <p className="text-ink-soft text-sm">
              Up to{" "}
              <Money
                amount={holdFor(
                  campaign.defaultPayModel,
                  campaign.defaultTerms,
                )}
              />{" "}
              per creator
            </p>
            <CampaignOrders campaignId={campaign._id} />
            {isOpenStatus && (
              <CampaignSection
                campaign={campaign}
                highlight={campaign._id === createdId}
              />
            )}
            {isOpenStatus && !isConfirming && (
              <div className="border-line flex flex-wrap gap-2 border-t pt-3">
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
            {isOpenStatus && isConfirming && (
              <div className="border-line space-y-3 border-t pt-3">
                <p className="text-ink text-sm">
                  {CONFIRM_TEXT[confirming.action]}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy} onClick={confirm} variant="secondary">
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
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="sr-only">Current campaigns</h2>
      {open.length === 0 ? (
        <p className="border-line bg-card text-ink-soft rounded-(--radius-card) border p-8 text-center text-sm">
          {past.length === 0 ? "No campaigns yet" : "No open campaigns"}
        </p>
      ) : (
        <ul className="space-y-3.5">{open.map(card)}</ul>
      )}
      {past.length === 0 ? (
        <p className="text-ink-soft text-[15px]">
          Past campaigns show here once they close.
        </p>
      ) : (
        <section className="space-y-3.5">
          <h2 className="text-xl font-bold">Past campaigns</h2>
          <ul className="space-y-3.5">{past.map(card)}</ul>
        </section>
      )}
      {open.length + past.length > 0 && (
        <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
      )}
    </div>
  );
}
