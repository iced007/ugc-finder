"use client";

import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useState } from "react";

import { SampleUploader } from "@/components/creator/SampleUploader";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import { MAX_SAMPLES_PER_CREATOR } from "@/convex/lib/config";

type Sample = NonNullable<
  FunctionReturnType<typeof api.samples.listMine>
>[number];

const REVIEW_BADGES = {
  pending: {
    label: "Waiting for review",
    className: "bg-pending-soft text-pending",
  },
  approved: { label: "Approved", className: "bg-success-soft text-ink" },
  declined: { label: "Declined", className: "bg-danger-soft text-danger" },
} as const;

export function ReviewBadge({ status }: { status: Sample["reviewStatus"] }) {
  const { label, className } = REVIEW_BADGES[status];

  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${className}`}
    >
      {label}
    </span>
  );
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
    <li className="rounded-2xl border border-line bg-paper p-3">
      {/* Keyed by status, so the player reloads once the upload is ready. */}
      <SignedVideo key={sample.status} sampleId={sample._id} />
      <div className="mt-3 flex items-center justify-between gap-2 text-sm text-ink-soft">
        <span>
          {new Date(sample.createdAt).toLocaleDateString("en-GB")} ·{" "}
          {Math.round(sample.durationSeconds)} s
        </span>
        {sample.status === "pending" && (
          <span className="rounded-full bg-pending-soft px-3 py-1 text-xs font-semibold text-pending">
            Processing
          </span>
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
              className="min-h-11 flex-1 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-50"
              disabled={deleting}
              onClick={handleDelete}
              type="button"
            >
              {deleting ? "Deleting…" : "Yes, delete"}
            </button>
            <button
              className="min-h-11 flex-1 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-50"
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
          className="mt-3 min-h-11 w-full rounded-full border border-line px-4 text-sm font-semibold text-danger"
          onClick={() => setConfirming(true)}
          type="button"
        >
          Delete
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </li>
  );
}

export function SampleList() {
  const samples = useQuery(api.samples.listMine);

  if (samples === undefined) {
    return <p className="mt-6 text-sm text-ink-soft">Loading samples…</p>;
  }

  if (samples === null) {
    return (
      <p className="mt-6 text-sm text-ink-soft">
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
      <div className="space-y-1 text-sm text-ink-soft">
        <p>
          {samples.length} of {MAX_SAMPLES_PER_CREATOR} samples
        </p>
        <p>Only approved samples are shown to brands.</p>
      </div>
      <SampleUploader atLimit={samples.length >= MAX_SAMPLES_PER_CREATOR} />
      {samples.length === 0 ? (
        <p className="rounded-2xl bg-paper p-4 text-sm text-ink-soft">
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
