"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { type FormEvent, useId, useState } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ORDER_TEXT_MAX_CHARS } from "@/convex/lib/config";

type Campaign = Doc<"campaigns">;
type PayModel = Campaign["defaultPayModel"];
type Terms = Campaign["defaultTerms"];
type Applicant = NonNullable<
  FunctionReturnType<typeof api.campaignOrders.listApplicants>
>[number];

const MODEL_LABELS: Record<PayModel, string> = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
};

const PREFERENCE_LABELS: Record<Applicant["preferredPayModel"], string> = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
  either: "Open to either",
};

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const inputClass =
  "border-line bg-paper mt-1 block min-h-11 w-full rounded-(--radius-control) border px-3 text-base";
const labelClass = "block text-sm font-semibold";
const cardClass =
  "border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]";

/** The thrown message without the Convex request details around it. */
function errorMessage(error: unknown, fallback: string) {
  const match =
    error instanceof Error
      ? error.message.match(/Uncaught Error: (.+?)(?:\n|\s+at |$)/)
      : null;

  return match?.[1] ?? fallback;
}

// Whole numbers; an empty optional field means "not set".
const wholeNumber = z.coerce
  .number<string>({ error: "Use whole numbers." })
  .int("Use whole numbers.")
  .positive("Use numbers above 0.");
const optionalWhole = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(wholeNumber.optional());

const offerSchema = z.object({
  payDays: wholeNumber,
  viewTarget: optionalWhole,
  fixedPrice: optionalWhole,
  bonus: optionalWhole,
  maxPrice: optionalWhole,
  ratePer1k: optionalWhole,
});

type Fields = Record<keyof z.input<typeof offerSchema>, string>;

const text = (value: number | undefined) =>
  value === undefined ? "" : String(value);

function fieldsFrom(terms: Terms): Fields {
  return {
    payDays: text(terms.payDays),
    viewTarget: text(terms.viewTarget),
    fixedPrice: text(terms.fixedPrice),
    bonus: text(terms.bonus),
    maxPrice: text(terms.maxPrice),
    ratePer1k: text(terms.ratePer1k),
  };
}

/** Only the fields the chosen model uses; the server checks the rest. */
function termsFor(model: PayModel, parsed: z.output<typeof offerSchema>) {
  const base = { payDays: parsed.payDays, viewTarget: parsed.viewTarget };

  if (model === "fixed_bonus") {
    return { ...base, fixedPrice: parsed.fixedPrice, bonus: parsed.bonus };
  }

  return {
    ...base,
    maxPrice: parsed.maxPrice,
    // With a view target the server works the rate out itself.
    ratePer1k: parsed.viewTarget === undefined ? parsed.ratePer1k : undefined,
  };
}

