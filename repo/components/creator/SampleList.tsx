"use client";

import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";

import { SampleUploader } from "@/components/creator/SampleUploader";
import { StatusChip } from "@/components/ui/StatusChip";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import { MAX_SAMPLES_PER_CREATOR } from "@/convex/lib/config";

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
    <li className="border-line bg-card rounded-(--radius-card) border p-3">
      {/* Keyed by status, so the player reloads once the upload is ready. */}
      <SignedVideo key={sample.status} sampleId={sample._id} />
      <div className="text-ink-soft mt-3 flex items-center justify-between gap-2 text-sm">
        <span>
          {new Date(sample.createdAt).toLocaleDateString("en-GB")} ·{" "}
          {Math.round(sample.durationSeconds)} s
        </span>
        {sample.status === "pending" && (
          <StatusChip tone="progress">Processing</StatusChip>
        )}
      </div>
      <div className="mt-2">
        <ReviewBadge status={sample.reviewStatus} />
      </div>
      {confirming ? (
        <div className="mt-3">
          <p className="text-sm font-semibold">Are you sure?</p>
          <div className="mt-2 flex gap-2">
            <button
              className="bg-danger min-h-11 flex-1 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-50"
              disabled={deleting}
              onClick={handleDelete}
              type="button"
            >
              {deleting ? "Deleting…" : "Yes, delete"}
            </button>
            <button
              className="border-line min-h-11 flex-1 rounded-full border px-4 text-sm font-semibold disabled:opacity-50"
              disabled={deleting}
              onClick={() => setConfirming(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          className="border-line text-danger mt-3 min-h-11 w-full rounded-full border px-4 text-sm font-semibold"
          onClick={() => setConfirming(true)}
          type="button"
        >
          Delete
        </button>
      )}
      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}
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
    <div className="mt-6 space-y-6">
      <div className="text-ink-soft space-y-1 text-sm">
        <p>
          {samples.length} of {MAX_SAMPLES_PER_CREATOR} samples
        </p>
        <p>Only approved samples are shown to brands.</p>
      </div>
      <SampleUploader atLimit={samples.length >= MAX_SAMPLES_PER_CREATOR} />
      {samples.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No samples yet.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {samples.map((sample) => (
            <SampleCard key={sample._id} sample={sample} />
          ))}
        </ul>
      )}
    </div>
  );
}
