"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useId, useState } from "react";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { APPLICATION_PITCH_MAX_CHARS } from "@/convex/lib/config";
import { CAMPAIGN_CREATOR_TERMS } from "@/lib/campaignText";
import { formatDate } from "@/lib/formatDate";
import { userMessage } from "@/lib/userError";

type Campaign = NonNullable<
  FunctionReturnType<typeof api.applications.listOpen>
>["campaigns"][number];
type Application = NonNullable<
  FunctionReturnType<typeof api.applications.listMine>
>[number];

const PLATFORM_LABELS: Record<Campaign["platforms"][number], string> = {
  instagram: "Instagram",
  facebook: "Facebook",
};

type Label = {
  label: string;
  tone: "attention" | "done" | "stopped" | "neutral";
};

/** Where an application stands, following its order once there is an offer. */
function applicationLabel(application: Application, now: number): Label {
  switch (application.status) {
    case "applied":
      return application.applyBy !== null && application.applyBy > now
        ? { label: "Waiting", tone: "attention" }
        : { label: "Brand is choosing", tone: "attention" };
    case "rejected":
      return { label: "Not picked", tone: "stopped" };
    case "withdrawn":
      return { label: "Withdrawn", tone: "neutral" };
    case "accepted":
      switch (application.orderStatus) {
        case "awaiting_payment":
          return {
            label: "Offer: waiting for brand payment",
            tone: "attention",
          };
        case "paid_in_escrow":
          return { label: "Offer: accept it", tone: "attention" };
        case "declined":
        case "cancelled":
        case "expired":
          return { label: "Offer ended", tone: "neutral" };
        default:
          return { label: "Hired", tone: "done" };
      }
  }
}

