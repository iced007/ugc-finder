import {
  PREVIEW_AUDIO_BITRATE,
  PREVIEW_CONTENT_TYPES,
  PREVIEW_MAX_HEIGHT,
  PREVIEW_VIDEO_BITRATE,
} from "@/convex/lib/config";

const METADATA_TIMEOUT_MS = 15_000;
// A video that stops moving for this long is treated as unreadable.
const STALL_TIMEOUT_MS = 15_000;
const FRAME_RATE = 30;
const TIMESLICE_MS = 1000;
const WATERMARK_ANGLE = -Math.PI / 6;

const UNSUPPORTED =
  "This browser cannot make a preview. Try the latest Chrome, Safari or Firefox.";
const UNREADABLE =
  "We could not read this video. Try saving it as an MP4 and choose it again.";
const HIDDEN =
  "The preview stopped because the page was hidden. Keep this page open and try again.";
const BLOCKED =
  "The browser blocked the preview. Tap the button again and keep this page open.";
const FAILED = "We could not make a preview. Try again.";

/** An error whose message is safe to show as it is. */
export class PreviewError extends Error {}

type VideoFrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function pickContentType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const type of PREVIEW_CONTENT_TYPES) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return null;
}

function previewSize(width: number, height: number) {
  const outHeight = Math.min(height, PREVIEW_MAX_HEIGHT);
  const scale = outHeight / height;
  // Encoders want even sizes.
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return { width: even(width * scale), height: even(outHeight) };
}

