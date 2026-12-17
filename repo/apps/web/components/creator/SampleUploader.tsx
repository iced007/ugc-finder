"use client";

import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { useState, type ChangeEvent } from "react";

import { Button, buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import {
  SAMPLE_CONTENT_TYPES,
  SAMPLE_MAX_BYTES,
  SAMPLE_MAX_SECONDS,
  SAMPLE_TITLE_MAX_CHARS,
} from "@/convex/lib/config";

const MAX_MEGABYTES = SAMPLE_MAX_BYTES / (1024 * 1024);
const METADATA_TIMEOUT_MS = 15_000;
const UNREADABLE =
  "We could not read this video. Try saving it as an MP4 and choose it again.";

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
          "The upload failed. Check your connection and try again.",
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

export function SampleUploader({ atLimit }: { atLimit: boolean }) {
  const createUploadUrl = useAction(api.sampleActions.createUploadUrl);
  const confirmUpload = useAction(api.sampleActions.confirmUpload);
  const deleteSample = useAction(api.sampleActions.deleteSample);
  // Null when idle.
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  // Kept after a failed upload, so it can be sent again.
  const [chosenFile, setChosenFile] = useState<File | null>(null);
  const busy = percent !== null;

  async function upload(file: File) {
    if (!(SAMPLE_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      throw new UploadError("Choose an MP4 or MOV video.");
    }
    if (file.size === 0) {
      throw new UploadError("This file is empty. Choose another video.");
    }
    if (file.size > SAMPLE_MAX_BYTES) {
      throw new UploadError(
        `The video must be ${MAX_MEGABYTES} MB or smaller. Compress it and try again.`,
      );
    }

    const durationSeconds = await readDuration(file);
    if (durationSeconds > SAMPLE_MAX_SECONDS) {
      throw new UploadError(
        `The video must be ${SAMPLE_MAX_SECONDS} seconds or shorter. Trim it and try again.`,
      );
    }

    setChosenFile(file);
    const { sampleId, uploadUrl } = await createUploadUrl({
      contentType: file.type,
      sizeBytes: file.size,
      durationSeconds,
      title,
    });
    try {
      await putFile(uploadUrl, file, setPercent);
      await confirmUpload({ sampleId });
    } catch (error) {
      // Not awaited: offline, it is sent on reconnect and would hold the error.
      deleteSample({ sampleId }).catch(console.error);
      throw error;
    }
  }

  async function start(file: File) {
    setError(null);
    setPercent(0);

    try {
      await upload(file);
      setTitle("");
      setChosenFile(null);
    } catch (error) {
      console.error(error);
      setError(messageFor(error));
    } finally {
      setPercent(null);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setChosenFile(null);
    void start(file);
    // So that choosing the same file again starts a new upload.
    input.value = "";
  }

  // Stays visible at the limit while the last upload runs or has an error.
  if (atLimit && !busy && error === null) return null;

  return (
    <section className="border-line bg-card rounded-(--radius-card) border p-4 sm:p-6">
      <div className="border-field rounded-(--radius-control) border-2 border-dashed p-4 sm:p-6">
        <h2 className="text-ink font-semibold">Add a sample video</h2>
        <p className="text-ink-soft mt-1 text-sm leading-6">
          MP4 or MOV, up to {SAMPLE_MAX_SECONDS} seconds and {MAX_MEGABYTES} MB.
          Compress large files first so they upload faster.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="block min-w-0 flex-[1_1_220px]">
            <span className="text-sm font-semibold">Title (optional)</span>
            <input
              className={`mt-2 ${inputClass}`}
              disabled={busy || atLimit}
              maxLength={SAMPLE_TITLE_MAX_CHARS}
              onChange={(event) => setTitle(event.target.value)}
              type="text"
              value={title}
            />
          </label>
          <label
            className={buttonClass({
              size: "lg",
              className: `choice-card w-full cursor-pointer sm:w-auto ${busy || atLimit ? "pointer-events-none opacity-50" : ""}`,
            })}
          >
            <input
              accept={SAMPLE_CONTENT_TYPES.join(",")}
              className="sr-only"
              disabled={busy || atLimit}
              onChange={handleChange}
              type="file"
            />
            Choose a video
          </label>
        </div>
      </div>
      {percent !== null && (
        <div className="mt-4">
          <progress
            aria-label="Upload progress"
            className="accent-primary h-2 w-full"
            max={100}
            value={percent}
          />
          <p className="text-ink-soft mt-1 text-sm">
            Uploading… {percent}%. Keep this page open.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-danger mt-3 text-sm">
          {error}
        </p>
      )}
      {error && chosenFile && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button disabled={atLimit} onClick={() => void start(chosenFile)}>
            Try again
          </Button>
          <p className="text-ink-soft min-w-0 text-sm [overflow-wrap:anywhere]">
            {chosenFile.name}
          </p>
        </div>
      )}
    </section>
  );
}
