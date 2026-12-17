"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { LoadingState } from "@/components/ui/States";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  AUTO_APPROVE_DAYS,
  AUTO_APPROVE_REMINDER_DAYS,
  DELIVERY_MAX_BYTES,
  DELIVERY_MAX_SECONDS,
  ORDER_TEXT_MAX_CHARS,
  PREVIEW_MAX_BYTES,
  SAMPLE_CONTENT_TYPES,
} from "@/convex/lib/config";
import { APP_NAME } from "@/lib/config";
import { makePreview, PreviewError } from "@/lib/video/makePreview";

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

const feedbackSchema = z
  .string()
  .trim()
  .min(1, "Write what should change.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The feedback must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const primaryButton = buttonClass({ className: "w-full sm:w-auto" });
const secondaryButton = buttonClass({
  variant: "secondary",
  className: "w-full sm:w-auto",
});
const textareaClass =
  "border-line bg-card text-ink mt-2 block w-full rounded-(--radius-control) border p-3 text-base disabled:opacity-50 sm:text-sm";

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
  file: Blob,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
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
    signal.addEventListener("abort", () => request.abort(), { once: true });
    if (signal.aborted) {
      fail();
      return;
    }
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
  if (error instanceof PreviewError) return error.message;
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
  const createPreviewUploadUrl = useAction(
    api.deliveryActions.createPreviewUploadUrl,
  );
  const confirmUpload = useAction(api.deliveryActions.confirmUpload);
  const cancelUpload = useAction(api.deliveryActions.cancelUpload);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  // Null until sending starts. The original uploads while the preview is made.
  const [progress, setProgress] = useState<{
    preview: number;
    upload: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Read when the file is chosen, so sending can start the preview at once,
  // while the browser still counts the tap.
  const durationRef = useRef<{
    file: File;
    promise: Promise<number>;
    seconds?: number;
  } | null>(null);

  function chooseFile(next: File | null) {
    setFile(next);
    setError(null);
    if (next === null) {
      durationRef.current = null;
      return;
    }
    const entry: NonNullable<typeof durationRef.current> = {
      file: next,
      promise: readDuration(next),
    };
    entry.promise.then(
      (seconds) => {
        entry.seconds = seconds;
      },
      () => {},
    );
    durationRef.current = entry;
  }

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

    const known = durationRef.current;
    const durationSeconds =
      known?.file === file
        ? (known.seconds ?? (await known.promise))
        : await readDuration(file);
    if (durationSeconds > DELIVERY_MAX_SECONDS) {
      throw new UploadError(
        `The video must be ${DELIVERY_MAX_SECONDS} seconds or shorter. Trim it and try again.`,
      );
    }

    setProgress({ preview: 0, upload: 0 });
    // Only the original is signed now, so it can upload during the preview.
    const { deliveryId, uploadUrl } = await createUploadUrl({
      orderId,
      contentType: file.type,
      sizeBytes: file.size,
      durationSeconds,
      notes: notes.data,
    });

    const controller = new AbortController();
    // Weighted by size; the preview's size is known only once it is made.
    const sent = { original: 0, preview: 0, previewSize: 0 };
    const report = () => {
      const total = file.size + sent.previewSize;
      setProgress((current) => ({
        preview: current?.preview ?? 0,
        upload: Math.round(
          (sent.original * file.size + sent.preview * sent.previewSize) / total,
        ),
      }));
    };

    try {
      const original = putFile(
        uploadUrl,
        file,
        (percent) => {
          sent.original = percent;
          report();
        },
        controller.signal,
      );
      const previewed = (async () => {
        const preview = await makePreview(
          file,
          `${APP_NAME} preview`,
          (percent) =>
            setProgress((current) => ({
              preview: percent,
              upload: current?.upload ?? 0,
            })),
        );
        // The preview cannot be stopped, so it is dropped here if sending
        // has already failed.
        if (controller.signal.aborted) throw new UploadError("Cancelled.");
        if (preview.size > PREVIEW_MAX_BYTES) {
          throw new UploadError(
            "The preview came out too large. Trim the video and try again.",
          );
        }
        const { previewUploadUrl } = await createPreviewUploadUrl({
          deliveryId,
          previewContentType: preview.type,
          previewSizeBytes: preview.size,
        });
        sent.previewSize = preview.size;
        await putFile(
          previewUploadUrl,
          preview,
          (percent) => {
            sent.preview = percent;
            report();
          },
          controller.signal,
        );
      })();
      // Failures show where both are awaited below.
      original.catch(() => {});
      previewed.catch(() => {});
      await Promise.all([original, previewed]);

      setProgress({ preview: 100, upload: 100 });
      await confirmUpload({ deliveryId });
    } catch (error) {
      controller.abort();
      // Not awaited: offline, the call would wait and hold back the error.
      cancelUpload({ deliveryId }).catch(console.error);
      throw error;
    }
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
      setProgress(null);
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
          className="file:bg-primary mt-3 block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:px-4 file:text-sm file:font-semibold file:text-white disabled:opacity-50"
          disabled={sending}
          onChange={(event) =>
            chooseFile(event.currentTarget.files?.[0] ?? null)
          }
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
      {progress !== null && (
        <div>
          <progress
            aria-label="Upload progress"
            className="accent-primary h-2 w-full"
            max={100}
            value={progress.upload}
          />
          <p className="text-ink-soft mt-1 text-sm">
            {progress.preview < 100
              ? `Preparing preview ${progress.preview}% · Uploading ${progress.upload}%. Keep this page open.`
              : progress.upload < 100
                ? `Uploading… ${progress.upload}%. Keep this page open.`
                : "Checking the upload…"}
          </p>
          {progress.preview < 100 && (
            <p className="text-ink-soft mt-1 text-sm leading-6">
              We are adding a watermark so the brand can review your video
              without getting a clean copy before it is approved. This takes
              about as long as your video plays.
            </p>
          )}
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

function VersionItem({
  item,
  isNewest,
  canWatch,
}: {
  item: Version;
  isNewest: boolean;
  canWatch: boolean;
}) {
  // Older videos load on request, so a slow phone loads one at a time.
  const [watching, setWatching] = useState(isNewest);

  return (
    <li className="border-line bg-card space-y-2 rounded-(--radius-card) border p-4">
      <StatusChip tone={isNewest ? "progress" : "neutral"}>
        {isNewest ? "Latest" : "Earlier version"}
      </StatusChip>
      <p className="whitespace-pre-line">
        {[
          `Version ${item.version}`,
          dateFormat.format(item.createdAt),
          item.notes,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {!canWatch ? (
        // Asking for the video would only be refused.
        <p className="text-ink-soft">This video is no longer available.</p>
      ) : watching ? (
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
      {item.feedback && (
        <p className="text-ink-soft whitespace-pre-line">
          Changes requested: {item.feedback}
        </p>
      )}
    </li>
  );
}

function requestChangesLabel(remaining: number, maxFree: number) {
  return `Request changes (${remaining} of ${maxFree} free left)`;
}

/** A modal that points to the free revisions left before a dispute. */
function DisputeReminder({
  remaining,
  maxFree,
  onRequestChanges,
  onDispute,
  onDismiss,
  children,
}: {
  remaining: number;
  maxFree: number;
  onRequestChanges: () => void;
  onDispute: () => void;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // Closed on cleanup, so a hidden page never leaves the app blocked by it.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      aria-labelledby="dispute-reminder"
      className="border-line bg-card text-ink dialog-motion m-auto w-[calc(100%-2rem)] max-w-md rounded-(--radius-card) border"
      // A tap on the backdrop closes it, like the Escape key.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      // Ignores the close event of an effect that has since reopened it.
      onClose={(event) => {
        if (!event.currentTarget.open) onDismiss();
      }}
      ref={ref}
    >
      <div className="space-y-4 p-5">
        <p className="text-sm leading-6" id="dispute-reminder">
          You have {remaining} free change{" "}
          {remaining === 1 ? "request" : "requests"} left. A dispute pauses the
          order until an admin decides.
        </p>
        {children}
        <div className="flex flex-col gap-2">
          <button
            className={primaryButton}
            onClick={onRequestChanges}
            type="button"
          >
            {requestChangesLabel(remaining, maxFree)}
          </button>
          <button className={secondaryButton} onClick={onDispute} type="button">
            Yes I am sure, open a dispute
          </button>
        </div>
      </div>
    </dialog>
  );
}

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

/** Fetches a short-lived link on tap, which saves the original file. */
function DownloadOriginal({ orderId }: { orderId: Id<"orders"> }) {
  const getDownloadUrl = useAction(api.deliveryActions.getDownloadUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setError(null);
    setBusy(true);
    try {
      const { url, expiresAt } = await getDownloadUrl({ orderId });
      // A slow or suspended page can get here after the link has expired.
      if (Date.now() >= expiresAt) {
        setError("The download link expired. Try again.");
        return;
      }
      // Sent as an attachment, so the page stays where it is.
      window.location.assign(url);
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        className={primaryButton}
        disabled={busy}
        onClick={download}
        type="button"
      >
        {busy ? "Preparing…" : "Download original"}
      </button>
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The brand's decision on a sent video: approve it or dispute it, each
 * confirmed first, or ask for changes while free revisions are left. Approving
 * a delivered video also pays the creator.
 */
function ReviewActions({
  orderId,
  isDraft,
  payout,
  used,
  maxFree,
}: {
  orderId: Id<"orders">;
  isDraft: boolean;
  /** The creator's share, once loaded. */
  payout: number | undefined;
  used: number;
  maxFree: number;
}) {
  const approve = useMutation(api.deliveries.approve);
  const openDispute = useMutation(api.deliveries.openDispute);
  const requestChanges = useMutation(api.deliveries.requestChanges);
  const [step, setStep] = useState<
    "choose" | "approve" | "feedback" | "remind" | "reason" | "confirmDispute"
  >("choose");
  const [feedback, setFeedback] = useState("");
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

  function sendFeedback() {
    const result = feedbackSchema.safeParse(feedback);
    if (result.success) send(() => requestChanges({ orderId, feedback }));
    else setError(result.error.issues[0].message);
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
            onClick={() =>
              show(
                step === "approve"
                  ? "choose"
                  : used < maxFree
                    ? "remind"
                    : "reason",
              )
            }
            type="button"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  /** A text box with a counter, then its main button and Cancel. */
  function textStep(
    label: string,
    value: string,
    onChange: (value: string) => void,
    submitLabel: string,
    onSubmit: () => void,
  ) {
    return (
      <div className="space-y-2">
        <label className="block">
          <span className="text-ink text-sm font-semibold">{label}</span>
          <textarea
            className={textareaClass}
            disabled={busy}
            maxLength={ORDER_TEXT_MAX_CHARS}
            onChange={(event) => onChange(event.currentTarget.value)}
            rows={3}
            value={value}
          />
        </label>
        <p className="text-ink-soft text-right text-sm">
          {value.length}/{ORDER_TEXT_MAX_CHARS}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            className={primaryButton}
            disabled={busy}
            onClick={onSubmit}
            type="button"
          >
            {submitLabel}
          </button>
          <button
            className={secondaryButton}
            disabled={busy}
            onClick={() => show("choose")}
            type="button"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-line space-y-3 border-t pt-4">
      {(step === "choose" || step === "remind") && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            className={primaryButton}
            disabled={!isDraft && payout === undefined}
            onClick={() => show("approve")}
            type="button"
          >
            {isDraft ? "Approve draft" : "Approve and pay"}
          </button>
          {used < maxFree ? (
            <button
              className={secondaryButton}
              onClick={() => show("feedback")}
              type="button"
            >
              {requestChangesLabel(maxFree - used, maxFree)}
            </button>
          ) : (
            <p className="text-ink w-full text-sm">
              No free revisions left. Approve, or open a dispute if the brief
              wasn&apos;t followed.
            </p>
          )}
          <button
            className={secondaryButton}
            onClick={() => show(used < maxFree ? "remind" : "reason")}
            type="button"
          >
            Open a dispute
          </button>
        </div>
      )}
      {step === "remind" && (
        <DisputeReminder
          maxFree={maxFree}
          onDismiss={() => show("choose")}
          onDispute={checkReason}
          onRequestChanges={() => show("feedback")}
          remaining={maxFree - used}
        >
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Reason for the dispute (Required)
            </span>
            <textarea
              className={textareaClass}
              maxLength={ORDER_TEXT_MAX_CHARS}
              onChange={(event) => setReason(event.currentTarget.value)}
              required
              rows={3}
              value={reason}
            />
          </label>
          {error && (
            <p role="alert" className="text-danger text-sm break-words">
              {error}
            </p>
          )}
        </DisputeReminder>
      )}
      {step === "approve" &&
        confirmRow(
          isDraft || payout === undefined
            ? "The creator will post it next. This can't be undone."
            : `Releases ${taka(payout)} to the creator and unlocks the original file.`,
          "Yes, approve",
          () => send(() => approve({ orderId })),
        )}
      {step === "feedback" && maxFree - used === 1 && (
        <p className="text-ink text-sm font-semibold">
          This is your only free round. List every change.
        </p>
      )}
      {step === "feedback" &&
        textStep(
          "What should change?",
          feedback,
          setFeedback,
          busy ? "Sending…" : "Send request",
          sendFeedback,
        )}
      {step === "reason" &&
        textStep(
          "Reason for the dispute (Required)",
          reason,
          setReason,
          "Continue",
          checkReason,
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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * When the brand's decision will be made for it. The brand's line turns into an
 * amber, then a red, reminder as that day gets closer.
 */
export function AutoApproveNotice({
  autoApproveAt,
  viewer,
  what,
}: {
  autoApproveAt: number | undefined;
  viewer: "brand" | "creator";
  /** What happens then, for example "the draft is approved". */
  what: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  // Rechecked while the page stays open, and again when it is shown again.
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [autoApproveAt]);

  if (autoApproveAt === undefined) {
    return null;
  }

  const [firstReminder, lastReminder] = AUTO_APPROVE_REMINDER_DAYS;
  // Days since the decision started.
  const day = (now - autoApproveAt) / DAY_MS + AUTO_APPROVE_DAYS;
  const daysLeft = Math.max(1, Math.ceil((autoApproveAt - now) / DAY_MS));
  const date = dateFormat.format(autoApproveAt);

  if (viewer === "creator") {
    return (
      <p className="text-ink-soft text-sm">
        If the brand doesn&apos;t answer, {what} on {date}.
      </p>
    );
  }
  if (day >= lastReminder) {
    return (
      <p className="text-danger text-sm font-semibold">Last day to review</p>
    );
  }
  if (day >= firstReminder) {
    return (
      <p className="rounded-lg bg-amber-100 p-3 text-sm font-semibold text-amber-900">
        Reminder: {daysLeft} {daysLeft === 1 ? "day" : "days"} left to review
      </p>
    );
  }
  return (
    <p className="text-ink-soft text-sm">
      If you don&apos;t answer, {what} on {date}.
    </p>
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
  // For the amounts named to each side.
  const order = useQuery(api.orders.getMine, { orderId });
  const payout = order ? order.price - order.platformFee : undefined;
  const isCreator = viewer === "creator";
  const isRevision = status === "revision_requested";
  const canUpload = isCreator && (status === "in_progress" || isRevision);
  const isReview = status === "draft_submitted" || status === "delivered";
  const latest = versions.at(0);

  if (deliveries === undefined) {
    return <LoadingState label="Loading video…" />;
  }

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
  } else if (status === "paid_out" && isCreator && payout !== undefined) {
    message = `Paid ${taka(payout)}`;
  }

  return (
    <section className={`${cardClass} space-y-4`}>
      {isCreator && isRevision && latest?.feedback && (
        <div className="border-accent bg-canvas rounded-xl border-2 p-4 text-sm [overflow-wrap:anywhere]">
          <h3 className="text-ink font-semibold">Changes requested</h3>
          <p className="text-ink mt-1 whitespace-pre-line">{latest.feedback}</p>
        </div>
      )}
      {canUpload && (
        <UploadForm
          orderId={orderId}
          sendLabel={
            isRevision && latest
              ? `Send version ${latest.version + 1}`
              : orderType === "deliver_to_brand"
                ? "Send video"
                : "Send draft"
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
            <VersionItem
              canWatch={deliveries?.canWatch === true}
              isNewest={index === 0}
              item={item}
              key={item._id}
            />
          ))}
        </ul>
      )}
      {!isCreator && deliveries?.canDownload && (
        <DownloadOriginal orderId={orderId} />
      )}
      {isReview && (
        <AutoApproveNotice
          autoApproveAt={deliveries?.autoApproveAt}
          viewer={viewer}
          what={
            status === "delivered"
              ? "the video is approved and the creator is paid"
              : "the draft is approved"
          }
        />
      )}
      {!isCreator && isReview && deliveries && (
        <ReviewActions
          isDraft={status === "draft_submitted"}
          maxFree={deliveries.maxFreeRevisions}
          orderId={orderId}
          payout={payout}
          used={deliveries.revisionsUsed}
        />
      )}
    </section>
  );
}
