## 11.6 Sample videos: upload and playback

**Goal:** on the Samples tab a creator records or picks a video, uploads it to R2 with a progress bar, sees each sample's review status, plays it, and deletes it.

**Depends on:** 11.4

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 6; convex/sampleActions.ts and convex/samples.ts (`listMine`; read only); convex/lib/config.ts (`SAMPLE_*`); apps/web/components/creator/SampleUploader.tsx and SampleList.tsx (models for the steps, headers and errors; do not edit); known-issues.md lines that name `sampleActions` (grep)

**Build:**
- `lib/upload.ts`, shared with 11.8. It takes a local file URI, a content type and the signed URL, and PUTs the file with `expo-file-system`'s upload task. It reports progress and can be cancelled. Send the same headers as the web uploader, including `If-None-Match` (B.11), and treat 412 as already uploaded.
- `app/(creator)/samples.tsx`:
  - The list from `samples.listMine`: thumbnail or title, length, and review status (pending, approved, declined) with the same wording as the web.
  - "Add sample" lets the creator pick from the library or record with the camera (`expo-image-picker`, videos only, `videoMaxDuration` from `SAMPLE_MAX_SECONDS`). Before asking for a URL, check type, size and length against `SAMPLE_CONTENT_TYPES`, `SAMPLE_MAX_BYTES` and `SAMPLE_MAX_SECONDS`.
  - The steps are `createUploadUrl`, then `lib/upload.ts`, then `confirmUpload`. Progress shows in the list row. A failed upload offers Retry.
  - Tapping a sample gets `getPlaybackUrl` and plays it full screen with `expo-video`. An expired URL is fetched again once.
  - Delete asks to confirm in an iOS action sheet, then calls `deleteSample`.
- `app.json`: iOS camera, microphone and photo library usage text, in plain words ("JORA uses your camera to record sample videos for brands").

**Files:** apps/mobile/app/(creator)/samples.tsx, apps/mobile/lib/upload.ts, apps/mobile/components/VideoPlayer.tsx, apps/mobile/components/SampleRow.tsx, apps/mobile/app.json, docs/v2/STATUS.md (plus package.json/lockfile)
**Data:** none (existing functions only) · **Config:** `SAMPLE_CONTENT_TYPES`, `SAMPLE_MAX_BYTES`, `SAMPLE_MAX_SECONDS`, and the sample count limit if config has one
**Allowed new dependencies:** `expo-file-system`, `expo-video` (and `expo-image-picker` if 11.5 has not added it)
**Manual steps:** the user signs in as a creator. Testing a real upload in the Simulator needs a video in its Photos (drag a file onto the Simulator).
**Stop and ask if:** iOS gives a content type that is not in `SAMPLE_CONTENT_TYPES` (for example HEVC in a container the backend rejects); the upload needs a header that the web uploader does not send.

**Acceptance:**
- A 30-second MOV from Photos uploads with moving progress, shows as pending, and plays in the app and on the website.
- A video over the size or length limit is refused before upload, with the limit in the message.
- Turning off the network in the middle of an upload shows Retry, and Retry finishes it.
- Delete removes it from the app and the website. Mobile checks from task-11.0.md pass.

**STATUS line:** `11.6 Samples in the app — pick or record, R2 upload with progress and retry, signed playback, delete`
**Out of scope:** trimming or compressing video, background upload after the app is closed.