/** The watermark text repeated diagonally on a transparent layer. */
function drawWatermark(width: number, height: number, text: string) {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const ctx = layer.getContext("2d");
  if (!ctx) return layer;

  const fontSize = Math.max(12, Math.round(height / 16));
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(1, fontSize / 12);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";

  const stepX = ctx.measureText(text).width + fontSize * 2;
  const stepY = fontSize * 3.5;
  const reach = Math.hypot(width, height);

  ctx.translate(width / 2, height / 2);
  ctx.rotate(WATERMARK_ANGLE);
  let row = 0;
  for (let y = -reach; y <= reach; y += stepY, row++) {
    const offset = row % 2 === 0 ? 0 : stepX / 2;
    for (let x = -reach - offset; x <= reach; x += stepX) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  return layer;
}

/**
 * Records a smaller copy of `file` with `watermark` repeated across it, at no
 * more than PREVIEW_MAX_HEIGHT pixels tall. Plays the video once in real time
 * without sound, so it takes as long as the video. `onProgress` gets 0 to 100.
 * Rejects with a PreviewError whose message can be shown as it is.
 */
export function makePreview(
  file: File,
  watermark: string,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  const contentType = pickContentType();
  const canvasProto =
    typeof HTMLCanvasElement === "undefined"
      ? null
      : HTMLCanvasElement.prototype;
  if (
    !contentType ||
    !canvasProto ||
    typeof canvasProto.captureStream !== "function" ||
    typeof AudioContext === "undefined"
  ) {
    return Promise.reject(new PreviewError(UNSUPPORTED));
  }
  if (document.hidden) return Promise.reject(new PreviewError(HIDDEN));

  // Created now, while the tap that started this still counts, so the
  // browser lets it run.
  const audio = new AudioContext();
  const video = document.createElement("video") as VideoFrameVideo;
  const url = URL.createObjectURL(file);
  const tracks: MediaStreamTrack[] = [];
  let recorder: MediaRecorder | null = null;
  let frameHandle: number | null = null;
  let metadataTimer: number | null = null;
  let stallTimer: number | null = null;
  let settled = false;

  return new Promise<Blob>((resolve, reject) => {
    function cleanUp() {
      document.removeEventListener("visibilitychange", onVisibility);
      if (metadataTimer !== null) window.clearTimeout(metadataTimer);
      if (stallTimer !== null) window.clearTimeout(stallTimer);
      if (frameHandle !== null) {
        if (video.cancelVideoFrameCallback) {
          video.cancelVideoFrameCallback(frameHandle);
        } else {
          cancelAnimationFrame(frameHandle);
        }
      }
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onerror = null;
      video.onended = null;
      video.ontimeupdate = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
      for (const track of tracks) track.stop();
      void audio.close().catch(() => {});
      URL.revokeObjectURL(url);
    }

    function fail(message: string) {
      if (settled) return;
      settled = true;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        try {
          recorder.stop();
        } catch {
          // Already stopping; the tracks are stopped below either way.
        }
      }
      cleanUp();
      reject(new PreviewError(message));
    }

    function onVisibility() {
      if (document.hidden) fail(HIDDEN);
    }

    function resetStallTimer() {
      if (stallTimer !== null) window.clearTimeout(stallTimer);
      stallTimer = window.setTimeout(() => fail(UNREADABLE), STALL_TIMEOUT_MS);
    }

    function start() {
      if (metadataTimer !== null) window.clearTimeout(metadataTimer);
      metadataTimer = null;
      const duration = video.duration;
      if (
        !video.videoWidth ||
        !video.videoHeight ||
        !Number.isFinite(duration) ||
        duration <= 0
      ) {
        fail(UNREADABLE);
        return;
      }

      const size = previewSize(video.videoWidth, video.videoHeight);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        fail(UNSUPPORTED);
        return;
      }
      const layer = drawWatermark(size.width, size.height, watermark);

      function drawFrame() {
        ctx!.drawImage(video, 0, 0, size.width, size.height);
        ctx!.drawImage(layer, 0, 0);
      }

      function scheduleFrame() {
        if (settled) return;
        frameHandle = video.requestVideoFrameCallback
          ? video.requestVideoFrameCallback(onFrame)
          : requestAnimationFrame(onFrame);
      }

      function onFrame() {
        frameHandle = null;
        if (settled) return;
        drawFrame();
        scheduleFrame();
      }

      // Sound goes only to the recording, never to the speakers.
      let stream: MediaStream;
      try {
        const source = audio.createMediaElementSource(video);
        const destination = audio.createMediaStreamDestination();
        source.connect(destination);
        const canvasStream = canvas.captureStream(FRAME_RATE);
        tracks.push(
          ...canvasStream.getTracks(),
          ...destination.stream.getTracks(),
        );
        stream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...destination.stream.getAudioTracks(),
        ]);
        recorder = new MediaRecorder(stream, {
          mimeType: contentType!,
          videoBitsPerSecond: PREVIEW_VIDEO_BITRATE,
          audioBitsPerSecond: PREVIEW_AUDIO_BITRATE,
        });
      } catch {
        fail(UNSUPPORTED);
        return;
      }

      const chunks: Blob[] = [];
      const active = recorder;
      active.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      active.onerror = () => fail(FAILED);
      active.onstop = () => {
        if (settled) return;
        settled = true;
        cleanUp();
        if (chunks.length === 0) {
          reject(new PreviewError(FAILED));
          return;
        }
        onProgress(100);
        // The type without its codec part, as stored and served.
        resolve(new Blob(chunks, { type: contentType! }));
      };

      video.ontimeupdate = () => {
        resetStallTimer();
        onProgress(Math.min(99, Math.floor((video.currentTime / duration) * 100)));
      };
      video.onended = () => {
        if (settled) return;
        drawFrame();
        if (stallTimer !== null) window.clearTimeout(stallTimer);
        if (active.state !== "inactive") active.stop();
      };
      video.onerror = () => fail(UNREADABLE);

      drawFrame();
      onProgress(0);
      void audio
        .resume()
        .then(() => video.play())
        .then(() => {
          if (settled) return;
          active.start(TIMESLICE_MS);
          resetStallTimer();
          scheduleFrame();
        })
        .catch((error: unknown) => {
          const blocked =
            error instanceof DOMException && error.name === "NotAllowedError";
          fail(blocked ? BLOCKED : UNREADABLE);
        });
    }

    document.addEventListener("visibilitychange", onVisibility);
    metadataTimer = window.setTimeout(() => fail(UNREADABLE), METADATA_TIMEOUT_MS);
    video.preload = "auto";
    video.playsInline = true;
    video.onloadedmetadata = () => {
      // Wait for a first frame so the canvas never starts black.
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) start();
      else video.onloadeddata = () => {
        video.onloadeddata = null;
        start();
      };
    };
    video.onerror = () => fail(UNREADABLE);
    video.src = url;
  });
}
