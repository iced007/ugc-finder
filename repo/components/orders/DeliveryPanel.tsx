"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  ORDER_TEXT_MAX_CHARS,
  SAMPLE_CONTENT_TYPES,
} from "@/convex/lib/config";

const MAX_MEGABYTES = DELIVERY_MAX_BYTES / (1024 * 1024);
const METADATA_TIMEOUT_MS = 15_000;
const UNREADABLE =
  "We could not read this video. Try saving it as an MP4 and choose it again.";

const noteSchema = z
  .string()
  .trim()
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

// Bangladesh-first: the viewer's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const reasonSchema = z
  .string()
  .trim()
  .min(1, "Write the reason for the dispute.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The reason must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

const cardClass = "rounded-2xl border border-line bg-paper p-5 sm:p-8";
const primaryButton =
  "bg-ink text-canvas min-h-11 w-full rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto";
const secondaryButton =
  "border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto";
const textareaClass =
  "border-line bg-canvas text-ink mt-2 block w-full rounded-xl border p-3 text-base disabled:opacity-50 sm:text-sm";

/** An error whose message is safe to show as it is. */
class UploadError extends Error {}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const timeout = window.setTimeout(() => finish(NaN), METADATA_TIMEOUT_MS);

    function finish(duration: number) {
      window.clearTimeout(timeout);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      URL.revokeObjectURL(url);

      if (Number.isFinite(duration) && duration > 0) resolve(duration);
      else reject(new UploadError(UNREADABLE));
    }

    video.preload = "metadata";
    video.onloadedmetadata = () => finish(video.duration);
    video.onerror = () => finish(NaN);
    video.src = url;
  });
}

// XMLHttpRequest, because fetch cannot report upload progress.
function putFile(
  uploadUrl: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = () =>
      reject(
        new UploadError(
          "The upload failed. Check your connection and send it again.",
        ),
      );

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      // 412: the file is already there, so let confirmUpload check it.
      const uploaded =
        (request.status >= 200 && request.status < 300) ||
        request.status === 412;
      if (uploaded) resolve();
      else fail();
    };
    request.onerror = fail;
    request.onabort = fail;
    request.open("PUT", uploadUrl);
    request.setRequestHeader("Content-Type", file.type);
    // Signed into the URL, which therefore cannot overwrite an existing file.
    request.setRequestHeader("If-None-Match", "*");
    request.send(file);
  });
}

function messageFor(error: unknown): string {
  if (error instanceof ConvexError) return String(error.data);
  if (error instanceof UploadError) return error.message;
  return "Something went wrong. Please try again.";
}

