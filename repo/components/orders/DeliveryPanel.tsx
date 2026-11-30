"use client";

import { useAction, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useState, type FormEvent } from "react";
import { z } from "zod";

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

const cardClass = "rounded-2xl border border-line bg-paper p-5 sm:p-8";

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
            className="border-line bg-canvas text-ink mt-2 block w-full rounded-xl border p-3 text-base disabled:opacity-50 sm:text-sm"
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
        className="bg-ink text-canvas min-h-11 w-full rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto"
        disabled={file === null || sending}
        type="submit"
      >
        {sending ? "Sending…" : sendLabel}
      </button>
    </form>
  );
}

/** The creator's uploader and sent versions. The brand view comes in 5.2. */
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
  const canUpload = status === "in_progress";

  if (viewer !== "creator" || (!canUpload && versions.length === 0)) {
    return null;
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
      {versions.length > 0 && (
        <ul className="text-ink space-y-2 text-sm [overflow-wrap:anywhere]">
          {versions.map((item) => (
            <li className="whitespace-pre-line" key={item._id}>
              {[
                `Version ${item.version}`,
                dateFormat.format(item.createdAt),
                item.notes,
              ]
                .filter(Boolean)
                .join(" · ")}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
