"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { z } from "zod";

import { AutoApproveNotice } from "@/components/orders/DeliveryPanel";
import { buttonClass } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  MAX_PROOF_IMAGES,
  PROOF_CONTENT_TYPES,
  PROOF_MAX_BYTES,
} from "@/convex/lib/config";
import { splitPayout } from "@/convex/lib/orderRules";
import type { Platform } from "@/convex/lib/validation";

const MAX_MEGABYTES = PROOF_MAX_BYTES / (1024 * 1024);
const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};

// The server also checks that the link is on the chosen platform.
const linkSchema = z
  .string()
  .trim()
  .min(1, "Paste the link to your post.")
  .startsWith("https://", "The post link must start with https://.");

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const primaryButton = buttonClass({ className: "w-full sm:w-auto" });
const secondaryButton = buttonClass({
  variant: "secondary",
  className: "w-full sm:w-auto",
});
const fieldClass =
  "border-line bg-card text-ink mt-2 block min-h-11 w-full rounded-(--radius-control) border p-3 text-base disabled:opacity-50 sm:text-sm";

/** An error whose message is safe to show as it is. */
class UploadError extends Error {}

function messageFor(error: unknown) {
  if (error instanceof ConvexError) return String(error.data);
  if (error instanceof UploadError) return error.message;
  return "Something went wrong. Please try again.";
}

/** Why these files cannot be sent, or null if they can. */
function screenshotProblem(files: File[]) {
  if (files.length < 1 || files.length > MAX_PROOF_IMAGES) {
    return `Choose 1 to ${MAX_PROOF_IMAGES} screenshots.`;
  }
  for (const file of files) {
    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      return "Screenshots must be JPG, PNG or WebP images.";
    }
    if (file.size === 0 || file.size > PROOF_MAX_BYTES) {
      return `Each screenshot must be ${MAX_MEGABYTES} MB or smaller and not empty.`;
    }
  }
  return null;
}

async function putImage(uploadUrl: string, file: File) {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    // If-None-Match is signed into the URL, so it cannot overwrite a file.
    headers: { "Content-Type": file.type, "If-None-Match": "*" },
    body: file,
  }).catch(() => null);

  // 412: the file is already there, so let submitPost check it.
  if (!response?.ok && response?.status !== 412) {
    throw new UploadError(
      "A screenshot did not upload. Check your connection and try again.",
    );
  }
}

