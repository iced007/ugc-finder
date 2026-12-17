"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ReviewBadge } from "@/components/creator/SampleList";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClass } from "@/components/ui/Button";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { DIRECTORY_PAGE_SIZE } from "@/convex/lib/config";

type Creator = NonNullable<
  FunctionReturnType<typeof api.admin.listCreators>
>[number];

const TABS = [
  { id: "waiting", label: "Waiting" },
  { id: "approved", label: "Approved" },
  { id: "samples", label: "New samples" },
] as const;

export type ReviewTab = (typeof TABS)[number]["id"];

type Decision = "approved" | "declined";

function ReviewButtons({
  sampleId,
  decisions,
}: {
  sampleId: Id<"sampleVideos">;
  decisions: Decision[];
}) {
  const setSampleReview = useMutation(api.admin.setSampleReview);
  const [saving, setSaving] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleClick(decision: Decision) {
    setError(null);
    setSaving(decision);

    try {
      await setSampleReview({ sampleId, decision });
    } catch (error) {
      console.error(error);
      setError(
        error instanceof ConvexError
          ? String(error.data)
          : "We could not review this sample. Please try again.",
      );
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        {decisions.map((decision) => (
          <button
            key={decision}
            className={
              decision === "approved"
                ? buttonClass({ className: "flex-1" })
                : buttonClass({
                    variant: "secondary",
                    className: "!text-danger flex-1",
                  })
            }
            disabled={saving !== null}
            onClick={() => handleClick(decision)}
            type="button"
          >
            {decision === "approved"
              ? saving === decision
                ? "Approving…"
                : "Approve"
              : saving === decision
                ? "Declining…"
                : "Decline"}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

function SignInPrompt() {
  return (
    <p className="text-ink-soft mt-4 text-sm">
      Please{" "}
      <Link
        className="inline-flex min-h-11 items-center font-semibold underline"
        href="/signin"
      >
        sign in
      </Link>{" "}
      as an admin to review creators.
    </p>
  );
}

/**
 * Signed photo URLs by profile ID, fetched in groups of DIRECTORY_PAGE_SIZE.
 * Empty until they load, so initials show first.
 */
function usePhotoUrls(profileIds: string[]) {
  const getUrls = useAction(api.creatorPhoto.getUrls);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = profileIds.join(",");

  useEffect(() => {
    if (key === "") return;
    let live = true;
    const ids = key.split(",");
    const groups: string[][] = [];
    for (let i = 0; i < ids.length; i += DIRECTORY_PAGE_SIZE) {
      groups.push(ids.slice(i, i + DIRECTORY_PAGE_SIZE));
    }
    Promise.all(groups.map((group) => getUrls({ profileIds: group })))
      .then((results) => {
        if (!live) return;
        setUrls(
          Object.fromEntries(
            results.flat().map(({ profileId, url }) => [profileId, url]),
          ),
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [getUrls, key]);

  return urls;
}

function CreatorCard({
  creator,
  approved,
  photoUrl,
}: {
  creator: Creator;
  approved: boolean;
  photoUrl?: string;
}) {
  const setCreatorApproval = useMutation(api.admin.setCreatorApproval);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setSaving(true);

    try {
      // On success the card leaves this tab, so `saving` stays true.
      await setCreatorApproval({ profileId: creator._id, approved: !approved });
    } catch (error) {
      console.error(error);
      setError(
        error instanceof ConvexError
          ? String(error.data)
          : "We could not update this creator. Please try again.",
      );
      setSaving(false);
    }
  }

  return (
    <li className="border-line bg-card rounded-(--radius-card) border p-4">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={creator.displayName} url={photoUrl} />
        <h2 className="min-w-0 text-lg font-semibold break-words">
          {creator.displayName}
        </h2>
      </div>
      <p className="text-ink-soft mt-1 text-sm">
        {creator.categories.join(", ")} · ৳
        {creator.pricePerVideo.toLocaleString("en-US")} per video
      </p>
      <p className="mt-2 text-sm break-words whitespace-pre-line">
        {creator.bio}
      </p>

      {creator.socialAccounts.length === 0 ? (
        <p className="text-ink-soft mt-3 text-sm">No social accounts.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {creator.socialAccounts.map((account, index) => (
            <li key={index}>
              <a
                className="border-line inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold capitalize"
                href={account.pageUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                {account.platform} ↗
              </a>
            </li>
          ))}
        </ul>
      )}

      {creator.samples.length === 0 ? (
        <p className="text-ink-soft mt-3 text-sm">
          {creator.hasUnfinished ? "Upload not finished" : "No samples yet."}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {creator.samples.map((sample) => (
            <li key={sample._id}>
              <SignedVideo sampleId={sample._id} />
              {approved && (
                <div className="mt-2">
                  <ReviewBadge status={sample.reviewStatus} />
                  <ReviewButtons
                    decisions={(["approved", "declined"] as const).filter(
                      (decision) => decision !== sample.reviewStatus,
                    )}
                    sampleId={sample._id}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {!approved && creator.samples.length > 0 && (
        <p className="text-ink-soft mt-3 text-sm">
          Approving this creator also approves these samples
        </p>
      )}

      <button
        className={
          approved
            ? buttonClass({
                variant: "secondary",
                className: "!text-danger mt-4 w-full sm:w-auto",
              })
            : buttonClass({ className: "mt-4 w-full sm:w-auto" })
        }
        disabled={saving}
        onClick={handleClick}
        type="button"
      >
        {approved
          ? saving
            ? "Unapproving…"
            : "Unapprove"
          : saving
            ? "Approving…"
            : "Approve"}
      </button>
      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}
    </li>
  );
}

function Creators({ approved }: { approved: boolean }) {
  const creators = useQuery(api.admin.listCreators, { approved });
  // Admins get every creator's photo, approved or not.
  const photos = usePhotoUrls(creators?.map((creator) => creator._id) ?? []);

  if (creators === undefined) {
    return <p className="text-ink-soft mt-4 text-sm">Loading creators…</p>;
  }

  if (creators === null) {
    return <SignInPrompt />;
  }

  if (creators.length === 0) {
    return (
      <p className="bg-card text-ink-soft mt-4 rounded-(--radius-card) p-4 text-sm">
        {approved ? "No approved creators yet." : "No creators are waiting."}
      </p>
    );
  }

  return (
    <ul className="mt-4 space-y-4">
      {creators.map((creator) => (
        <CreatorCard
          key={creator._id}
          approved={approved}
          creator={creator}
          photoUrl={photos[creator._id]}
        />
      ))}
    </ul>
  );
}

function NewSamples() {
  const samples = useQuery(api.admin.listSamplesForReview);

  if (samples === undefined) {
    return <p className="text-ink-soft mt-4 text-sm">Loading samples…</p>;
  }

  if (samples === null) {
    return <SignInPrompt />;
  }

  if (samples.length === 0) {
    return (
      <p className="bg-card text-ink-soft mt-4 rounded-(--radius-card) p-4 text-sm">
        No samples waiting for review
      </p>
    );
  }

  return (
    <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {samples.map((sample) => (
        <li
          key={sample._id}
          className="border-line bg-card min-w-0 rounded-(--radius-card) border p-3"
        >
          <SignedVideo sampleId={sample._id} />
          <Link
            className="mt-1 flex min-h-11 items-center font-semibold break-all underline"
            href={`/creators/${sample.profileId}`}
          >
            {sample.displayName}
          </Link>
          <ReviewButtons
            decisions={["approved", "declined"]}
            sampleId={sample._id}
          />
        </li>
      ))}
    </ul>
  );
}

export function CreatorReviewList({
  activeTab,
  onTabChange,
}: {
  activeTab: ReviewTab;
  onTabChange: (tab: ReviewTab) => void;
}) {
  return (
    <section>
      <div className="border-line bg-card flex gap-1 rounded-(--radius-control) border p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            aria-pressed={activeTab === tab.id}
            className={`min-h-11 flex-1 rounded-(--radius-control) px-3 text-sm font-semibold sm:flex-none sm:px-6 ${
              activeTab === tab.id
                ? "bg-primary-soft text-primary"
                : "text-ink-soft hover:text-ink"
            }`}
            onClick={() => onTabChange(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {activeTab === "samples" ? (
        <NewSamples />
      ) : (
        // Keyed so that cards do not carry state from one tab to the other.
        <Creators key={activeTab} approved={activeTab === "approved"} />
      )}
    </section>
  );
}
