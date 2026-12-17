"use client";

import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";

import { SampleUploader } from "@/components/creator/SampleUploader";
import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import { MAX_SAMPLES_PER_CREATOR } from "@/convex/lib/config";
import { formatDate } from "@/lib/formatDate";

type Sample = NonNullable<
  FunctionReturnType<typeof api.samples.listMine>
>[number];

const REVIEW_BADGES = {
  pending: { label: "Waiting for review", tone: "neutral" },
  approved: { label: "Approved", tone: "done" },
  declined: { label: "Declined", tone: "stopped" },
} as const;

export function ReviewBadge({ status }: { status: Sample["reviewStatus"] }) {
  const { label, tone } = REVIEW_BADGES[status];

  return <StatusChip tone={tone}>{label}</StatusChip>;
}

function SampleCard({ sample }: { sample: Sample }) {
  const deleteSample = useAction(api.sampleActions.deleteSample);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setError(null);
    setDeleting(true);

    try {
      await deleteSample({ sampleId: sample._id });
    } catch (error) {
      console.error(error);
      setError(
        error instanceof ConvexError
          ? String(error.data)
          : "We could not delete this sample. Please try again.",
      );
      setDeleting(false);
    }
  }

  return (
    <li className="border-line bg-card flex min-w-0 flex-col rounded-(--radius-card) border p-3">
      {sample.status === "pending" ? (
        <p className="bg-canvas text-ink-soft flex aspect-[9/16] items-center justify-center rounded-(--radius-control) p-3 text-center text-sm font-semibold">
          Uploading… keep this page open
        </p>
      ) : (
        <SignedVideo sampleId={sample._id} />
      )}
      {sample.title !== null && (
        <h2 className="mt-3 text-[15px] font-semibold [overflow-wrap:anywhere]">
          {sample.title}
        </h2>
      )}
      <p
        className={`text-ink-soft text-sm ${sample.title === null ? "mt-3" : "mt-0.5"}`}
      >
        {formatDate(sample.createdAt)} · {Math.round(sample.durationSeconds)} s
      </p>
      {sample.status !== "pending" && (
        <div className="mt-2">
          {/* The creator's words; admins keep ReviewBadge's. */}
          {sample.reviewStatus === "pending" ? (
            <StatusChip tone="attention">In review</StatusChip>
          ) : (
            <ReviewBadge status={sample.reviewStatus} />
          )}
        </div>
      )}
      <div className="mt-auto pt-3">
        {confirming ? (
          <>
            <p className="text-sm font-semibold">Are you sure?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                className="flex-1"
                disabled={deleting}
                onClick={handleDelete}
                variant="danger"
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </Button>
              <Button
                className="flex-1"
                disabled={deleting}
                onClick={() => setConfirming(false)}
                variant="secondary"
              >
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <Button
            className="w-full"
            onClick={() => setConfirming(true)}
            variant="ghost"
          >
            Delete
          </Button>
        )}
        {error && (
          <p role="alert" className="text-danger mt-2 text-sm">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

export function SampleList() {
  const samples = useQuery(api.samples.listMine);

  if (samples === undefined) {
    return <p className="text-ink-soft mt-6 text-sm">Loading samples…</p>;
  }

  if (samples === null) {
    return (
      <p className="text-ink-soft mt-6 text-sm">
        Please{" "}
        <Link
          className="inline-flex min-h-11 items-center font-semibold underline"
          href="/signin"
        >
          sign in
        </Link>{" "}
        as a creator to manage samples.
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-6">
      <p className="text-ink-soft">
        {samples.length} of {MAX_SAMPLES_PER_CREATOR} samples. Brands only see
        the ones we approve.
      </p>
      <SampleUploader atLimit={samples.length >= MAX_SAMPLES_PER_CREATOR} />
      {samples.length === 0 ? (
        <p className="border-line bg-card text-ink-soft rounded-(--radius-card) border p-8 text-center text-sm">
          No samples yet.
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
          {samples.map((sample) => (
            <SampleCard key={sample._id} sample={sample} />
          ))}
        </ul>
      )}
    </div>
  );
}
