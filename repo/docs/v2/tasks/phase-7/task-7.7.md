# 7.7 Creator verification video

Decisions: task-7.1.md. The creator films their face saying a code they were just given, and an admin compares it with the samples. Approval adds a "Verified" badge. It does not gate creator approval (tech-stack.md section 10 holds that question).

## 7.7a Verification backend

**Goal:** a creator gets a code and uploads a short video, and an admin approves or rejects it.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4, 5 (`verifications`) and 6; convex/schema.ts, convex/lib/config.ts, convex/lib/r2.ts, convex/samples.ts and convex/sampleActions.ts (models for uploads and deletion), convex/samples.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `verifications`, `creatorProfiles.verifiedAt?`. `convex/lib/config.ts`: the four `VERIFICATION_*` values.
- `convex/verifications.ts`:
  - `start()` (creator with a profile): a random code of `VERIFICATION_CODE_LENGTH` digits. Refused while one is `submitted` or the creator is verified. Replaces an older unfinished row.
  - Internal `insertUpload` (own row, `started` or `pending`, code not expired; type in `SAMPLE_CONTENT_TYPES`; size and length limits): sets the key, file fields, `uploadStartedAt` and `pending`. Internal `submit`: `pending` to `submitted`.
  - Any replaced object is deleted now and again after its URL expires, as in `deliveries.insertPending`.
  - `getMine` (`null` unless a creator; no key), `listSubmitted` (`null` unless an admin; profile ID, display name, code, created time), and `review({ verificationId, decision, reason? })` (admin, `submitted` only; a reason is required to reject). Approval sets `verifiedAt`.
  - Internal `getForPlayback`: the row only for its creator or an admin.
- `convex/verificationActions.ts`: `createUploadUrl`, `confirmUpload` (HEAD and size check), `getPlaybackUrl`.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/verifications.ts, convex/verificationActions.ts, convex/verifications.test.ts, docs/v2/STATUS.md
**Data:** `verifications` (new), `creatorProfiles.verifiedAt?` (new)
**Config:** adds `VERIFICATION_CODE_LENGTH`, `VERIFICATION_CODE_TTL_MINUTES`, `VERIFICATION_MAX_BYTES`, `VERIFICATION_MAX_SECONDS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** face matching or any outside service seems needed

**Acceptance:**
- convex-test: a brand cannot start. An expired code, a wrong type, and an oversized or overlong file are rejected. `start` is refused while one is `submitted`.
- Approving sets `verifiedAt`. Rejecting without a reason fails; after a rejection the creator can start again.
- Another creator, a brand and a signed-out caller get nothing from `getForPlayback`. No query returns a key.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.7a Verification backend — code-based verification video upload, admin review, verifiedAt on the profile`

**Out of scope:** face matching, expiry of a verification, deleting reviewed videos, notifications.

## 7.7b Verification UI

**Goal:** creators verify from the samples page, admins review, and verified creators show a badge.

**Reads:** task-7.1.md decisions; brand.md (Colour, Voice); convex/verifications.ts, convex/verificationActions.ts, components/creator/SampleUploader.tsx (model; copy, do not edit), and the files below

**Build:**
- `components/creator/VerificationCard.tsx`: the steps, "Get my code", the code with its expiry time, a file input (`capture="user"`), progress, and the waiting, verified and rejected (with reason) states. It says only admins see the video. Rendered on the samples page.
- `components/video/SignedVideo.tsx`: also takes `verificationId`.
- `components/admin/VerificationList.tsx`: the video and the expected code, a link to the creator's public page, "Approve", and "Reject" with a reason. `AdminDashboard`: "Verification" under Creator Management, with an `ICON_PATHS` entry.
- `convex/creators.ts`: `publicFields` adds `verified` (boolean only). The creator page shows a "Verified creator" chip.

**Files:** components/creator/VerificationCard.tsx, app/creator/samples/page.tsx, components/video/SignedVideo.tsx, components/admin/VerificationList.tsx, components/admin/AdminDashboard.tsx, convex/creators.ts, app/creators/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** uses the `VERIFICATION_*` values
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator and an admin and films a short video
**Stop and ask if:** the badge seems needed on directory cards

**Acceptance:**
- A creator gets a code, uploads, and sees "Waiting for review". The admin plays the video, approves it, and the public page shows the chip.
- A rejection shows its reason and lets the creator start again.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.7b Verification UI — verification card, admin review list, "Verified creator" chip`

**Out of scope:** recording inside the page, the directory card badge.