/** Pulls the profile ID out of a /creators/<id> link, or takes a bare ID. */
function profileIdFrom(input: string) {
  const trimmed = input.trim();

  try {
    const segments = new URL(trimmed).pathname.split("/").filter(Boolean);
    return segments.at(-1) ?? "";
  } catch {
    return trimmed.split(/[/?#]/).filter(Boolean).at(-1) ?? "";
  }
}

function OfferForm({
  campaign,
  profileId,
  preference,
  applicationId,
  onDone,
}: {
  campaign: Campaign;
  profileId: string;
  preference?: Applicant["preferredPayModel"];
  applicationId?: Id<"applications">;
  onDone: () => void;
}) {
  const offer = useMutation(api.campaignOrders.offer);
  const [model, setModel] = useState<PayModel>(campaign.defaultPayModel);
  const [fields, setFields] = useState<Fields>(() =>
    fieldsFrom(campaign.defaultTerms),
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const set = (key: keyof Fields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = offerSchema.safeParse(fields);

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the numbers.");
      return;
    }

    setError(null);
    setSending(true);
    try {
      await offer({
        campaignId: campaign._id,
        profileId,
        payModel: model,
        terms: termsFor(model, parsed.data),
        ...(applicationId === undefined ? {} : { applicationId }),
      });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught, "Could not send the offer."));
      setSending(false);
    }
  }

  const numberField = (key: keyof Fields, label: string, hint?: string) => (
    <div>
      <label className={labelClass} htmlFor={`${id}-${key}`}>
        {label}
      </label>
      <input
        className={inputClass}
        id={`${id}-${key}`}
        inputMode="numeric"
        onChange={(event) => set(key)(event.target.value)}
        value={fields[key]}
      />
      {hint && <p className="text-ink-soft mt-1 text-xs">{hint}</p>}
    </div>
  );

  const mismatch =
    preference !== undefined && preference !== "either" && preference !== model;

  return (
    <form className="border-line mt-3 space-y-3 border-t pt-3" onSubmit={onSubmit}>
      <fieldset>
        <legend className={labelClass}>Pay model</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {(Object.keys(MODEL_LABELS) as PayModel[]).map((option) => (
            <label
              className="border-line has-checked:border-primary has-checked:bg-primary-soft flex min-h-11 cursor-pointer items-center gap-3 rounded-(--radius-card) border px-3"
              key={option}
            >
              <input
                checked={model === option}
                className="accent-primary size-4 shrink-0"
                name={`${id}-model`}
                onChange={() => setModel(option)}
                type="radio"
              />
              <span className="text-sm">{MODEL_LABELS[option]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {mismatch && (
        <p className="bg-pending-soft text-pending rounded-(--radius-control) p-3 text-sm">
          This creator prefers {MODEL_LABELS[preference]}.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {numberField("payDays", "Pay days")}
        {numberField(
          "viewTarget",
          "View target (optional)",
          "A view target encourages more engagement with your product.",
        )}
        {model === "fixed_bonus" ? (
          <>
            {numberField("fixedPrice", "Fixed price (৳)")}
            {numberField("bonus", "Bonus (৳, optional)")}
          </>
        ) : (
          <>
            {numberField("maxPrice", "Max price (৳)")}
            {fields.viewTarget.trim() === "" &&
              numberField("ratePer1k", "Rate per 1,000 views (৳)")}
          </>
        )}
      </div>
      {error !== null && (
        <p className="text-danger text-sm break-words" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button disabled={sending} type="submit">
          {sending ? "Sending…" : "Send offer"}
        </Button>
        <Button onClick={onDone} type="button" variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RejectForm({
  applicationId,
  onDone,
}: {
  applicationId: Id<"applications">;
  onDone: () => void;
}) {
  const reject = useMutation(api.campaignOrders.reject);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSending(true);
    try {
      await reject({
        applicationId,
        ...(note.trim() === "" ? {} : { note }),
      });
      onDone();
    } catch (caught) {
      setError(errorMessage(caught, "Could not reject."));
      setSending(false);
    }
  }

  return (
    <form className="border-line mt-3 space-y-3 border-t pt-3" onSubmit={onSubmit}>
      <div>
        <label className={labelClass} htmlFor={`${id}-note`}>
          Note to the creator (optional)
        </label>
        <textarea
          className="border-line bg-paper mt-1 block w-full rounded-(--radius-control) border p-3 text-base"
          id={`${id}-note`}
          maxLength={ORDER_TEXT_MAX_CHARS}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          value={note}
        />
      </div>
      {error !== null && (
        <p className="text-danger text-sm break-words" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button disabled={sending} type="submit" variant="secondary">
          {sending ? "Rejecting…" : "Reject"}
        </Button>
        <Button onClick={onDone} type="button" variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ApplicantCard({
  applicant,
  campaign,
}: {
  applicant: Applicant;
  campaign: Campaign;
}) {
  const [mode, setMode] = useState<"offer" | "reject" | null>(null);
  // Read once per render; the server checks the time again on reject.
  const [applicationsClosed] = useState(() => Date.now() >= campaign.applyBy);

  return (
    <li className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">
          <a
            className="inline-flex min-h-11 items-center underline-offset-2 hover:underline"
            href={`/creators/${applicant.profileId}`}
            rel="noopener noreferrer"
            target="_blank"
          >
            {applicant.displayName}
          </a>
        </h4>
        {applicant.status === "accepted" && (
          <StatusChip tone="done">Offer sent</StatusChip>
        )}
      </div>
      <p className="text-sm">
        Prefers: {PREFERENCE_LABELS[applicant.preferredPayModel]}
      </p>
      <p className="text-ink-soft text-xs">
        Completed orders: {applicant.completedOrders}
        {applicant.sampleId !== null && " · Sample attached on their profile"}
      </p>
      <p className="text-ink-soft mt-2 text-sm whitespace-pre-line">
        {applicant.pitch}
      </p>
      {applicant.status === "applied" &&
        (mode === "offer" ? (
          <OfferForm
            applicationId={applicant._id}
            campaign={campaign}
            onDone={() => setMode(null)}
            preference={applicant.preferredPayModel}
            profileId={applicant.profileId}
          />
        ) : mode === "reject" ? (
          <RejectForm applicationId={applicant._id} onDone={() => setMode(null)} />
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button onClick={() => setMode("offer")} type="button">
              Make an offer
            </Button>
            {applicationsClosed ? (
              <Button
                onClick={() => setMode("reject")}
                type="button"
                variant="secondary"
              >
                Reject
              </Button>
            ) : (
              <p className="text-ink-soft self-center text-xs">
                You can reject once applications close on{" "}
                {dateFormat.format(campaign.applyBy)}.
              </p>
            )}
          </div>
        ))}
    </li>
  );
}

function InviteCreator({ campaign }: { campaign: Campaign }) {
  const [link, setLink] = useState("");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const id = useId();

  if (profileId !== null) {
    return (
      <div className={cardClass}>
        <p className="text-sm font-semibold">Offer to {profileId}</p>
        <OfferForm
          campaign={campaign}
          onDone={() => {
            setProfileId(null);
            setLink("");
            setSent(true);
          }}
          profileId={profileId}
        />
      </div>
    );
  }

  return (
    <form
      className={`${cardClass} space-y-3`}
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = profileIdFrom(link);
        if (parsed !== "") {
          setSent(false);
          setProfileId(parsed);
        }
      }}
    >
      <div>
        <label className={labelClass} htmlFor={`${id}-link`}>
          Invite a creator
        </label>
        <input
          className={inputClass}
          id={`${id}-link`}
          onChange={(event) => setLink(event.target.value)}
          placeholder="Profile link or ID"
          value={link}
        />
        <p className="text-ink-soft mt-1 text-xs">
          Copy it from the creator&apos;s page in Find creators.
        </p>
      </div>
      {sent && (
        <p className="text-success text-sm" role="status">
          Offer sent. It waits for your payment under Briefs.
        </p>
      )}
      <Button
        className="w-full sm:w-auto"
        disabled={link.trim() === ""}
        type="submit"
        variant="secondary"
      >
        Next: set the offer
      </Button>
    </form>
  );
}

function CampaignSection({ campaign }: { campaign: Campaign }) {
  const applicants = useQuery(api.campaignOrders.listApplicants, {
    campaignId: campaign._id,
  });

  return (
    <section
      aria-label={`Applicants for ${campaign.title}`}
      className="border-line space-y-3 border-t pt-4"
    >
      <h3 className="text-base font-semibold [overflow-wrap:anywhere]">
        {campaign.title}
      </h3>
      <p className="text-ink-soft text-sm">
        Default offer: {MODEL_LABELS[campaign.defaultPayModel]}, up to{" "}
        <Money
          amount={
            campaign.defaultPayModel === "fixed_bonus"
              ? (campaign.defaultTerms.fixedPrice ?? 0) +
                (campaign.defaultTerms.bonus ?? 0)
              : (campaign.defaultTerms.maxPrice ?? 0)
          }
        />
      </p>
      {applicants === undefined ? (
        <p className="text-ink-soft text-sm">Loading applicants…</p>
      ) : applicants === null || applicants.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No applicants yet
        </p>
      ) : (
        <ul className="grid items-start gap-3 sm:grid-cols-2">
          {applicants.map((applicant) => (
            <ApplicantCard
              applicant={applicant}
              campaign={campaign}
              key={applicant._id}
            />
          ))}
        </ul>
      )}
      <InviteCreator campaign={campaign} />
    </section>
  );
}

/** Applicants and invites for each of the signed-in brand's open campaigns. */
export function CampaignApplicants() {
  const campaigns = useQuery(api.campaigns.listMine);

  if (campaigns === undefined) {
    return <p className="text-ink-soft text-sm">Loading…</p>;
  }

  const open = (campaigns ?? []).filter((c) => c.status === "open");

  if (open.length === 0) {
    return (
      <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
        Applicants show here once you have an open campaign.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {open.map((campaign) => (
        <CampaignSection campaign={campaign} key={campaign._id} />
      ))}
    </div>
  );
}
