# Phase 5: Draft, posting, proof, payout

Goal of the phase: the full order loop closes, from draft to payout. See [roadmap](../../roadmap.md#phase-5-draft-posting-proof-payout-l).

Decisions behind this phase (read once; each spec repeats what it needs):

- **One spec per task, no subtasks.** Each task ticks its own line in `docs/v2/STATUS.md`. Order: 5.1 to 5.7 in sequence, one per session. 5.8 and 5.9 need only Phase 4 and can run any time after 5.1.
- **Docs are already updated.** tech-stack.md sections 4, 5, 6, 7 and 10 already describe the Phase 5 config names, tables, keys and timer rule as "planned (5.x)". Tasks build to them and do not edit tech-stack.md.
- **Where the code goes.** Video: `convex/deliveries.ts` (queries, mutations, internal functions) and `convex/deliveryActions.ts` (R2 actions), shown by `components/orders/DeliveryPanel.tsx`. Post proof: `convex/posts.ts` (queries, mutations and its R2 actions in one file), shown by `components/orders/PostPanel.tsx`. Both panels take `orderId`, `status`, `orderType` and `viewer` and are rendered on both order pages, like `ShipmentPanel`.
- **Checks live in mutations.** Actions that call R2 cannot run in convex-test, so every rule (role, owner, status, sizes, counts, key prefixes) is checked in an internal mutation the action calls. Tests call those mutations directly; actions only sign, HEAD and pass on.
- **Previews.** `previewKey` equals `originalKey` until 7.4 (watermarked previews). The brand streams with the same player as samples.
- **One pending delivery per order.** A new upload replaces the older `pending` row; `version` counts only `ready` rows.
- **Disputes.** 5.2 builds the `disputes` table and opens disputes, saving `fromStatus` so 6.3 can send the order back. Nothing in Phase 5 closes a dispute.
- **Timers.** Every automatic brand decision uses `orders.autoApproveAt` and waits `AUTO_APPROVE_DAYS` (5.7). Handlers recheck status and time, so a dispute or an earlier brand decision makes them do nothing; no scheduled IDs are stored. Reminders on days 3 and 6 are in-app notices until notifications (7.3).
- **Live period.** `liveUntil` = `postedAt` + `STAY_UP_DAYS`, set when the post is confirmed, so a slow confirmation never stretches the creator's stay-up time.
- **Open questions, not built:** a brand rejecting a post at `posted`, and what happens when insights never arrive (tech-stack.md section 10). Stop and ask if a task seems to need either.

## 5.1 Draft upload (original and preview keys)

**Goal:** a creator with an `in_progress` order uploads the draft (`post_on_page`, `both`) or the final video (`deliver_to_brand`) to R2, and the order moves to `draft_submitted` or `delivered` with version 1 recorded.

**Reads:** this file's decisions; tech-stack.md sections 4, 5 (`deliveries`), 6 (Storage) and 7 (`in_progress` rows); convex/sampleActions.ts and convex/samples.ts (`createUploadUrl`, `confirmUpload`, `insertPending`, `remove`; model for the upload flow), convex/lib/r2.ts, convex/orderMachine.ts, convex/lib/roles.ts, convex/orders.test.ts (model for tests), components/creator/SampleUploader.tsx (model for `readDuration`, `putFile` and progress; copy, do not import or edit)

**Build:**
- `convex/schema.ts`: `deliveries` as in section 5, `status` a `v.union`, index `by_order`.
- `convex/lib/config.ts`: add `DELIVERY_MAX_BYTES` (300 MB), `DELIVERY_MAX_SECONDS` (180), `ORDER_TEXT_MAX_CHARS` (1000).
- `convex/deliveries.ts`:
  - internal `insertPending({ orderId, contentType, sizeBytes, durationSeconds, notes? })`: `requireRole(ctx, ["creator"])`, the caller's own order, status `in_progress`. Type in `SAMPLE_CONTENT_TYPES`, whole positive size up to `DELIVERY_MAX_BYTES`, duration up to `DELIVERY_MAX_SECONDS`, trimmed notes up to `ORDER_TEXT_MAX_CHARS` (empty means none). Deletes an older `pending` row for the order and schedules `internal.sampleActions.deleteStoredObject` for its key now and at its upload expiry (pattern: `samples.remove`). Inserts with `version` = ready rows + 1, then patches `originalKey` and `previewKey` to `orders/<orderId>/<deliveryId>/original.<ext>`. Returns `{ deliveryId, key }`.
  - internal `getOwnedPending({ deliveryId })` and `submit({ deliveryId })`: same owner check; `submit` requires `pending` and the order still `in_progress`, sets `ready`, then `transition` to `draft_submitted` (`post_on_page`, `both`) or `delivered` (`deliver_to_brand`) as `creator`.
  - `listForOrder({ orderId: v.string() })` query: `null` unless the caller is the order's brand or creator (malformed ID too). Returns `{ versions }`, newest first, `ready` rows only: `_id`, `version`, `notes`, `sizeBytes`, `durationSeconds`, `createdAt`. No keys.
- `convex/deliveryActions.ts`: `createUploadUrl` (calls `insertPending`, then `presignPut`) and `confirmUpload` (HEAD like samples: 404 and size mismatch get the same messages, then `submit`).
- `components/orders/DeliveryPanel.tsx`: creator at `in_progress`: file picker with client checks, optional note with a character counter, progress bar, "Send draft" or "Send video" by order type, pending state, server errors. Below it, the version list ("Version 1 · <date> · <note>"). Brand view comes in 5.2.
- `components/creator/CreatorOrderView.tsx`: render `DeliveryPanel` from `in_progress` on.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/deliveries.ts, convex/deliveryActions.ts, convex/deliveries.test.ts, components/orders/DeliveryPanel.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** `deliveries` (new), index `by_order`. Writes `orders`, `orderEvents` through `transition`.
**Config:** adds `DELIVERY_MAX_BYTES`, `DELIVERY_MAX_SECONDS`, `ORDER_TEXT_MAX_CHARS`; uses `SAMPLE_CONTENT_TYPES`, `UPLOAD_URL_TTL_SECONDS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** the bucket's CORS rule rejects the upload from the order page, a transcoder or a second file for the preview seems needed, or the work goes past 300 changed lines

**Acceptance:**
- convex-test (`convex/deliveries.test.ts`), calling the internal functions:
  - `insertPending` works for the order's creator at `in_progress`; it is rejected for a brand, another creator, a `paid_in_escrow` order, a 301 MB size, a 181-second duration and a 1001-character note.
  - A second `insertPending` leaves one `pending` row for the order, and its key is `orders/<orderId>/<deliveryId>/original.mp4` with `previewKey` equal.
  - `submit` moves a `post_on_page` order to `draft_submitted` and a `deliver_to_brand` order to `delivered`, with version 1 and an `orderEvents` row by `creator`.
  - `listForOrder` returns `null` for an unrelated brand and a malformed ID, leaves out `pending` rows and has no key fields.
- In the browser: a creator uploads a short MP4 on an `in_progress` order, sees progress, then "Version 1" and the status "Draft sent for review".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.1 Draft upload (original and preview keys) — deliveries table, one pending upload per order, presigned PUT and HEAD-checked submit, DeliveryPanel uploader on the creator order page`
**Out of scope:** playback and the brand view (5.2), uploads from `revision_requested` (5.3), auto-approve timers (5.7), watermarked previews (7.4), a cron for abandoned pending deliveries.
