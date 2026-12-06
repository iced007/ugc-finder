# 7.4 Watermarked, lower-quality previews and public samples

Decisions: task-7.1.md. Convex cannot process video and no new dependency is allowed, so the creator's browser makes the preview (tech-stack.md section 6). It plays the video in real time, so a 60-second video takes about 60 seconds. If the browser cannot make a preview, the upload stops with a clear message; the original is never used in its place.

## 7.4a Preview maker

**Goal:** one browser function turns a video file into a small watermarked copy.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4 and 6; convex/lib/config.ts, lib/config.ts, components/creator/SampleUploader.tsx (`readDuration`, model; copy, do not edit)

**Build:**
- `convex/lib/config.ts`: add the five `PREVIEW_*` values.
- `lib/video/makePreview.ts`: `makePreview(file, watermark, onProgress): Promise<Blob>`. Draws frames to a canvas no taller than `PREVIEW_MAX_HEIGHT`, with `<APP_NAME> preview` repeated diagonally, and records canvas and audio with `MediaRecorder` at the config bitrates. Uses the first supported type in `PREVIEW_CONTENT_TYPES`; the Blob type has no codec part. Nothing plays aloud. Rejects with a readable error if unsupported, unreadable, or the page is hidden while recording. Always releases its tracks, audio context and object URL.

**Files:** convex/lib/config.ts, lib/video/makePreview.ts, docs/v2/STATUS.md
**Data:** none
**Config:** adds `PREVIEW_MAX_HEIGHT`, `PREVIEW_VIDEO_BITRATE`, `PREVIEW_AUDIO_BITRATE`, `PREVIEW_CONTENT_TYPES`, `PREVIEW_MAX_BYTES`
**Allowed new dependencies:** none
**Manual steps:** none. It is tested in the browser in 7.4b, its first use
**Stop and ask if:** a preview needs a library

**Acceptance:**
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.4a Preview maker — makePreview records a watermarked 480p copy in the browser, PREVIEW_* config`

**Out of scope:** uploads (7.4b, 7.4c), server transcoding.

## 7.4b Previews for order videos

**Goal:** a brand reviewing a draft streams a small watermarked copy instead of the original file.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4, 5 and 6; convex/schema.ts, convex/lib/config.ts, lib/video/makePreview.ts, convex/deliveries.ts, convex/deliveryActions.ts, convex/deliveries.test.ts, convex/orderTimers.test.ts (`insertPending` call), components/orders/DeliveryPanel.tsx

**Build:**
- `convex/schema.ts`: `deliveries` fields from section 5.
- `convex/deliveries.ts`: `insertPending` also takes `previewContentType` and `previewSizeBytes` (type in the list; whole, positive, up to `PREVIEW_MAX_BYTES`), sets `previewKey` to `orders/<orderId>/<deliveryId>/preview.<ext>` and returns both keys. Replacing a `pending` row deletes both objects, now and at URL expiry.
- `convex/deliveryActions.ts`: `createUploadUrl` also returns `previewUploadUrl`; `confirmUpload` HEADs both objects and checks both sizes before `submit`.
- `orderTimers.test.ts`: pass the two new values in its `insertPending` call.
- `DeliveryPanel`: calls `makePreview`; "Preparing preview… N%", then both uploads, with "Keep this page open".

**Files:** convex/schema.ts, convex/deliveries.ts, convex/deliveryActions.ts, convex/deliveries.test.ts, convex/orderTimers.test.ts, components/orders/DeliveryPanel.tsx, docs/v2/STATUS.md
**Data:** `deliveries.previewContentType?`, `previewSizeBytes?` (new). This replaces "previewKey equals originalKey" from 5.1 for new uploads.
**Config:** uses `PREVIEW_CONTENT_TYPES`, `PREVIEW_MAX_BYTES`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator and a brand, with an `in_progress` order
**Stop and ask if:** R2 rejects `video/webm` uploads (CORS), or previews need a library

**Acceptance:**
- convex-test: the two keys differ; a bad preview type, size 0 and a size over the limit are rejected; a replaced upload schedules deletion of both keys. `deliveryAccess` tests still pass.
- In Chrome and Safari: the brand's video shows the watermark, has sound and is at most 480 pixels high. The brand's "Download original" on a paid `deliver_to_brand` order saves the full-quality file.
- Hiding the tab during "Preparing preview" shows a message, and trying again works.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.4b Previews for order videos — browser-made watermarked 480p preview uploaded next to the original and streamed to brands`

**Out of scope:** samples (7.4c), remaking old previews, server transcoding.

## 7.4c Previews for public samples

**Goal:** the public streams a watermarked copy of each new sample.

**Reads:** task-7.1.md decisions; tech-stack.md sections 5 (`sampleVideos`) and 6; lib/video/makePreview.ts, convex/lib/config.ts, convex/schema.ts, convex/samples.ts, convex/sampleActions.ts, convex/samples.test.ts, components/creator/SampleUploader.tsx

**Build:**
- `convex/schema.ts`: the `sampleVideos` preview fields, optional.
- `convex/samples.ts`: `insertPending` requires the preview type, size and key and checks type and size as in 7.4b. `remove` and `removeStalePending` also delete the preview object. Exported `samplePlaybackKey(sample, isOwnerOrAdmin)`: the original for the owner and admins; otherwise `previewKey`, or `key` for an older sample without one.
- `convex/sampleActions.ts`: sign two PUTs, HEAD both in `confirmUpload`, delete both in `deleteSample`, and use `samplePlaybackKey` in `getPlaybackUrl`.
- `SampleUploader`: the same "Preparing preview" step as `DeliveryPanel`.

**Files:** convex/schema.ts, convex/samples.ts, convex/sampleActions.ts, convex/samples.test.ts, components/creator/SampleUploader.tsx, docs/v2/STATUS.md
**Data:** `sampleVideos.previewKey?`, `previewContentType?`, `previewSizeBytes?` (new)
**Config:** uses the `PREVIEW_*` values
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator and an admin
**Stop and ask if:** a seeded sample (7.1a) stops playing

**Acceptance:**
- convex-test: `samplePlaybackKey` gives the preview to the public, the original to the owner and an admin, and the original for a sample with no preview. Removing a sample and the stale cleanup schedule both deletions.
- In the browser: a new approved sample shows the watermark signed out, and not on the creator's own samples page. An older sample still plays.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.4c Previews for public samples — watermarked preview per new sample, public streams the preview, owner and admin the original`

**Out of scope:** remaking previews for old samples, thumbnails.