function ApplyForm({
  campaignId,
  onDone,
}: {
  campaignId: Id<"campaigns">;
  onDone: () => void;
}) {
  const apply = useMutation(api.applications.apply);
  const samples = useQuery(api.samples.listMine);
  const [pitch, setPitch] = useState("");
  const [sampleId, setSampleId] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const approvedSamples = (samples ?? []).filter(
    (sample) => sample.status === "ready" && sample.reviewStatus === "approved",
  );
  const trimmed = pitch.trim();
  const canSubmit =
    agreed &&
    !pending &&
    trimmed.length >= 1 &&
    trimmed.length <= APPLICATION_PITCH_MAX_CHARS;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apply({
        campaignId,
        pitch: trimmed,
        agreedToTerms: agreed,
        ...(sampleId === ""
          ? {}
          : { sampleId: sampleId as Id<"sampleVideos"> }),
      });
      onDone();
    } catch (caught) {
      setError(userMessage(caught, "Something went wrong. Please try again."));
      setPending(false);
    }
  }

  return (
    <form
      className="border-line mt-3 space-y-3 border-t pt-3"
      onSubmit={onSubmit}
    >
      <div>
        <label className="block text-sm font-semibold" htmlFor={`${id}-pitch`}>
          Your pitch
        </label>
        <textarea
          className="border-line bg-paper mt-1 block w-full rounded-(--radius-control) border p-3 text-base"
          id={`${id}-pitch`}
          maxLength={APPLICATION_PITCH_MAX_CHARS}
          onChange={(event) => setPitch(event.target.value)}
          required
          rows={4}
          value={pitch}
        />
        <p className="text-ink-soft mt-1 text-xs">
          {pitch.length} / {APPLICATION_PITCH_MAX_CHARS}
        </p>
      </div>
      {approvedSamples.length > 0 && (
        <div>
          <label
            className="block text-sm font-semibold"
            htmlFor={`${id}-sample`}
          >
            Sample to show (optional)
          </label>
          <select
            className="border-line bg-paper mt-1 block min-h-11 w-full rounded-(--radius-control) border px-3 text-base"
            id={`${id}-sample`}
            onChange={(event) => setSampleId(event.target.value)}
            value={sampleId}
          >
            <option value="">No sample</option>
            {approvedSamples.map((sample, index) => (
              <option key={sample._id} value={sample._id}>
                Sample {index + 1} ({Math.round(sample.durationSeconds)}s,{" "}
                {formatDate(sample.createdAt)})
              </option>
            ))}
          </select>
        </div>
      )}
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input
          checked={agreed}
          className="mt-0.5 size-5 shrink-0"
          onChange={(event) => setAgreed(event.target.checked)}
          type="checkbox"
        />
        <span>{CAMPAIGN_CREATOR_TERMS}</span>
      </label>
      {error !== null && (
        <p className="text-danger text-sm" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button disabled={!canSubmit} type="submit">
          {pending ? "Applying…" : "Apply"}
        </Button>
        <Button onClick={onDone} type="button" variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function CampaignCard({
  campaign,
  open,
  primary,
  onOpen,
}: {
  campaign: Campaign;
  open: boolean;
  primary: boolean;
  onOpen: (open: boolean) => void;
}) {
  const full = campaign.placesLeft === 0;

  return (
    <li className="border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere] sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <div className="min-w-0 flex-[1_1_240px]">
          <h3 className="text-lg leading-snug font-bold">{campaign.title}</h3>
          <p className="text-ink-soft mt-1 text-[15px]">
            {campaign.businessName} ·{" "}
            {campaign.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")} ·{" "}
            {campaign.defaultPayModel === "fixed_bonus" &&
            campaign.fixedPrice !== null ? (
              <>
                <Money amount={campaign.fixedPrice} />
                {campaign.bonus ? " + bonus" : ""}
              </>
            ) : (
              <>
                {/* maxEarning is the most in total, not a rate. */}
                up to <Money amount={campaign.maxEarning} />
                {campaign.defaultPayModel === "pay_per_view" &&
                  ", paid by views"}
              </>
            )}{" "}
            · Apply by {formatDate(campaign.applyBy)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusChip tone={full ? "neutral" : "progress"}>
              {full
                ? "No places left"
                : `${campaign.placesLeft} ${campaign.placesLeft === 1 ? "place" : "places"} left`}
            </StatusChip>
            {campaign.applied ? (
              <StatusChip tone="attention">Applied</StatusChip>
            ) : null}
          </div>
        </div>
        {!campaign.applied && !full && !open && (
          <Button
            className="w-full sm:w-auto sm:min-w-36"
            onClick={() => onOpen(true)}
            size="lg"
            type="button"
            variant={primary ? "primary" : "secondary"}
          >
            Apply
          </Button>
        )}
      </div>
      {open && !campaign.applied && (
        <>
          <p className="text-ink-soft mt-3 text-sm">
            {campaign.product}
            {campaign.category !== null && ` · ${campaign.category}`} · Paid
            over {campaign.payDays} days · Earn up to{" "}
            <Money amount={campaign.maxEarning} />
          </p>
          <ApplyForm campaignId={campaign._id} onDone={() => onOpen(false)} />
        </>
      )}
    </li>
  );
}

function OpenCampaigns() {
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<Id<"campaigns"> | null>(null);
  const result = useQuery(api.applications.listOpen, { page });

  if (result === undefined) {
    return <p className="text-ink-soft mt-4 text-sm">Loading campaigns…</p>;
  }

  if (result === null) {
    return (
      <p className="bg-paper text-ink-soft mt-4 rounded-2xl p-4 text-sm">
        Campaigns open up once your profile is approved.
      </p>
    );
  }

  if (result.campaigns.length === 0 && page === 0) {
    return (
      <p className="bg-paper text-ink-soft mt-4 rounded-2xl p-4 text-sm">
        No open campaigns right now. Check back soon.
      </p>
    );
  }

  return (
    <>
      <ul className="mt-3 space-y-3.5">
        {result.campaigns.map((campaign) => (
          <CampaignCard
            campaign={campaign}
            key={campaign._id}
            onOpen={(open) => setOpenId(open ? campaign._id : null)}
            open={openId === campaign._id}
            // One navy button: an open form has its own.
            primary={
              openId === null &&
              campaign ===
                result.campaigns.find(
                  (row) => !row.applied && row.placesLeft > 0,
                )
            }
          />
        ))}
      </ul>
      {(page > 0 || result.hasMore) && (
        <div className="mt-4 flex gap-2">
          <Button
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            type="button"
            variant="secondary"
          >
            Previous
          </Button>
          <Button
            disabled={!result.hasMore}
            onClick={() => setPage(page + 1)}
            type="button"
            variant="secondary"
          >
            Next
          </Button>
        </div>
      )}
    </>
  );
}

function ApplicationRow({ application }: { application: Application }) {
  const withdraw = useMutation(api.applications.withdraw);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const status = applicationLabel(application, now);

  async function onWithdraw() {
    setPending(true);
    setError(null);
    try {
      await withdraw({ applicationId: application._id });
    } catch (caught) {
      setError(userMessage(caught, "Something went wrong. Please try again."));
    }
    setPending(false);
  }

  return (
    <li className="border-line bg-card min-w-0 rounded-(--radius-card) border p-5 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="min-w-0 text-lg leading-snug font-bold">
          {application.title}
        </h3>
        <StatusChip tone={status.tone}>{status.label}</StatusChip>
      </div>
      <p className="text-ink-soft mt-2 text-sm">
        {application.businessName !== null && `${application.businessName} · `}
        Applied {formatDate(application.createdAt)}
      </p>
      <blockquote className="mt-2 text-[15px] leading-normal whitespace-pre-line">
        “{application.pitch}”
      </blockquote>
      {application.status === "rejected" && application.rejectNote !== null && (
        <p className="text-ink-soft mt-2 text-sm whitespace-pre-line">
          Brand&apos;s note: {application.rejectNote}
        </p>
      )}
      {application.orderStatus === "paid_in_escrow" && (
        <Link
          className="mt-1 inline-flex min-h-11 items-center font-semibold underline"
          href={`/creator/orders/${application.orderId}`}
        >
          Open the offer
        </Link>
      )}
      {error !== null && (
        <p className="text-danger mt-2 text-sm" role="alert">
          {error}
        </p>
      )}
      {application.status === "applied" && (
        <Button
          className="mt-3 w-full sm:w-auto"
          disabled={pending}
          onClick={onWithdraw}
          type="button"
          variant="secondary"
        >
          {pending ? "Withdrawing…" : "Withdraw"}
        </Button>
      )}
    </li>
  );
}

function MyApplications() {
  const applications = useQuery(api.applications.listMine);

  if (applications === undefined) {
    return <p className="text-ink-soft mt-4 text-sm">Loading applications…</p>;
  }

  if (applications === null || applications.length === 0) {
    return (
      <p className="bg-paper text-ink-soft mt-4 rounded-2xl p-4 text-sm">
        No applications yet
      </p>
    );
  }

  return (
    <ul className="mt-3 grid items-start gap-3.5 lg:grid-cols-2">
      {applications.map((application) => (
        <ApplicationRow application={application} key={application._id} />
      ))}
    </ul>
  );
}

export default function CreatorCampaignsPage() {
  const router = useRouter();
  const user = useQuery(api.users.me);
  const isCreator = user?.role === "creator";

  useEffect(() => {
    if (user !== undefined && !isCreator) {
      router.replace("/dashboard");
    }
  }, [user, isCreator, router]);

  return (
    <DashboardShell role="creator">
      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
        Campaigns
      </h1>
      <p className="text-ink-soft mt-2">
        Apply to open campaigns. The brand picks who to hire.
      </p>
      {isCreator ? (
        <>
          <section aria-labelledby="open-campaigns" className="mt-7">
            <h2 className="text-xl font-bold" id="open-campaigns">
              Open campaigns
            </h2>
            <OpenCampaigns />
          </section>
          <section aria-labelledby="my-applications" className="mt-10">
            <h2 className="text-xl font-bold" id="my-applications">
              Your applications
            </h2>
            <MyApplications />
          </section>
        </>
      ) : (
        <p className="text-ink-soft mt-6 text-sm">Loading…</p>
      )}
    </DashboardShell>
  );
}