function Preview({ file }: { file: File }) {
  // A ref callback, so the object URL is released with the image.
  const show = useCallback(
    (image: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      image.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return (
    // eslint-disable-next-line @next/next/no-img-element -- a local file
    <img
      alt={`Preview of ${file.name}`}
      className="border-line aspect-square w-full rounded-lg border object-cover"
      ref={show}
    />
  );
}

type ProofKind = "proof" | "insights" | "removal";

function taka(amount: number) {
  return `৳${amount.toLocaleString("en-US")}`;
}

/** Uploads screenshots one at a time and returns their keys. */
function useUploadScreenshots(orderId: Id<"orders">) {
  const createUploadUrl = useAction(api.posts.createProofUploadUrl);

  return async (
    kind: ProofKind,
    files: File[],
    onProgress: (message: string) => void,
  ) => {
    const keys: string[] = [];
    for (const [index, file] of files.entries()) {
      onProgress(`Uploading screenshot ${index + 1} of ${files.length}…`);
      const { key, uploadUrl } = await createUploadUrl({
        orderId,
        kind,
        contentType: file.type,
        sizeBytes: file.size,
      });
      await putImage(uploadUrl, file);
      keys.push(key);
    }
    return keys;
  };
}

/** A file input for the screenshots, with a preview of each. */
function ScreenshotPicker({
  files,
  disabled,
  onChoose,
}: {
  files: File[];
  disabled: boolean;
  onChoose: (files: File[], problem: string | null) => void;
}) {
  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.currentTarget.files ?? []);
    const problem = screenshotProblem(chosen);
    onChoose(problem === null ? chosen : [], problem);
  }

  return (
    <>
      <label className="block">
        <span className="text-ink text-sm font-semibold">Screenshots</span>
        <span className="text-ink-soft mt-1 block text-sm leading-6">
          1 to {MAX_PROOF_IMAGES} images, up to {MAX_MEGABYTES} MB each.
        </span>
        <input
          accept={PROOF_CONTENT_TYPES.join(",")}
          className="file:bg-primary mt-3 block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:px-4 file:text-sm file:font-semibold file:text-white disabled:opacity-50"
          disabled={disabled}
          multiple
          onChange={choose}
          type="file"
        />
      </label>
      {files.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {files.map((file, index) => (
            <li key={`${index}-${file.name}`}>
              <Preview file={file} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function SubmitForm({
  orderId,
  platforms,
}: {
  orderId: Id<"orders">;
  platforms: Platform[];
}) {
  const upload = useUploadScreenshots(orderId);
  const submitPost = useAction(api.posts.submitPost);
  const [platform, setPlatform] = useState<string>(platforms[0] ?? "");
  const [link, setLink] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  // What is happening while the form is being sent, otherwise null.
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sending = progress !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const postUrl = linkSchema.safeParse(link);
    const problem = postUrl.success
      ? screenshotProblem(files)
      : postUrl.error.issues[0].message;
    setError(problem);
    if (!postUrl.success || problem !== null) return;

    try {
      const proofKeys = await upload("proof", files, setProgress);
      setProgress("Submitting your post…");
      await submitPost({ orderId, platform, postUrl: postUrl.data, proofKeys });
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setProgress(null);
    }
  }

  if (platforms.length === 0) {
    return (
      <p className="text-ink text-sm">
        Add a social account to your profile to submit your post.
      </p>
    );
  }

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit}>
      <p className="text-ink text-sm leading-6">
        Post the approved video from your own copy, on your page, with the
        brand&apos;s tags.
      </p>
      <label className="block">
        <span className="text-ink text-sm font-semibold">Platform</span>
        <select
          className={fieldClass}
          disabled={sending}
          onChange={(event) => setPlatform(event.currentTarget.value)}
          value={platform}
        >
          {platforms.map((value) => (
            <option key={value} value={value}>
              {PLATFORM_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-ink text-sm font-semibold">Post link</span>
        <input
          className={fieldClass}
          disabled={sending}
          inputMode="url"
          onChange={(event) => setLink(event.currentTarget.value)}
          placeholder="https://"
          type="url"
          value={link}
        />
      </label>
      <ScreenshotPicker
        disabled={sending}
        files={files}
        onChoose={(chosen, problem) => {
          setFiles(chosen);
          setError(problem);
        }}
      />
      {progress && <p className="text-ink-soft text-sm">{progress}</p>}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
      <button className={primaryButton} disabled={sending} type="submit">
        {sending ? "Sending…" : "Submit post"}
      </button>
    </form>
  );
}

/** The creator's insights, due once the live period has ended. */
function InsightsForm({ orderId }: { orderId: Id<"orders"> }) {
  const upload = useUploadScreenshots(orderId);
  const submitInsights = useAction(api.posts.submitInsights);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sending = progress !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = screenshotProblem(files);
    setError(problem);
    if (problem !== null) return;

    try {
      const keys = await upload("insights", files, setProgress);
      setProgress("Sending your insights…");
      await submitInsights({ orderId, keys });
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setProgress(null);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <p className="text-ink text-sm leading-6">
        Add your insights screenshot (views and reach)
      </p>
      <ScreenshotPicker
        disabled={sending}
        files={files}
        onChoose={(chosen, problem) => {
          setFiles(chosen);
          setError(problem);
        }}
      />
      {progress && <p className="text-ink-soft text-sm">{progress}</p>}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
      <button className={primaryButton} disabled={sending} type="submit">
        {sending ? "Sending…" : "Send insights"}
      </button>
    </form>
  );
}

/** Whether `time` has passed, updated when it does. False while unknown. */
function useHasPassed(time: number | undefined) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (time === undefined) return;
    const wait = Math.max(0, time - Date.now());
    const timer = window.setTimeout(() => setNow(Date.now()), wait);
    return () => window.clearTimeout(timer);
  }, [time]);

  return time !== undefined && now >= time;
}

function Screenshots({
  orderId,
  kind,
  label,
  count,
}: {
  orderId: Id<"orders">;
  kind: ProofKind;
  label: string;
  count: number;
}) {
  const getProofUrl = useAction(api.posts.getProofUrl);
  // Null until asked for, so a slow phone loads images only on request.
  const [urls, setUrls] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    setLoading(true);
    try {
      const signed = await Promise.all(
        Array.from({ length: count }, (_, index) =>
          getProofUrl({ orderId, kind, index }),
        ),
      );
      setUrls(signed.map(({ url }) => url));
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {urls === null ? (
        <button
          className={secondaryButton}
          disabled={loading}
          onClick={load}
          type="button"
        >
          {loading ? "Loading…" : `Show ${label}`}
        </button>
      ) : (
        <ul className="space-y-2">
          {urls.map((url, index) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL */}
              <img
                alt={`${index + 1} of the ${label}`}
                className="border-line mx-auto w-full max-w-xs rounded-lg border"
                src={url}
              />
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/** The brand's confirmation, which releases the upfront share. */
function ConfirmPost({
  orderId,
  upfront,
}: {
  orderId: Id<"orders">;
  upfront: number;
}) {
  const confirm = useMutation(api.posts.confirm);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    setBusy(true);
    try {
      await confirm({ orderId });
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-line space-y-2 border-t pt-4">
      {asking ? (
        <>
          <p className="text-ink text-sm">
            Releases {taka(upfront)} to the creator
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              className={primaryButton}
              disabled={busy}
              onClick={send}
              type="button"
            >
              {busy ? "Confirming…" : "Yes, confirm"}
            </button>
            <button
              className={secondaryButton}
              disabled={busy}
              onClick={() => setAsking(false)}
              type="button"
            >
              Go back
            </button>
          </div>
        </>
      ) : (
        <button
          className={primaryButton}
          onClick={() => setAsking(true)}
          type="button"
        >
          Confirm the post is live
        </button>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/** The brand's final confirmation, which releases the rest of the payment. */
function CompletePost({
  orderId,
  amount,
}: {
  orderId: Id<"orders">;
  amount: number;
}) {
  const complete = useMutation(api.posts.complete);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    setBusy(true);
    try {
      await complete({ orderId });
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
        onClick={send}
        type="button"
      >
        {busy ? "Confirming…" : `Confirm and release ${taka(amount)}`}
      </button>
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/** The brand reports the post removed early, for an admin to decide. */
function RemovalReport({ orderId }: { orderId: Id<"orders"> }) {
  const upload = useUploadScreenshots(orderId);
  const reportRemoval = useAction(api.posts.reportRemoval);
  const timeline = useQuery(api.orders.getTimeline, { orderId });
  const [step, setStep] = useState<"closed" | "choose" | "confirm">("closed");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sending = progress !== null;

  function review() {
    const problem = screenshotProblem(files);
    setError(problem);
    if (problem === null) setStep("confirm");
  }

  async function send() {
    setError(null);
    try {
      const keys = await upload("removal", files, setProgress);
      setProgress("Sending your report…");
      await reportRemoval({ orderId, keys });
    } catch (caught) {
      console.error(caught);
      setError(messageFor(caught));
    } finally {
      setProgress(null);
    }
  }

  if (step === "closed") {
    return (
      <button
        className={secondaryButton}
        onClick={() => setStep("choose")}
        type="button"
      >
        Report post removed
      </button>
    );
  }

  return (
    <div className="border-line space-y-4 border-t pt-4">
      <ScreenshotPicker
        disabled={sending || step === "confirm"}
        files={files}
        onChoose={(chosen, problem) => {
          setFiles(chosen);
          setError(problem);
        }}
      />
      {step === "confirm" && timeline && (
        <p className="text-ink text-sm">
          An admin will review this. If approved,{" "}
          {taka(timeline.money.remaining)} is refunded to you.
        </p>
      )}
      {progress && <p className="text-ink-soft text-sm">{progress}</p>}
      {error && (
        <p role="alert" className="text-danger text-sm break-words">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          className={primaryButton}
          disabled={sending || !timeline}
          onClick={step === "confirm" ? send : review}
          type="button"
        >
          {sending
            ? "Sending…"
            : step === "confirm"
              ? "Yes, send report"
              : "Continue"}
        </button>
        <button
          className={secondaryButton}
          disabled={sending}
          onClick={() => {
            // The picker is rebuilt empty after closing.
            if (step === "choose") setFiles([]);
            setError(null);
            setStep(step === "confirm" ? "choose" : "closed");
          }}
          type="button"
        >
          {step === "confirm" ? "Go back" : "Cancel"}
        </button>
      </div>
    </div>
  );
}

/**
 * The order's post on both order pages: the creator's submission, the link and
 * screenshots, the live period with its two ways out, and how it ended.
 */
export function PostPanel({
  orderId,
  status,
  viewer,
  price,
  platformFee,
}: {
  orderId: Id<"orders">;
  status: Doc<"orders">["status"];
  orderType: Doc<"orders">["orderType"];
  viewer: "brand" | "creator";
  price: number;
  platformFee: number;
}) {
  const data = useQuery(api.posts.getForOrder, { orderId });
  const post = data?.post;
  const platforms = data?.creatorPlatforms;
  const toSubmit =
    viewer === "creator" && status === "draft_approved" ? platforms : undefined;
  const ended = useHasPassed(post?.liveUntil);
  // A waiting removal report holds the order: no confirming, no countdown.
  const reviewing = post?.removalStatus === "pending";

  if (!post && !toSubmit) {
    return null;
  }

  return (
    <section className="border-line bg-card space-y-4 rounded-(--radius-card) border p-5 sm:p-8">
      {!post && toSubmit && (
        <SubmitForm orderId={orderId} platforms={toSubmit} />
      )}
      {post && (
        <>
          <div>
            <h2 className="text-ink text-sm font-semibold">
              Post on {PLATFORM_LABELS[post.platform]}
            </h2>
            <a
              className="text-ink flex min-h-11 items-center text-sm break-all underline"
              href={post.postUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              {post.postUrl}
            </a>
          </div>
          {status === "live_period" && post.liveUntil !== undefined && (
            <p className="text-ink text-sm font-semibold">
              Live until {dateTimeFormat.format(post.liveUntil)}
            </p>
          )}
          {status === "completed" && (
            <p className="text-ink text-sm font-semibold">
              Post completed. The final payment was released to the creator.
            </p>
          )}
          {status === "removed_early" && (
            <div className="space-y-2">
              <StatusChip tone="stopped">Post removed early</StatusChip>
              <p className="text-ink text-sm">
                Removal approved. The amount on hold was returned to the brand.
              </p>
            </div>
          )}
          {post.removalStatus === "pending" && (
            <div className="space-y-2">
              <StatusChip tone="attention">Removal reported</StatusChip>
              <p className="text-ink text-sm">An admin is reviewing it.</p>
            </div>
          )}
          {post.removalStatus === "rejected" && (
            <div className="space-y-2">
              <StatusChip tone="stopped">Removal report rejected</StatusChip>
              <p className="text-ink text-sm [overflow-wrap:anywhere] whitespace-pre-line">
                {post.removalRejectReason}
              </p>
            </div>
          )}
          <Screenshots
            count={post.proofCount}
            kind="proof"
            label="post screenshots"
            orderId={orderId}
          />
          {post.insightsCount > 0 && (
            <Screenshots
              count={post.insightsCount}
              kind="insights"
              label="insights screenshots"
              orderId={orderId}
            />
          )}
          {post.removalCount > 0 && (
            <Screenshots
              count={post.removalCount}
              kind="removal"
              label="removal screenshots"
              orderId={orderId}
            />
          )}
          {!reviewing &&
            (status === "posted" ||
              (status === "live_period" && post.insightsAt !== undefined)) && (
              <AutoApproveNotice
                autoApproveAt={data?.autoApproveAt}
                viewer={viewer}
                what={
                  status === "posted"
                    ? "the post is confirmed"
                    : "the order is completed and the final payment is released"
                }
              />
            )}
          {viewer === "creator" &&
            status === "live_period" &&
            post.liveUntil !== undefined &&
            (post.insightsAt !== undefined ? (
              <p className="text-ink text-sm">
                {reviewing
                  ? "Insights sent."
                  : "Insights sent. Waiting for the brand to confirm."}
              </p>
            ) : ended ? (
              <InsightsForm orderId={orderId} />
            ) : (
              <p className="text-ink text-sm">
                Keep the post up until {dateTimeFormat.format(post.liveUntil)}
              </p>
            ))}
          {viewer === "brand" && status === "live_period" && !reviewing && (
            <>
              {post.insightsAt !== undefined ? (
                <CompletePost
                  amount={splitPayout(price, platformFee).finalRelease}
                  orderId={orderId}
                />
              ) : (
                <p className="text-ink text-sm">
                  Waiting for the creator&apos;s insights
                </p>
              )}
              {!ended && <RemovalReport orderId={orderId} />}
            </>
          )}
          {viewer === "brand" && status === "posted" && (
            <ConfirmPost
              orderId={orderId}
              upfront={splitPayout(price, platformFee).upfrontRelease}
            />
          )}
        </>
      )}
    </section>
  );
}
