"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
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

type Campaign = NonNullable<
  FunctionReturnType<typeof api.applications.listOpen>
>["campaigns"][number];
type Application = NonNullable<
  FunctionReturnType<typeof api.applications.listMine>
>[number];

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const PAY_MODEL_LABELS: Record<Campaign["defaultPayModel"], string> = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
};

const PLATFORM_LABELS: Record<Campaign["platforms"][number], string> = {
  instagram: "Instagram",
  facebook: "Facebook",
};

const APPLICATION_STATUS: Record<
  Application["status"],
  { label: string; tone: "progress" | "done" | "stopped" | "neutral" }
> = {
  applied: { label: "Applied", tone: "progress" },
  accepted: { label: "Accepted", tone: "done" },
  rejected: { label: "Not selected", tone: "stopped" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

function errorText(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return (
    /Uncaught Error: (.*?)(?:\n|$)/.exec(message)?.[1] ??
    "Something went wrong. Please try again."
  );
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
      setError(errorText(caught));
      setPending(false);
    }
  }

  return (
    <form className="border-line mt-3 space-y-3 border-t pt-3" onSubmit={onSubmit}>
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
                {dateFormat.format(sample.createdAt)})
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

function CampaignCard({ campaign }: { campaign: Campaign }) {
  const [open, setOpen] = useState(false);
  const full = campaign.placesLeft === 0;

  return (
    <li className="border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]">
      <h3 className="text-lg font-semibold">{campaign.title}</h3>
      <p className="text-ink-soft text-sm">
        {campaign.product}
        {campaign.category !== null && ` · ${campaign.category}`}
      </p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">Platforms</dt>
        <dd>{campaign.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}</dd>
        <dt className="text-ink-soft">Pay</dt>
        <dd>
          {PAY_MODEL_LABELS[campaign.defaultPayModel]}, {campaign.payDays} days
        </dd>
        <dt className="text-ink-soft">Earn up to</dt>
        <dd>
          <Money amount={campaign.maxEarning} />
        </dd>
        <dt className="text-ink-soft">Places left</dt>
        <dd>{campaign.placesLeft}</dd>
        <dt className="text-ink-soft">Apply by</dt>
        <dd>{dateFormat.format(campaign.applyBy)}</dd>
      </dl>
      {campaign.applied ? (
        <p className="mt-3">
          <StatusChip tone="progress">Applied</StatusChip>
        </p>
      ) : open ? (
        <ApplyForm campaignId={campaign._id} onDone={() => setOpen(false)} />
      ) : (
        <Button
          className="mt-3 w-full"
          disabled={full}
          onClick={() => setOpen(true)}
          type="button"
        >
          {full ? "No places left" : "Apply"}
        </Button>
      )}
    </li>
  );
}

function OpenCampaigns() {
  const [page, setPage] = useState(0);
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
      <ul className="mt-4 grid items-start gap-4 sm:grid-cols-2">
        {result.campaigns.map((campaign) => (
          <CampaignCard campaign={campaign} key={campaign._id} />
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
  const status = APPLICATION_STATUS[application.status];

  async function onWithdraw() {
    setPending(true);
    setError(null);
    try {
      await withdraw({ applicationId: application._id });
    } catch (caught) {
      setError(errorText(caught));
    }
    setPending(false);
  }

  return (
    <li className="border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{application.title}</h3>
        <StatusChip tone={status.tone}>{status.label}</StatusChip>
      </div>
      <p className="text-ink-soft mt-1 text-xs">
        Applied {dateFormat.format(application.createdAt)}
      </p>
      <p className="text-ink-soft mt-2 text-sm whitespace-pre-line">
        {application.pitch}
      </p>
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
    <ul className="mt-4 grid items-start gap-4 sm:grid-cols-2">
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
      <h1 className="text-2xl font-semibold">Campaigns</h1>
      {isCreator ? (
        <>
          <section aria-labelledby="open-campaigns" className="mt-6">
            <h2 className="text-lg font-semibold" id="open-campaigns">
              Open campaigns
            </h2>
            <OpenCampaigns />
          </section>
          <section aria-labelledby="my-applications" className="mt-10">
            <h2 className="text-lg font-semibold" id="my-applications">
              My applications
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