function UploadForm({
  orderId,
  sendLabel,
}: {
  orderId: Id<"orders">;
  sendLabel: string;
}) {
  const createUploadUrl = useAction(api.deliveryActions.createUploadUrl);
  const confirmUpload = useAction(api.deliveryActions.confirmUpload);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  // Null until the file itself starts uploading.
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    if (!(SAMPLE_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      throw new UploadError("Choose an MP4 or MOV video.");
    }
    if (file.size === 0) {
      throw new UploadError("This file is empty. Choose another video.");
    }
    if (file.size > DELIVERY_MAX_BYTES) {
      throw new UploadError(
        `The video must be ${MAX_MEGABYTES} MB or smaller. Compress it and try again.`,
      );
    }
    const notes = noteSchema.safeParse(note);
    if (!notes.success) {
      throw new UploadError(notes.error.issues[0].message);
    }

    const durationSeconds = await readDuration(file);
    if (durationSeconds > DELIVERY_MAX_SECONDS) {
      throw new UploadError(
        `The video must be ${DELIVERY_MAX_SECONDS} seconds or shorter. Trim it and try again.`,
      );
    }

    const { deliveryId, uploadUrl } = await createUploadUrl({
      orderId,
      contentType: file.type,
      sizeBytes: file.size,
      durationSeconds,
      notes: notes.data,
    });
    await putFile(uploadUrl, file, setPercent);
    await confirmUpload({ deliveryId });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (file === null) return;

    setError(null);
    setSending(true);

    try {
      await upload(file);
    } catch (error) {
      console.error(error);
      setError(messageFor(error));
    } finally {
      setSending(false);
      setPercent(null);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <label className="block">
        <span className="text-ink text-sm font-semibold">Video</span>
        <span className="text-ink-soft mt-1 block text-sm leading-6">
          MP4 or MOV, up to {DELIVERY_MAX_SECONDS} seconds and {MAX_MEGABYTES}{" "}
          MB.
        </span>
        <input
          accept={SAMPLE_CONTENT_TYPES.join(",")}
          className="file:bg-ink file:text-canvas mt-3 block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:px-4 file:text-sm file:font-semibold disabled:opacity-50"
          disabled={sending}
          onChange={(event) => {
            setFile(event.currentTarget.files?.[0] ?? null);
            setError(null);
          }}
          type="file"
        />
      </label>
      <div>
        <label className="block">
          <span className="text-ink text-sm font-semibold">
            Note (optional)
          </span>
          <textarea
            className={textareaClass}
            disabled={sending}
            maxLength={ORDER_TEXT_MAX_CHARS}
            onChange={(event) => setNote(event.currentTarget.value)}
            rows={3}
            value={note}
          />
        </label>
        <p className="text-ink-soft mt-1 text-right text-sm">
          {note.length}/{ORDER_TEXT_MAX_CHARS}
        </p>
      </div>
      {percent !== null && (
        <div>
          <progress
            aria-label="Upload progress"
            className="accent-accent h-2 w-full"
            max={100}
            value={percent}
          />
          <p className="text-ink-soft mt-1 text-sm">
            {percent < 100
              ? `Uploading… ${percent}%. Keep this page open.`
              : "Checking the upload…"}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
      <button
        className={primaryButton}
        disabled={file === null || sending}
        type="submit"
      >
        {sending ? "Sending…" : sendLabel}
      </button>
    </form>
  );
}

type Version = NonNullable<
  FunctionReturnType<typeof api.deliveries.listForOrder>
>["versions"][number];

function VersionItem({ item, isNewest }: { item: Version; isNewest: boolean }) {
  // Older videos load on request, so a slow phone loads one at a time.
  const [watching, setWatching] = useState(isNewest);

  return (
    <li className="space-y-2">
      <p className="whitespace-pre-line">
        {[
          `Version ${item.version}`,
          dateFormat.format(item.createdAt),
          item.notes,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {watching ? (
        <div className="mx-auto w-full max-w-xs">
          <SignedVideo deliveryId={item._id} />
        </div>
      ) : (
        <button
          className={secondaryButton}
          onClick={() => setWatching(true)}
          type="button"
        >
          Watch
        </button>
      )}
    </li>
  );
}

/** The brand's decision on a submitted draft, each step confirmed inline. */
function ReviewActions({ orderId }: { orderId: Id<"orders"> }) {
  const approve = useMutation(api.deliveries.approve);
  const openDispute = useMutation(api.deliveries.openDispute);
  const [step, setStep] = useState<
    "choose" | "approve" | "reason" | "confirmDispute"
  >("choose");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function show(next: typeof step) {
    setError(null);
    setStep(next);
  }

  function checkReason() {
    const result = reasonSchema.safeParse(reason);
    if (result.success) show("confirmDispute");
    else setError(result.error.issues[0].message);
  }

  async function send(request: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await request();
    } catch (error) {
      console.error(error);
      setError(messageFor(error));
    } finally {
      setBusy(false);
    }
  }

  function confirmRow(question: string, label: string, onYes: () => void) {
    return (
      <div className="space-y-2">
        <p className="text-ink text-sm">{question}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            className={primaryButton}
            disabled={busy}
            onClick={onYes}
            type="button"
          >
            {busy ? "Sending…" : label}
          </button>
          <button
            className={secondaryButton}
            disabled={busy}
            onClick={() => show(step === "approve" ? "choose" : "reason")}
            type="button"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-line space-y-3 border-t pt-4">
      {step === "choose" && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            className={primaryButton}
            onClick={() => show("approve")}
            type="button"
          >
            Approve draft
          </button>
          <button
            className={secondaryButton}
            onClick={() => show("reason")}
            type="button"
          >
            Open a dispute
          </button>
        </div>
      )}
      {step === "approve" &&
        confirmRow(
          "The creator will post it next. This can't be undone.",
          "Yes, approve",
          () => send(() => approve({ orderId })),
        )}
      {step === "reason" && (
        <div className="space-y-2">
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Reason for the dispute
            </span>
            <textarea
              className={textareaClass}
              maxLength={ORDER_TEXT_MAX_CHARS}
              onChange={(event) => setReason(event.currentTarget.value)}
              rows={3}
              value={reason}
            />
          </label>
          <p className="text-ink-soft text-right text-sm">
            {reason.length}/{ORDER_TEXT_MAX_CHARS}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              className={primaryButton}
              onClick={checkReason}
              type="button"
            >
              Continue
            </button>
            <button
              className={secondaryButton}
              onClick={() => show("choose")}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {step === "confirmDispute" &&
        confirmRow(
          "Open this dispute? An admin will review it. This can't be undone.",
          "Yes, open dispute",
          () => send(() => openDispute({ orderId, reason })),
        )}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The order's video on both order pages: the creator's uploader, every sent
 * version, where the review stands and the brand's decision.
 */
export function DeliveryPanel({
  orderId,
  status,
  orderType,
  viewer,
}: {
  orderId: Id<"orders">;
  status: Doc<"orders">["status"];
  orderType: Doc<"orders">["orderType"];
  viewer: "brand" | "creator";
}) {
  const deliveries = useQuery(api.deliveries.listForOrder, { orderId });
  const versions = deliveries?.versions ?? [];
  const dispute = useQuery(
    api.deliveries.disputeForOrder,
    status === "disputed" ? { orderId } : "skip",
  );
  const isCreator = viewer === "creator";
  const canUpload = isCreator && status === "in_progress";

  // Only an order in progress has something to show before the first version.
  if (versions.length === 0 && status !== "in_progress") {
    return null;
  }

  let message: string | null = null;
  if (status === "disputed" && dispute) {
    // The reason may end with its own full stop.
    const reason = dispute.reason.replace(/\.+$/, "");
    message = `Dispute open: ${reason}. An admin will review it.`;
  } else if (status === "draft_submitted" && isCreator) {
    message = "Waiting for the brand's review";
  } else if (status === "draft_approved") {
    message = "Draft approved";
  } else if (status === "in_progress" && !isCreator) {
    message = "No draft yet";
  } else if (status === "delivered" && !isCreator) {
    message = "Approving this video comes in a later update.";
  }

  return (
    <section className={`${cardClass} space-y-4`}>
      {canUpload && (
        <UploadForm
          orderId={orderId}
          sendLabel={
            orderType === "deliver_to_brand" ? "Send video" : "Send draft"
          }
        />
      )}
      {message && (
        <p className="text-ink text-sm font-semibold [overflow-wrap:anywhere]">
          {message}
        </p>
      )}
      {versions.length > 0 && (
        <ul className="text-ink space-y-4 text-sm [overflow-wrap:anywhere]">
          {versions.map((item, index) => (
            <VersionItem isNewest={index === 0} item={item} key={item._id} />
          ))}
        </ul>
      )}
      {!isCreator && status === "draft_submitted" && (
        <ReviewActions orderId={orderId} />
      )}
    </section>
  );
}
