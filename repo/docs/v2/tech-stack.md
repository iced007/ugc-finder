# Tech stack

Agents: read only the section a task names. Section headings are stable; specs link to them by name.

Status markers: **built** = exists in the repo; **planned** = described here, not built yet.

## 1. Stack

| Layer | Choice | Version in repo | Notes |
| --- | --- | --- | --- |
| Framework | Next.js, App Router | 16.4.6 | Uses `proxy.ts`, not `middleware.ts`. `cacheComponents` and `partialPrefetching` are on in `next.config.ts` |
| UI runtime | React | 19.3.0 | |
| Language | TypeScript, strict | ^5 | |
| Styling | Tailwind CSS | 4.3.3 | Tokens in `app/globals.css` (`@theme`); rules in `docs/v2/brand.md` |
| Backend and DB | Convex | ^1.50.0 | Database, server functions, scheduled functions, realtime |
| Auth | Clerk (`@clerk/nextjs`) + Convex JWT; Convex Auth v2 until C.7 | planned (auth phase C) / ^2.1.0 | Plan: `docs/v2/tasks/auth-clerk.md`. Docs: https://clerk.com/docs/nextjs/getting-started/quickstart and https://docs.convex.dev/auth/clerk. Convex Auth v2 (Email + Password, Google, legacy Username + Password) stays only until C.7 |
| Email | Resend via `@convex-dev/resend` | planned removal (C.7a) | Auth emails only, for Convex Auth. Clerk sends its own auth email |
| Form validation | Zod | ^4.6.7 | Forms only; Convex functions use Convex validators |
| Tests | Vitest + convex-test | ^4.1.12 / ^0.0.75 | `npm test`; `edge-runtime` environment (`@edge-runtime/vm`). Vitest 5 needs `@types/node` 22+ |
| Video storage | Cloudflare R2 | planned (Phase 2) | Private bucket, presigned URLs via `aws4fetch` |
| Social APIs | Meta Graph API v27.0 (Facebook Login for Business for Instagram and Pages) | planned (Phase 9) | `fetch` only; see social-integration.md |
| Payments | SSLCommerz **sandbox** hosted payment page, v4 API | planned (P.1 to P.4) | Brand checkout (the escrow hold) only. Host `https://sandbox-gw.sslcommerz.com`, no live host, no sandbox/live switch. Plain `fetch` from Convex actions and HTTP actions, no SDK. Credentials `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` in Convex env only. Everything after the hold stays the simulated ledger. Plan: `docs/v2/tasks/payments-sslcommerz.md` |
| Mobile | Expo + Expo Router, `@clerk/expo`, `convex/react-clerk` | planned (Phase 11) | iOS only, creators only. Lives in `apps/mobile`. |
| Hosting | Netlify (frontend), Convex cloud (backend) | | `netlify.toml` runs `cd packages/backend && npx convex deploy --cmd 'npm run build -w @jora/web' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL` |

Not included on purpose: a separate backend (Convex covers it), live payment processing (checkout uses the SSLCommerz sandbox only).

## 2. Repo layout and conventions

- No `src/` folder. Import alias `@/*` points to the repo root.
- `app/`: routes. `components/<area>/`: UI by area (`auth`, `landing`, `creator`, `brand`, `dashboard`, `ui`).
- `convex/`: functions, one file per table or feature. `convex/lib/`: shared server helpers.
- `convex/lib/validation.ts` and `convex/lib/config.ts` are plain TypeScript with no Convex imports, so the browser can import them too.
- `lib/`: frontend-only helpers. `lib/validation/<form>.ts` holds Zod schemas built from the constants in `convex/lib/`.
- Scripts: `npm run dev`, `npm run typecheck` (`tsc --noEmit`), `npm run lint`, `npm run format`. No test runner yet (one is planned for Phase 4).
- Money is integer taka everywhere. Field names stay as in the data model (for example `pricePerVideo`).
- **Planned (11.1): monorepo layout.** npm workspaces, no Turborepo:
  - `apps/web`: the Next.js app, package `@jora/web`.
  - `apps/mobile`: the Expo iOS app for creators, package `@jora/mobile`.
  - `packages/backend/convex`: the Convex functions and their tests, package `@jora/backend`.
  - Root scripts (`dev`, `typecheck`, `lint`, `test`) run every workspace.

## 3. Auth and roles

- **built (phase A, being replaced)** Convex Auth v2: Email + Password and Google sign-up and sign-in, legacy Username + Password sign-in for old accounts. It stays until C.7; new work does not build on it.
- **planned (auth phase C, `docs/v2/tasks/auth-clerk.md`)** Clerk does sign-up, sign-in, sessions, email checks, password resets and Google sign-in. Convex checks Clerk's JWT through `convex/auth.config.ts` (issuer `CLERK_JWT_ISSUER_DOMAIN`, `applicationID: "convex"`). `users` stays the source of truth for `role`, `username` and every app field.
- **planned** A Clerk webhook (`user.created`, `user.updated`, `user.deleted`), checked with `svix` on a Convex HTTP route, links each Clerk user to a `users` row through `users.clerkId`. A new Clerk user gets a new row with no role and no username. Old accounts are test accounts: they are cleared (C.6), not imported.
- **planned** `convex/lib/auth.ts` exports `getAuthUserId(ctx)` with the Convex Auth signature, built on `ctx.auth.getUserIdentity()` and `by_clerkId`. Until C.7a it falls back to Convex Auth's `getAuthUserId`.
- **planned** `/signin` and `/signup` render Clerk's `<SignIn />` and `<SignUp />` (`routing="hash"`) with a brand `appearance`. Email is checked by code, not a link. Clerk links a Google account and an email account with the same verified email. Clerk sends auth email; Resend is removed in C.7a.
- **planned** The username stays an app handle on `users.username`, picked on `/onboarding` before the role. It is not a Clerk identifier. `users.signedUpWith` and the A.9 email lock go away: Clerk owns the email.
- **planned** Next.js keys `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`; Convex env `CLERK_JWT_ISSUER_DOMAIN`, `CLERK_WEBHOOK_SECRET` and `CLERK_SECRET_KEY`. A Clerk development instance until C.8.
- **planned (A.7)** `users.profileStatus` (`incomplete`, `pending_review`, `complete`) drives a small site-wide badge: blinking "Complete your profile", or steady "Please wait to be verified" while a creator waits for admin approval.
- **built** `users.role` is `creator`, `brand` or `admin`. The user picks `creator` or `brand` once on `/onboarding` after first sign-in. `admin` is set by hand in the Convex dashboard.
- **built** `proxy.ts` sends signed-out users away from `/dashboard`, `/onboarding`, `/brand`, `/creator`, `/admin` (and sub-paths) and sends signed-in users away from `/signin` and `/signup`. It only controls which pages people see.
- **built** The real protection is inside Convex, using `convex/lib/roles.ts`:
  - `requireUser(ctx)` and `requireRole(ctx, allowed)` throw. Use them in every mutation and action.
  - Queries that read a user's own data return `null` for a signed-out or wrong-role caller instead of throwing, so the UI shows an empty state rather than crashing (see bug B.3). They still check the role before reading.
  - A query with no role check is allowed only if its doc comment starts with `Public:` and it returns public fields only (approved creators, never user IDs or private keys).
- Pages that need the user on the server read `api.users.me` with `convexAuthNextjsAccessToken()` (from `lib/convexAuth.tsx`; planned C.3: same name, built on Clerk's token) and `fetchQuery`. Queries only on GET; no mutations during render.

## 4. Config module

Every business number lives in one place, never inline.

| File | Holds | Status |
| --- | --- | --- |
| `lib/config.ts` | `APP_NAME` (UI text only) | built |
| `convex/lib/validation.ts` | `CATEGORIES`, `PLATFORMS`, `assertHttpsUrl`, `assertNonNegativeInt` | built |
| `convex/lib/config.ts` | All limits, timers and money rules below | built |

| Name | Value | Used from |
| --- | --- | --- |
| `PRICE_MIN_TAKA` / `PRICE_MAX_TAKA` | 500 / 100000 | Phase 1 |
| `MAX_SOCIAL_ACCOUNTS` | 4 | Phase 1 |
| `SAMPLE_MAX_BYTES` | 100 MB | Phase 2 |
| `SAMPLE_MAX_SECONDS` | 90 | Phase 2 |
| `SAMPLE_CONTENT_TYPES` | `video/mp4`, `video/quicktime` | Phase 2 |
| `MAX_SAMPLES_PER_CREATOR` | 6 | Phase 2 |
| `UPLOAD_URL_TTL_SECONDS` / `PLAYBACK_URL_TTL_SECONDS` | 600 / 300 | Phase 2 |
| `SAMPLE_PENDING_MAX_AGE_SECONDS` | 3600 (more than `UPLOAD_URL_TTL_SECONDS`) | Phase 2 |
| `SAMPLE_CLEANUP_INTERVAL_MINUTES` / `SAMPLE_CLEANUP_BATCH_SIZE` | 60 / 50 | Phase 2 |
| `DELIVERY_PENDING_MAX_AGE_SECONDS` | 3600 (more than `UPLOAD_URL_TTL_SECONDS`) | QA.7b |
| `DELIVERY_CLEANUP_INTERVAL_MINUTES` / `DELIVERY_CLEANUP_BATCH_SIZE` | 60 / 50 | QA.7b |
| `DIRECTORY_PAGE_SIZE` / `DIRECTORY_SCAN_LIMIT` | 12 / 500 | Phase 2 |
| `BRIEF_TITLE_MAX_CHARS` / `BRIEF_TEXT_MAX_CHARS` | 80 / 2000 | Phase 3 |
| `MAX_REFERENCE_LINKS` | 5 | Phase 3 |
| `BRIEF_MIN_LEAD_DAYS` / `BRIEF_MAX_LEAD_DAYS` | 3 / 60 | Phase 3 |
| `DECLARED_VALUE_MAX_TAKA` | 50000 | Phase 3 |
| `ACCEPT_WINDOW_HOURS` | 24 | Phase 4; B.14 |
| `OFFER_REPLY_HOURS` / `OFFER_MAX_COUNTERS` / `PAY_WINDOW_HOURS` | 24 / 3 (per side) / 24 | planned, NP.2 (`docs/v2/tasks/brief-price.md`) |
| `AUTO_APPROVE_DAYS` | 2 (48 hours; reminders at about 24 and 40 hours) | Phase 5; planned value, Flow 01 (F.2) |
| `MAX_FREE_REVISIONS` | 1 | Phase 5; planned value, Flow 01 (F.2) |
| `PLATFORM_FEE_PERCENT` | 20 | Phase 3 |
| `UPFRONT_PERCENT` | 50 | Phase 4 |
| `STAY_UP_DAYS` | 14 | Phase 5 |
| `DRAFT_DAYS_MIN` / `DRAFT_DAYS_MAX` | 1 / 30 (range for `briefs.draftDays`) | planned, Timers 01 (T.1) |
| `DRAFT_DAYS_DEFAULT` | 7 (draft days for a brief saved without `draftDays`) | planned, Timers 01 (T.1) |
| `REVISION_DUE_HOURS` | 20 (from `revision_requested` to the new version) | planned, Timers 01 (T.3) |
| `POST_DUE_HOURS` | 25 (from `draft_approved` to the post link; no extensions) | planned, Timers 01 (T.3) |
| `EXTENSION_CHOICES_HOURS` | `[12, 24, 48, 72]` (extra time a creator may ask for and a brand may give; no cap on how many) | planned, Timers 01 (T.4) |
| `EXTENSION_NOTE_MAX` | 300 (characters in a creator's request note) | planned, Timers 01 (T.4) |
| `SHIPMENT_TEXT_MAX_CHARS` | 60 | Phase 4 |
| `RECEIPT_GRACE_HOURS` | 24 | Phase 4 |
| `USERNAME_MIN_CHARS` / `USERNAME_MAX_CHARS` | 3 / 30 (letters, digits, `_`; stored lowercase) | Auth phase A |
| `BUSINESS_NAME_MIN_CHARS` / `BUSINESS_NAME_MAX_CHARS` | 2 / 80 | Profiles (BP.1) |
| `DISPLAY_NAME_MIN_CHARS` / `DISPLAY_NAME_MAX_CHARS` | 2 / 80 | Profiles (BP.1) |
| `BIO_MAX_CHARS` | 1000 | Profiles (BP.1) |
| `SHIPPING_ADDRESS_MAX_CHARS` | 300 | Profiles (BP.5) |
| `PROFILE_IMAGE_MAX_BYTES` | 1 MB (types from `PROOF_CONTENT_TYPES`; brand logos and creator photos) | Profiles (BP.7) |
| `DELIVERY_MAX_BYTES` / `DELIVERY_MAX_SECONDS` | 300 MB / 180 (types from `SAMPLE_CONTENT_TYPES`) | Phase 5 (5.1) |
| `ORDER_TEXT_MAX_CHARS` | 1000 (delivery notes, revision feedback, dispute reasons, order notes) | Phase 5 (5.1) |
| `PROOF_CONTENT_TYPES` | `image/jpeg`, `image/png`, `image/webp` | Phase 5 (5.4) |
| `PROOF_MAX_BYTES` / `MAX_PROOF_IMAGES` | 5 MB / 3 per submission | Phase 5 (5.4) |
| `AUTO_APPROVE_REMINDER_DAYS` | `[1, 40 / 24]` (days after a draft or delivered video is sent; `draft_submitted` and `delivered` only) | Phase 5 (5.7); planned value, Flow 01 (F.2) |
| `MAX_NOTES_PER_ORDER` | 200 | Phase 5 (5.9) |
| `ADMIN_PAGE_SIZE` | 20 (rows per page in admin lists) | Phase 6 (6.1) |
| `LEDGER_RANGE_DAYS` | `[7, 30]` (ledger totals ranges; "All time" is the default) | Phase 6 (6.2) |
| `SEED_USERNAME_PREFIX` / `SEED_SAMPLE_COUNT` | `demo_` / 6 (objects `samples/seed/1.mp4` to `6.mp4`) | planned, Phase 7 (7.1a) |
| `NOTIFICATION_LIST_SIZE` / `NOTIFICATION_UNREAD_CAP` | 20 / 9 (more shows as "9+") | planned, Phase 7 (7.3a) |
| `REMINDER_CRON_MINUTES` / `REMINDER_BATCH_SIZE` | 60 / 100 | planned, Phase 7 (7.3b) |
| `PREVIEW_MAX_HEIGHT` / `PREVIEW_VIDEO_BITRATE` / `PREVIEW_AUDIO_BITRATE` | 480 pixels / 800000 / 64000 bits per second | planned, Phase 7 (7.4a) |
| `PREVIEW_CONTENT_TYPES` / `PREVIEW_MAX_BYTES` | `video/mp4`, `video/webm` / 40 MB | planned, Phase 7 (7.4a) |
| `RATING_MIN` / `RATING_MAX` | 1 / 5 | planned, Phase 7 (7.5a) |
| `TRACK_RECORD_MIN_ORDERS` | 3 (rates stay hidden below this) | planned, Phase 7 (7.5a) |
| `TRUST_TIERS` | `[{ minFinished: 0, maxItemValue: 2000 }, { minFinished: 3, maxItemValue: 10000 }, { minFinished: 10, maxItemValue: 50000 }]` | planned, Phase 7 (7.6a) |
| `DEPOSIT_PERCENT` | 20 (of the declared value, `return_required` only) | planned, Phase 7 (7.6b) |
| `VERIFICATION_CODE_LENGTH` / `VERIFICATION_CODE_TTL_MINUTES` | 6 / 60 | planned, Phase 7 (7.7a) |
| `VERIFICATION_MAX_BYTES` / `VERIFICATION_MAX_SECONDS` | 50 MB / 30 | planned, Phase 7 (7.7a) |
| `TERMS_VERSION` | `"draft-1"` | planned, Phase 7 (7.8a) |
| `CONNECTABLE_PLATFORMS` | `instagram`, `facebook` | planned, Phase 9 (9.2) |
| `META_GRAPH_VERSION` | `v27.0` | planned, Phase 9 (9.2) |
| `SOCIAL_CONNECT_ERROR_CODES` | `denied`, `expired`, `ineligible`, `missing_permissions`, `already_connected`, `different_account`, `no_pages`, `not_available`, `failed` | planned, Phase 9 (9.2) |
| `SOCIAL_AUTH_SESSION_TTL_MINUTES` | 10 | planned, Phase 9 (9.2) |
| `MAX_CONNECTIONS_PER_PLATFORM` | 1 | planned, Phase 9 (9.2) |
| `SOCIAL_SYNC_CRON_MINUTES` / `SOCIAL_SYNC_BATCH_SIZE` | 30 / 10 | planned, Phase 9 (9.2) |
| `SOCIAL_SYNC_LEASE_MINUTES` / `SOCIAL_SYNC_INTERVAL_HOURS` | 30 / 24 | planned, Phase 9 (9.2) |
| `SOCIAL_RETRY_BACKOFF_MINUTES` | `[60, 240, 720, 1440]` | planned, Phase 9 (9.2) |
| `SOCIAL_MAX_FAILURES` | 7 | planned, Phase 9 (9.2) |
| `SOCIAL_MANUAL_REFRESH_COOLDOWN_MINUTES` | 60 | planned, Phase 9 (9.2) |
| `SOCIAL_MEDIA_FETCH_LIMIT` | 25 | planned, Phase 9 (9.2) |
| `SOCIAL_METRIC_WINDOW_DAYS` / `SOCIAL_METRIC_SAMPLE_SIZE` | 90 / 12 | planned, Phase 9 (9.2) |
| `SOCIAL_MIN_MEDIA_AGE_HOURS` / `SOCIAL_MIN_SAMPLE_ITEMS` | 48 / 3 | planned, Phase 9 (9.2) |
| `SOCIAL_PUBLIC_MEDIA_COUNT` | 6 | planned, Phase 9 (9.2) |
| `SOCIAL_STALE_AFTER_HOURS` | 72 | planned, Phase 9 (9.2) |
| `SOCIAL_HIDE_AFTER_DAYS` / `SOCIAL_PURGE_AFTER_DAYS` | 30 / 90 | planned, Phase 9 (9.2) |
| `CAMPAIGN_PRICE_MIN_TAKA` / `CAMPAIGN_PRICE_MAX_TAKA` | 500 / 100000 (fixed price, bonus and max price each) | planned, Phase 10 (10.1) |
| `CAMPAIGN_PAY_DAYS_MIN` / `CAMPAIGN_PAY_DAYS_MAX` | 7 / 60 | planned, Phase 10 (10.1) |
| `CAMPAIGN_MIN_SLOTS` | 3 (fewest applications a new campaign takes) | Fixes 02 (F.1) |
| `CAMPAIGN_MAX_SLOTS` | 20 (creators per campaign) | planned, Phase 10 (10.1) |
| `CAMPAIGN_VIEW_TARGET_MIN` / `CAMPAIGN_VIEW_TARGET_MAX` | 1000 / 10000000 | planned, Phase 10 (10.1) |
| `CAMPAIGN_RATE_PER_1K_MIN_TAKA` / `CAMPAIGN_RATE_PER_1K_MAX_TAKA` | 10 / 1000 | planned, Phase 10 (10.1) |
| `CAMPAIGN_PAGE_SIZE` | 12 (open campaigns per page for creators) | planned, Phase 10 (10.4) |
| `MAX_APPLICATIONS_PER_DAY` / `APPLICATION_PITCH_MAX_CHARS` | 10 / 500 | planned, Phase 10 (10.4) |
| `CAMPAIGN_SYNC_INTERVAL_HOURS` / `CAMPAIGN_SYNC_BATCH_SIZE` / `CAMPAIGN_SYNC_CRON_MINUTES` | 24 / 25 / 30 | planned, Phase 10 (10.8) |
| `CAMPAIGN_REMOVAL_CONFIRM_CHECKS` / `CAMPAIGN_MISSING_RECHECK_MINUTES` | 2 / 60 (missing on this many checks in a row, this far apart, means removed) | planned, Phase 10 (10.8) |
| `CAMPAIGN_REAUTH_GRACE_DAYS` | 7 (a broken connection for this long counts as a removal) | planned, Phase 10 (10.8) |
| `CAMPAIGN_AFTERCARE_DAYS` / `CAMPAIGN_AFTERCARE_INTERVAL_DAYS` | 90 / 7 | planned, Phase 10 (10.9) |
| `WITHDRAW_MIN_TAKA` | 1000 (wallet balance needed to withdraw) | planned, Phase 10 (10.10) |
| `PAYOUT_DUE_DAYS` | 7 (days an admin has to pay a requested withdrawal; older requests are flagged) | planned, Payouts (W.1) |
| `PAYOUT_NOTE_MAX` | 300 (characters in an admin's reject note) | planned, Payouts (W.1) |
| `RANK_THRESHOLDS` | `[10, 20, 40, 80, 160]` (completed orders for ranks 1 to 5; under 10 is "New") | planned, Phase 10 (10.12) |
| `CAMPAIGN_SUGGESTION_COUNT` / `CAMPAIGN_SUGGESTION_SCAN_LIMIT` | 6 / 500 (top matches shown per campaign; profiles scanned) | planned, Phase 10 (10.14) |

Values are starting guesses. Fee, upfront percent and stay-up days need testing with real users.

## 5. Data model

All IDs are Convex IDs. Money fields are integer taka. Timestamps are milliseconds since epoch.

| Table | Fields | Indexes | Status |
| --- | --- | --- | --- |
| `users` | `role?` (`creator`, `brand`, `admin`), `username?`, `email?`, `name?`, `signedUpWith?` (`google`; removed in C.7a), `clerkId?` (planned, C.1) | `by_username`, `by_clerkId` (planned, C.1) | `role?` and `username?` built. Planned (C.1): `clerkId` links the row to its Clerk user; the Clerk webhook copies `email` only when Clerk marks it verified, and `name`. A.9: `signedUpWith` is set on Google sign-up (existing accounts backfilled by `markGoogleSignups`) and locks the email. Planned (A.1): `email?`, `name?`, `by_username`. `username` is unique and lowercase for new accounts (set after email validation or on `/onboarding`). `email` is copied from the email component after email sign-up, or from Google only when Google marks it verified. `name` comes from Google only. Planned (6.1): index `by_role` for the admin user list |
| `creatorProfiles` | `userId`, `displayName`, `bio`, `categories[]`, `pricePerVideo`, `socialAccounts[]` (`platform`, `pageUrl`, `followerCount`, `avgViews`; at least one, each platform once, link on its platform), `approvedByAdmin`, `contactPhone?`, `shippingAddress?`, `payoutMethod?` (`bkash`, `nagad`, `rocket`), `payoutNumber?` (set by `wallet.setPayout`; the wallet returns it masked), `photoKey?` (R2, BP.8; not private, but served only through signed URLs) (private: only the owner's `getMine`, admin queries, and `shipments.getForOrder` for that order's brand from accept to receipt) | `by_user` | built. Phase 2 adds `by_approved` and a search index on `displayName` |
| `brandProfiles` | `userId`, `businessName`, `category`, `facebookPageUrl?`, `instagramUrl?`, `tiktokUrl?`, `youtubeUrl?` (at least one link; each on its platform), `brandEmail?`, `contactPhone?` (private: only the owner's `getMine` and admin queries), `logoKey?` (R2, BP.7) | `by_user` | built |
| `sampleVideos` | `creatorId` (users), `title?`, `key`, `contentType`, `sizeBytes`, `durationSeconds`, `status` (`pending`, `ready`), `reviewStatus?` (`pending`, `approved`, `declined`; missing means approved), `createdAt` | `by_creator`, `by_status_and_createdAt`, `by_review` | planned, Phase 2 |
| `briefs` | `brandId`, `title`, `product`, `goals`, `tone`, `requirements`, `referenceLinks[]`, `deadline`, `templateId?`, `productType` (`none`, `reimbursed`, `keep`, `return_required`), `declaredValue?`, `draftDays?` (planned, T.1: days for the first draft, `DRAFT_DAYS_MIN` to `DRAFT_DAYS_MAX`; none means `DRAFT_DAYS_DEFAULT`), `price?` (planned, NP.1: the brand's starting offer in whole taka, `PRICE_MIN_TAKA` to `PRICE_MAX_TAKA`; none means the creator's `pricePerVideo`; not used by campaigns) | `by_brand` | built |
| `orders` | `briefId`, `brandId`, `creatorId`, `orderType`, `price`, `platformFee`, `status`, `acceptDeadline?`, `deliveryDeadline?`, `autoApproveAt?`, `revisionsUsed`, `stepDueAt?` and `stepOverdue?` (planned, T.3: when the current revision or post step is due, and true once both sides were warned), `extensionRequest?` (planned, T.4: the creator's open request, `{ hours, note?, forStatus, requestedAt }`), planned NP.2 price offers: `offerBy?` (`brand`, `creator`: who made the current offer), `offerExpiresAt?`, `brandCounters?`, `creatorCounters?` (missing means 0), `agreedAt?`, `payDeadline?` | `by_brand`, `by_creator`, `by_status`, `by_brief` | built |
| `orderEvents` | `orderId`, `from`, `to` (order statuses), `actor` (`brand`, `creator`, `admin`, `system`), `createdAt` | `by_order`, `by_actor` | built. Planned (6.4): `by_actor` for the admin activity log |
| `shipments` | `orderId`, `courier` (`pathao`, `steadfast`, `redx`), `trackingNumber`, `recipientPhone?` (Pathao only), `trackingLink?` (Steadfast only), `stage` (`picked_up`, `in_transit`, `out_for_delivery`, `delivered`), `stages[]` (`stage`, `at`), `shippedAt`, `autoReceiveAt?`, `problemReportedAt?`, `receivedAt?` | `by_order` | built |
| `ledgerEntries` | `orderId`, `type` (`hold`, `release`, `fee`, `refund`), `amount` (whole taka), `createdAt` | `by_order`, `by_type` | built. Planned (6.2): `by_type` for the admin ledger view |
| `payments` | `orderId`, `brandId` (users), `tranId`, `amount` (whole taka), `status` (`pending`, `paid`, `failed`, `cancelled`, `review`, `needs_refund`), `valId?`, `bankTranId?`, `riskLevel?`, `createdAt`, `updatedAt` | `by_tranId`, `by_order` | planned (P.1). One row per SSLCommerz sandbox checkout session. `tranId` is `J` plus 24 hex characters and unique. Only a validation API result can make it `paid`; a validated payment wins over an earlier `failed` or `cancelled` mark. `review` when `risk_level` is `1`; `needs_refund` when the order is no longer `awaiting_payment` (refunded by hand in the SSLCommerz panel) |
| `deliveries` | `orderId`, `originalKey`, `previewKey`, `version`, `contentType`, `sizeBytes`, `durationSeconds`, `status` (`pending`, `ready`), `notes?`, `createdAt` | `by_order`, `by_status_and_createdAt` | planned (5.1). At most one `pending` row per order; a new upload replaces it. `version` counts `ready` rows |
| `revisions` | `orderId`, `deliveryId`, `feedback`, `createdAt` | `by_order` | planned (5.3) |
| `posts` | `orderId`, `platform` (`PLATFORMS`, `v.union`), `postUrl`, `postedAt`, `proofKeys[]`, `liveUntil?`, `status` (`live`, `removed_early`, `completed`), `brandConfirmedAt?`, `insightsKeys?`, `insightsAt?`, `removalKeys?`, `removedAt?`, `removalReason?`, `removalStatus?` (`pending`, `approved`, `rejected`), `removalRejectReason?`, `removalReviewedAt?` | `by_order`, `by_removalStatus` | planned (5.4; 5.5 fills the insights and removal fields; 5.10 adds the removal review fields. `removedAt` is when the brand reported it). `liveUntil` = `postedAt` + `STAY_UP_DAYS`, set when the post is confirmed |
| `messages` | `orderId`, `senderId`, `body`, `createdAt` | `by_order` | planned (5.9) |
| `disputes` | `orderId`, `openedBy` (users), `fromStatus` (order status), `reason`, `status` (`open`, `resolved`), `resolution?`, `createdAt` | `by_order`, `by_status` | built (5.2 opens). Planned (6.3): an admin resolves it and `resolution` holds the admin's note. The outcome and amounts are not copied here: the `orderEvents` row and ledger entries written with it record them |

| `notifications` | `userId`, `kind` (`order_status`, `note`, `decision_reminder`, `profile_approved`, `sample_reviewed`; planned Timers 01: `step_overdue` (T.3), `extension_requested` and `extension_answered` with `outcome` (T.4); planned Payouts: `payout` with `outcome` `paid` or `rejected`, sent to the creator (W.1); `application_rejected` with `campaignId`, sent to the creator (QA.4)), `orderId?`, `campaignId?`, `status?` (order status), `actor?` (as in `orderEvents`), `day?`, `autoApproveAt?`, `outcome?` (`approved`, `declined`; planned W.1: `paid`, `rejected`), `readAt?`, `createdAt` | `by_user`, `by_user_and_readAt`, `by_order_and_kind` | planned (7.3a) |
| `ratings` | `orderId`, `brandId`, `creatorId` (users), `stars`, `comment?`, `createdAt` | `by_order`, `by_creator` | planned (7.5a). One per order |
| `deposits` | `orderId`, `brandId`, `creatorId` (users), `amount` (whole taka), `status` (`held`, `return_due`, `released`, `forfeited`), `reportedAt?`, `adminNote?`, `createdAt`, `closedAt?` | `by_order`, `by_status` | planned (7.6b). Simulated, and separate from `ledgerEntries` |
| `verifications` | `creatorId` (users), `code`, `codeExpiresAt`, `status` (`started`, `pending`, `submitted`, `approved`, `rejected`), `key?`, `contentType?`, `sizeBytes?`, `durationSeconds?`, `uploadStartedAt?`, `rejectReason?`, `createdAt`, `reviewedAt?` | `by_creator`, `by_status` | planned (7.7a) |
| `campaigns` | `brandId`, `briefId`, `title`, `platforms[]` (`instagram`, `facebook`), `slots`, `defaultPayModel` (`fixed_bonus`, `pay_per_view`), `defaultTerms` (`campaignTerms`, below), `applyBy`, `status` (`open`, `closed`, `cancelled`), `createdAt` | `by_brand`, `by_status_and_applyBy` | planned (10.1) |
| `applications` | `campaignId`, `creatorId` (users), `pitch`, `sampleId?`, `status` (`applied`, `accepted`, `rejected`, `withdrawn`), `rejectNote?`, `orderId?`, `createdAt` | `by_campaign`, `by_creator`, `by_campaign_and_creator` | planned (10.4) |
| `withdrawals` | `creatorId` (users), `amount` (whole taka), `status` (`paid`; planned W.1: `requested`, `paid`, `rejected`, existing rows stay `paid`), `createdAt`, `payoutMethod?`, `payoutNumber?` (a copy at withdrawal time, BP.6; missing on older rows); planned W.1: `paidAt?`, `paidBy?` (admin user), `reference?` (bKash, Nagad or Rocket transaction ID, 4 to 40 letters and digits, stored upper-case, W.4), `rejectedAt?`, `rejectNote?` (up to `PAYOUT_NOTE_MAX` characters) | `by_creator`; planned W.1: `by_status`; W.4: `by_reference` | planned (10.10). From W.1 a row is a request an admin pays by hand, then marks `paid` or `rejected`; the app moves no money |
| `socialAuthSessions` | `userId`, `platform` (`instagram`, `facebook`), `stateHash`, `expiresAt`, `usedAt?`, `status` (`started`, `awaiting_page`, `done`), `pages?` (array of `{ pageId, name, canAnalyze }`), `userTokenCipher?`, `userTokenIv?`, `keyVersion?`, `metaUserId?` | `by_stateHash`, `by_expiresAt`, `by_user` | planned (9.2) |
| `socialConnections` | `creatorId`, `platform`, `externalId`, `metaUserId?` (Facebook), `handle` (Instagram username or Page name), `profileUrl`, `pictureUrl?`, `accountType?` (`business`, `creator`, `page`), `status` (`active`, `needs_reauth`), `reauthReason?` (`token_invalid`, `token_expired`, `missing_permission`, `account_unavailable`, `ineligible`), `showOnProfile` (boolean), `stats?` (object, below), `connectedAt`, `lastSyncAttemptAt?`, `lastSyncedAt?`, `syncStatus` (`pending`, `ok`, `failed`, `rate_limited`), `syncErrorClass?`, `failureCount`, `nextSyncAt`, `lastManualRefreshAt?` | `by_creator`, `by_platform_and_externalId`, `by_status_and_nextSyncAt`, `by_metaUserId` | planned (9.2). `stats` fields, all optional except `fetchedAt`: `followers`, `following`, `mediaCount` (Instagram); `followers`, `mediaViews28d`, `uniqueViewers28d`, `postEngagements28d`, `videoViews28d` (Facebook); `fetchedAt` |
| `socialTokens` | `connectionId`, `kind` (`fb_page`, `fb_user`), `cipher`, `iv`, `keyVersion`, `issuedAt`, `expiresAt?`, `refreshedAt?`, `scopes[]` | `by_connection` | planned (9.2). Read only by internal functions |
| `socialMedia` | `connectionId`, `externalId`, `kind` (`reel`, `video`, `image`, `carousel`, `post`), `permalink`, `thumbnailUrl?`, `publishedAt`, `views?`, `reach?`, `likes?`, `comments?`, `shares?`, `saves?`, `metricsFetchedAt?` | `by_connection_and_publishedAt`, `by_connection_and_externalId` | planned (9.2). At most `SOCIAL_MEDIA_FETCH_LIMIT` rows per connection. No captions or comment text |
| `socialDeletionRequests` | `confirmationCode`, `platform`, `status` (`received`, `completed`), `deletedConnections` (number), `createdAt`, `completedAt?` | `by_code` | planned (9.2) |

Deleting a user must also delete their `socialConnections`, `socialTokens` and `socialMedia` rows.

**Planned (Phase 10) fields on existing tables:**

- `campaignTerms` (an object validator exported from `convex/schema.ts`): `payDays`, `viewTarget?`, and either `fixedPrice` + `bonus?` (`fixed_bonus`; `bonus` needs `viewTarget`) or `maxPrice` + `ratePer1k` (`pay_per_view`; with `viewTarget` set, `ratePer1k` = `floor(maxPrice * 1000 / viewTarget)`). (10.1)
- `orders`: `campaignId?`, `payModel?` (`fixed_bonus`, `pay_per_view`; missing means a direct-hire order), `terms?` (`campaignTerms`, copied at creation and never edited). For a campaign order `price` is the hold: `fixedPrice + (bonus ?? 0)` or `maxPrice`. Index `by_campaign`. (10.5)
- `posts`: `source?` (`manual`, `api`; missing means `manual`), `connectionId?`, `mediaExternalId?`, `views?`, `lastSeenAt?`, `missingChecks?`, `nextCheckAt?`, `aftercareUntil?`. Index `by_nextCheckAt`. For an `api` post `postUrl` is the media permalink and `proofKeys` is `[]`. (10.6; `connectionId` in 10.7)
- `creatorProfiles`: `preferredPayModel?` (`fixed_bonus`, `pay_per_view`, `either`; missing means `either`) (10.3); `removalMarks?` (10.8) and `completedOrders?` (10.12), missing means 0.

**Planned (Phase 7) fields on existing tables:**

- `creatorProfiles`: `trackRecord?` (an object of whole numbers: `finished`, `delivered`, `missed`, `revised`, `ratingCount`, `ratingSum`; missing means all 0) (7.5a); `verifiedAt?` (7.7a).
- `sampleVideos`: `previewKey?`, `previewContentType?`, `previewSizeBytes?` (7.4c). Missing means an older sample with no preview.
- `deliveries`: `previewContentType?`, `previewSizeBytes?` (7.4b).
- `orders`: `brandTermsVersion?`, `creatorTermsVersion?` (7.8b).

`orders.autoApproveAt` (Phase 5, 5.7) is the time the brand's current decision happens automatically: draft review (`draft_submitted`, `delivered`), post confirmation (`posted`) or completion (`live_period` after insights). It is cleared when the brand acts or opens a dispute.

`categories` and `platform` are stored as strings and checked against `CATEGORIES` and `PLATFORMS` in the handler. New tables should use `v.union` of literals where the set is fixed.

A schema change not shown here needs approval first.

## 6. Video storage and access

### Storage

- Video never goes into Convex. The browser uploads straight to R2 with a presigned PUT URL from a Convex action. Convex stores metadata only.
- The bucket is private. There are no public URLs, ever.
- Keys: `samples/<userId>/<uuid>.<ext>` and `orders/<orderId>/<deliveryId>/{original,preview}.<ext>`. **planned (5.4, 5.5)** Proof screenshots: `orders/<orderId>/<kind>/<uuid>.<ext>`, where `kind` is `proof`, `insights` or `removal`. Images, not video, but the same presigned PUT and signed GET rules apply.
- **planned (5.1)** A delivery's upload URL is signed after its `pending` row exists, because the key holds the `deliveryId`. Starting a new upload for the same order deletes the older `pending` row and its object (again after its URL expires, like a deleted sample).
- Limits come from `convex/lib/config.ts`. The client checks type, size and duration before asking for an upload URL; the server checks again. Duration is reported by the browser and is not verified on the server.
- **planned (7.4)** Previews: Convex cannot process video, so the creator's browser makes a watermarked copy up to `PREVIEW_MAX_HEIGHT` and uploads it next to the original. Keys end in `preview.<ext>` for deliveries and `<uuid>-preview.<ext>` for samples. The brand and the public get the preview, as in the tables below. Older files with no preview keep playing the original.
- **planned (7.1a)** Seed samples: `samples/seed/<n>.mp4`, uploaded by the owner. Many demo rows can share one object, and no cleanup deletes it. **planned (7.7a)** Verification videos: `verifications/<userId>/<verificationId>.<ext>`, seen only by their creator and admins. Brand logos (BP.7): `brands/<userId>/logo/<uuid>.<ext>`, up to `PROFILE_IMAGE_MAX_BYTES`; `brandLogo.confirm` checks the size with a HEAD and deletes the old logo. Creator photos (BP.8): `creators/<userId>/photo/<uuid>.<ext>`, same limits and checks in `creatorPhoto.confirm`.
- Upload URLs work once: the PUT is signed with `If-None-Match: *` (which the bucket's CORS rule must allow), so R2 answers 412 if the key already exists.
- Cleanup: a cron removes `pending` rows older than `SAMPLE_PENDING_MAX_AGE_SECONDS` with their objects; deleting a sample while its upload URL is still valid deletes the object again after the URL expires.
- R2 credentials live in Convex env vars only: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.

### Signed URLs

- Created only in a Convex action that checks the caller's role and, for order videos, the order status. GET URLs expire after `PLAYBACK_URL_TTL_SECONDS`.
- Players use `controlsList="nodownload"` and no download link. A determined viewer can still capture a stream; the watermarked, lower-quality preview in Phase 7 is the real fix.

### Who can access what

Samples:

| Viewer | Access |
| --- | --- |
| The creator who owns them | Always, including `pending` |
| Admin | Always |
| Anyone else, signed in or not | Stream only, `ready` samples with `reviewStatus` `approved` or missing, of creators with `approvedByAdmin` true |

Order videos (brand view; creators can always access their own uploads, admins can access everything for disputes):

| Order status | `post_on_page` | `deliver_to_brand` | `both` |
| --- | --- | --- | --- |
| before `draft_submitted` / `delivered` | nothing | nothing | nothing |
| `draft_submitted`, `delivered`, `revision_requested`, `disputed` | preview | preview | preview |
| `draft_approved`, `posted`, `live_period` | preview | n/a | preview |
| `approved`, `paid_out` | n/a | original | n/a |
| `completed` | preview | n/a | original |
| `declined`, `cancelled`, `expired`, `refunded`, `removed_early` | nothing | nothing | nothing |

In `post_on_page` orders the creator posts from their own copy, so the brand never gets the original. Until Phase 7, `previewKey` points to the same file as `originalKey`.

**planned (5.4, 5.5)** Proof screenshots (`proof`, `insights`, `removal`): the order's brand and creator and admins, at any status, through a signed GET from a Convex action. They are evidence, so they stay visible after the order closes.

Brand logos (BP.7): the brand itself, and the creator of any order with that brand (`brandLogo.getUrl` with the `orderId`), at any order status. Nobody else.

Creator photos (BP.8): `creatorPhoto.getUrls` takes up to `DIRECTORY_PAGE_SIZE` profile IDs. Anyone, signed in or not, gets approved creators' photos; a creator always gets its own; admins get every one. It returns profile IDs and URLs only, never keys or user IDs.

## 7. Order state machine

All status changes go through one module, `convex/orderMachine.ts` (started in 3.2a). Each change checks the current status, the caller's role and the order type, and writes ledger entries in the same mutation. Timers are Convex scheduled functions. "Auto" means a scheduled function.

- **Actors.** The machine takes an actor: a role (`brand`, `creator`, `admin`) or `system` for scheduled and chained moves ("auto" below). Callers still check that the user owns the order. Every transition writes an `orderEvents` row.
- **Delivery deadline.** **planned (T.2)** `deliveryDeadline` = the start time (acceptance, or receipt for shipped products) plus the brief's `draftDays` (`DRAFT_DAYS_DEFAULT` when the brief has none). The brief's `deadline` is not used for order timers; it stays on briefs for campaigns' `applyBy`. Orders already running keep their saved `deliveryDeadline`.
- **Step clocks.** **planned (T.3)** Entering `revision_requested` sets `stepDueAt` = now + `REVISION_DUE_HOURS`; entering `draft_approved` sets it to now + `POST_DUE_HOURS`. Both clear `stepOverdue` and schedule `orderTimers.warnStepOverdue`; leaving either status clears `stepDueAt`, `stepOverdue` and `extensionRequest`. This is set in `transition`, so brand, auto and admin moves (including a dispute resolved back to either status) all start a fresh clock. A missed step only warns: the timer sets `stepOverdue` and notifies both sides (`step_overdue`); the order stays open, and the creator can still send the step until the brand cancels.
- **More time.** **planned (T.4)** On `in_progress` and `revision_requested` only (never `draft_approved` or `disputed`). The creator may open one request (`extensionRequest`, hours from `EXTENSION_CHOICES_HOURS`, note up to `EXTENSION_NOTE_MAX`); the brand grants any listed amount, with or without a request, or declines one. New due time = the later of the current due time and now, plus the hours: on `in_progress` it moves `deliveryDeadline` and schedules `expireDelivery` again; on `revision_requested` it moves `stepDueAt`, clears `stepOverdue` and schedules `warnStepOverdue` again. Not a status change, so it is written in `convex/extensions.ts`, and both timers recheck their time before acting.
- **Disputes.** Moves into `disputed` are in the machine now. `disputed` is the freeze: no timer and no brand or creator move applies to it. **planned (6.3)** An admin resolves it with one of four outcomes: refund, partial refund, another revision or release (rows below).

### Statuses

Main: `draft`, `offered` (planned, NP.2), `awaiting_payment`, `paid_in_escrow`, `awaiting_shipment`, `shipped`, `received`, `in_progress`, `draft_submitted`, `revision_requested`, `draft_approved`, `posted`, `live_period`, `completed`, `delivered`, `approved`, `paid_out`.
Side: `declined`, `cancelled`, `expired`, `disputed`, `refunded`, `removed_early`.

### Transitions

| From | To | Who | Condition and effect |
| --- | --- | --- | --- |
| `draft` | `awaiting_payment` | brand | Brief and creator chosen. Campaign orders, and direct hires before NP.3 |
| `draft` | `offered` | brand | **planned (NP.2)** Direct hire: the brand's offer price. Sets `offerBy`, `offerExpiresAt` |
| `offered` | `offered` | brand or creator | **planned (NP.2)** Counter by the side whose turn it is, under `OFFER_MAX_COUNTERS`. New `price` and `platformFee`; flips `offerBy`; new `offerExpiresAt` |
| `offered` | `awaiting_payment` | brand or creator | **planned (NP.2)** The side whose turn it is accepts. Sets `agreedAt` and `payDeadline` |
| `offered` | `declined` | creator | **planned (NP.2)** No money held |
| `offered` | `expired` | system | **planned (NP.2)** `offerExpiresAt` passed. No money held |
| `awaiting_payment` | `expired` | system | **planned (NP.2)** Agreed offers only: `payDeadline` passed. No money held |
| `draft`, `offered`, `awaiting_payment` | `cancelled` | brand | No money held (`offered`: the brand withdraws) |
| `awaiting_payment` | `paid_in_escrow` | brand | Simulated checkout, only when SSLCommerz env vars are unset. Ledger `hold` = `price`. Sets `acceptDeadline` |
| `awaiting_payment` | `paid_in_escrow` | system | **planned (P.2)** SSLCommerz payment validated (P.2): `VALID` or `VALIDATED`, our `tran_id`, `BDT`, `amount` = `price`, `risk_level` not `1`. Ledger `hold` = `price`. Sets `acceptDeadline` and schedules `expireAcceptWindow`, as the simulated checkout does |
| `paid_in_escrow` | `in_progress` | creator; system (planned, NP.2) | Accepts, product type `none` or `reimbursed`. Sets `deliveryDeadline`. `system` right after payment when `agreedAt` is set |
| `paid_in_escrow` | `awaiting_shipment` | creator; system (planned, NP.2) | Accepts, product type `keep` or `return_required`. `system` right after payment when `agreedAt` is set |
| `paid_in_escrow` | `declined` | creator | Ledger `refund` of the full hold |
| `paid_in_escrow` | `expired` | auto | `acceptWindowHours` passed. Full refund |
| `awaiting_shipment` | `shipped` | brand | Adds courier and tracking number |
| `awaiting_shipment` | `cancelled` | brand | Before shipping. Full refund |
| `shipped` | `received` | creator or auto | Creator confirms receipt. Auto `RECEIPT_GRACE_HOURS` after the brand marks the parcel delivered, unless the creator reports it not received |
| `received` | `in_progress` | auto | Immediately. Sets `deliveryDeadline` from receipt |
| `in_progress` | `expired` | auto | `deliveryDeadline` passed. Full refund |
| `in_progress` | `draft_submitted` | creator | `post_on_page`, `both`. Uploads draft |
| `in_progress` | `delivered` | creator | `deliver_to_brand`. Uploads video |
| `draft_submitted`, `delivered` | `revision_requested` | brand | Written feedback; `revisionsUsed < maxFreeRevisions` |
| `revision_requested` | `draft_submitted` / `delivered` | creator | New version uploaded |
| `draft_submitted`, `delivered`, `revision_requested` | `disputed` | brand | Pauses every timer on the order |
| `draft_submitted` | `draft_approved` | brand or auto | Auto after `autoApproveDays` |
| `draft_approved` | `posted` | creator | Submits post link and screenshot |
| `revision_requested` | `cancelled` | brand | **planned (T.3)** Only when `stepOverdue`. Ledger `refund` of the full hold |
| `draft_approved` | `cancelled` | brand | **planned (T.3)** Only when `stepOverdue`. Ledger `refund` of the full hold (nothing is released before `live_period`) |
| `posted` | `live_period` | system | **planned (F.3; F.5 removes the brand move)** `AUTO_APPROVE_DAYS` after posting, unless a brand report is waiting. Ledger `release` of the upfront share and `fee` of its share. Sets `liveUntil` |
| `live_period` | `completed` | system | **planned (F.3; F.5 removes the brand move)** At `liveUntil`, unless a brand report is waiting. Insights are optional and can be sent in `live_period` or `completed`. Ledger `release` of the rest and `fee` of the rest |
| `posted` | `removed_early` | admin | **planned (F.3)** Approves the brand's post report (missing, wrong or removed post, sent with a screenshot). Ledger `refund` of the full hold. The creator can dispute |
| `live_period` | `removed_early` | admin | Approves the brand's post report, sent with a screenshot before `liveUntil`. Ledger `refund` of the remaining hold. The creator can dispute |
| `delivered` | `approved` | brand or auto | Auto after `autoApproveDays` |
| `approved` | `paid_out` | auto | Immediately. Ledger `release` of `price - platformFee` and `fee` |
| `disputed` | `refunded` | admin | **planned (6.3)** Refund: ledger `refund` of what is held. Partial refund: ledger `refund` of the admin's amount, then `release` and `fee` of the rest (money rules) |
| `disputed` | `revision_requested` | admin | **planned (6.3)** Another revision, with the admin's note as the feedback. Does not count against `MAX_FREE_REVISIONS` |
| `disputed` | `draft_approved` | admin | **planned (6.3)** Release, `post_on_page` and `both`: the creator posts and is paid through the post flow |
| `disputed` | `approved` | admin | **planned (6.3)** Release, `deliver_to_brand`: then `paid_out` at once, as for a brand approval |

**planned (F.2)** Auto-approve sends reminders at about 24 and 40 hours, for `draft_submitted` and `delivered` only. The brand always sees "Request changes" and "Open a dispute" next to the countdown.

**planned (F.3)** Post reports. A brand may report a `posted` order, or a `live_period` order before `liveUntil`. A waiting report clears `autoApproveAt` and stops both payments. Admin approval moves the order to `removed_early`. Admin rejection moves a `posted` order to `live_period` at once (`system`), and completes a live order past `liveUntil` at once.

Timers. `draft_submitted` to `draft_approved`, `delivered` to `approved` (then `paid_out`) and `posted` to `live_period` wait `AUTO_APPROVE_DAYS` from when they start, stored in `orders.autoApproveAt`. **planned (F.3)** `live_period` to `completed` runs at `liveUntil` and no longer needs insights or `autoApproveAt`. Each scheduled handler rechecks the status, its time and that no report is waiting, so a dispute (status `disputed`), a report or an earlier move makes it do nothing.

### Price offers (planned, NP.2 to NP.5)

A direct hire starts as an `offered` order at the price the brand enters in the hire form (prefilled with `briefs.price`, or the creator's `pricePerVideo`). Nothing is held while it is `offered` or `awaiting_payment`. The side that did not make the current offer (`offerBy`) accepts, counters (at most `OFFER_MAX_COUNTERS` times per side) or declines (creator) / withdraws (brand) within `OFFER_REPLY_HOURS`. On acceptance the brand has `PAY_WINDOW_HOURS` to pay. Payment of an agreed order (`agreedAt` set) starts work at once, as `system`, with no `acceptDeadline`; the creator's accept step stays for orders paid without `agreedAt`. For `keep` and `return_required` briefs the creator needs phone and shipping address to accept or counter. This replaces the pay-first hire of tasks 3.2a and 3.2b for direct hires; campaign orders are unchanged. Spec: `docs/v2/tasks/brief-price.md`.

### Money rules

- `platformFee = round(price * PLATFORM_FEE_PERCENT / 100)`, fixed when the order is created.
- `post_on_page` and `both` (`splitPayout` in `convex/lib/orderRules.ts`): `upfrontRelease = floor((price - platformFee) * UPFRONT_PERCENT / 100)` and `upfrontFee = floor(platformFee * UPFRONT_PERCENT / 100)`, paid at `posted` to `live_period`; `finalRelease = price - platformFee - upfrontRelease` and `finalFee = platformFee - upfrontFee`, paid at `live_period` to `completed`. At ৳999 (fee 200): 399 + 100, then 400 + 100.
- `deliver_to_brand`: `approved` to `paid_out` releases `price - platformFee` and records `fee` = `platformFee`.
- `declined`, `expired`, `cancelled` and `removed_early` refund whatever is still held (no entry when nothing is). **planned (6.3)** So does `refunded`, unless the admin gives a partial amount.
- **planned (6.3)** Partial refund (`partialRefundSplit` in `convex/lib/orderRules.ts`): the admin's `refundAmount` is whole taka from 1 to what is held minus 1. Of the rest, `fee = round(rest * platformFee / price)` and `release = rest - fee`. At ৳999 (fee 200) with a refund of 499: rest 500, fee 100, release 400. Entries are written by `convex/orderMachine.ts` through `addEntry` in `convex/lib/ledger.ts`, which skips zero amounts, allows one `hold` per order and rejects any entry larger than what remains.
- The sum of an order's `release`, `fee` and `refund` entries never exceeds its `hold`.

**Deposits (planned, 7.6b).** A creator who accepts a `return_required` order places a simulated deposit of `round(declaredValue * DEPOSIT_PERCENT / 100)`. It is never part of the order's hold or its ledger entries. `in_progress` to `expired` (missed deadline, item not returned yet) makes it `return_due`. Every other closing status makes it `released`. From `return_due`, the brand confirms the return (`released`), or reports the item missing and an admin decides (`released` or `forfeited`).

**Track record (planned, 7.5a).** Worked out from a creator's closed orders each time one closes. `finished` = `completed` or `paid_out`; `delivered` = has a first move to `draft_submitted` or `delivered`; `missed` = moved from `in_progress` to `expired`; `revised` = delivered with `revisionsUsed` of 1 or more. On-time rate = `delivered / (delivered + missed)`, because the machine expires late orders. Revision rate = `revised / delivered`.

### Campaign orders (planned, Phase 10)

A campaign order is a `post_on_page` order with `payModel` and `terms` set. It uses every row above up to `posted`. Its post is picked from the creator's connected account (10.7), and a daily API check pays it (10.8). It never uses `splitPayout`, and no brand confirms its post or its completion.

| From | To | Who | Condition and effect |
| --- | --- | --- | --- |
| `posted` | `live_period` | system | Campaign orders only, after the API finds the media on the creator's connected account. No ledger entry. `liveUntil` = `postedAt` + `payDays` |
| `live_period` | `completed` | system | Campaign orders only. A check after `liveUntil` found the media, or (`pay_per_view`) the max price is earned, or the connection stayed broken for `CAMPAIGN_REAUTH_GRACE_DAYS` and `lastSeenAt` ≥ `liveUntil`. Ledger `refund` of whatever is still held |
| `live_period` | `removed_early` | system | Campaign orders only. The media was missing on `CAMPAIGN_REMOVAL_CONFIRM_CHECKS` checks in a row, or the connection stayed broken for `CAMPAIGN_REAUTH_GRACE_DAYS` with `lastSeenAt` < `liveUntil`. Ledger `refund` of whatever is still held. Adds 1 to `creatorProfiles.removalMarks` |

The direct-hire `posted` to `live_period` and `live_period` to `completed` rows and the admin's `removed_early` rows stay for direct-hire orders only.

**Earning in the live period.** No status changes. `payCampaign(ctx, orderId)` in `convex/orderMachine.ts` works out the gross earned so far and writes `release` and `fee` for the difference from what was already paid (`release + fee` in the ledger). It is safe to call again.

- `daysLive` = whole days from `postedAt` to the earlier of `lastSeenAt` and `liveUntil`, capped at `payDays`.
- `fixed_bonus`: `floor(fixedPrice * daysLive / payDays)`, plus `bonus` once `views >= viewTarget`. Stored `views` never go down, so the bonus is counted once.
- `pay_per_view`: `min(maxPrice, floor(views * ratePer1k / 1000))`, or `maxPrice` once `views >= viewTarget`.
- Each payment's fee (`campaignTranche`): `fee = round(gross * platformFee / price)`, `release = gross - fee`. `platformFee` = `platformFeeFor(price)`, fixed at creation.
- The checks never pay for days after `lastSeenAt`. A paused check (broken connection) pays the missed days later if the media is found again.

Worked examples (fee 20%):

- `fixed_bonus` ৳7,000 over 14 days, bonus ৳3,000 at 50,000 views. Hold ৳10,000, fee ৳2,000. Day 9: views pass 50,000, so 4,500 + 3,000 earned. Media gone on day 12, last seen at day 11: earned 5,500 + 3,000 = ৳8,500 (release 6,800, fee 1,700), refund ৳1,500.
- `pay_per_view` max ৳5,000, target 100,000 views, so ৳50 per 1,000. 60,000 views when the 14 pay days end: earned ৳3,000 (release 2,400, fee 600), refund ৳2,000.

**Wallet (planned, 10.10; payouts planned, W.1).** A creator's wallet balance is the sum of `release` entries on their orders minus their `withdrawals` that are `requested` or `paid`; a `rejected` withdrawal returns its amount to the balance. Withdrawing takes the whole balance and needs at least `WITHDRAW_MIN_TAKA`. It applies to direct-hire earnings too. A withdrawal is a `requested` row, and a creator has at most one open (`requested`) withdrawal at a time. An admin sends the money by hand from JORA's own bKash, Nagad or Rocket account, then marks the row `paid` with the transaction ID as `reference`, or `rejected` with a `rejectNote`. The transaction ID is the idempotency key (W.4): marking a row paid again with the same ID changes nothing, and an ID already on another withdrawal is refused. Payouts write no ledger entries. Requests older than `PAYOUT_DUE_DAYS` are flagged in the admin list (`docs/v2/tasks/payouts-01.md`).

## 8. Payments

- **Stage A (this build): sandbox checkout, simulated escrow.** The brand's checkout (the hold, `awaiting_payment` to `paid_in_escrow`) goes through the SSLCommerz sandbox hosted payment page (`docs/v2/tasks/payments-sslcommerz.md`). Sandbox host only, so no real money moves. Everything after the hold (releases, fees, refunds) is a simulated ledger entry in Convex. No live payment host, no real keys in the repo, no payment SDKs.
- **Stage A payouts (planned, W.1 to W.3): manual.** An admin sends each creator payout by hand in the bKash, Nagad or Rocket business app or portal, from JORA's own account, and records it in the app (`withdrawals` marked `paid` with the transaction ID, or `rejected` with a note). The app moves no money and calls no payout API. Automated payout APIs (such as bKash B2C disbursement) wait for Stage B.
- **Stage B (only if it goes real):** a local gateway such as bKash or Nagad, or an aggregator, after a legal check of the Digital Commerce Operation Guidelines 2021 with a lawyer or accountant.

## 9. Brand and creator protections

Refund rules (shown in the terms at checkout):

| Situation | Outcome |
| --- | --- |
| Creator declines, never accepts, never delivers or misses the draft deadline | Full refund |
| Creator misses the revision or post deadline (planned, Timers 01) | Both sides are warned; the brand may then cancel for a full refund, or give more time (revision only) |
| Delivered but ignores the brief | Admin decides: refund or another revision round |
| Brief followed, brand just dislikes it | Funds released to the creator |
| Post removed during the live period | Remaining held amount back to the brand |

Physical products (`productType` on the brief):

- `none` / `reimbursed`: nothing is shipped.
- `keep`: the item is part of the creator's payment and is never returned.
- `return_required`: higher-value items only. Returned only if the order is cancelled or the creator misses the deadline.
- **planned (7.6a)** For `keep` and `return_required`, the declared value is capped by the creator's finished orders (`TRUST_TIERS`).
- Shipping happens only after payment and creator acceptance. The terms say the platform is not liable for lost items (needs a lawyer's check).
- Tracking is manual: official courier links plus brand-updated progress; no courier APIs.

Proof of posting is manual: post link and screenshot at `posted`, an optional insights screenshot, brand reports of a missing, wrong or removed post (planned, Flow 01), admin spot-checks. No scraping, no Meta API. (Phase 9 reads Meta APIs only for profile analytics; see social-integration.md.) Creators get a reminder about each platform's paid-partnership labeling rules.

**Campaign orders (planned, Phase 10)** are the one exception: proof comes only from the Meta API, never screenshots. The creator picks the post from their connected Instagram or Facebook account, and a daily check reads its views and whether it still exists (section 7, "Campaign orders"; social-integration.md section 20). Creators agree, when they apply and when they accept, to keep the video up at all times, even after the pay days end. A video removed during the pay days ends the order with a refund of the rest; one removed in the `CAMPAIGN_AFTERCARE_DAYS` after completion moves no money. Both add a "Removed a campaign video" mark to the creator's profile. Rank is not affected.

Creators who take items or don't deliver are suspended. Tracking numbers and order records are kept as evidence.

## 10. Open questions

- Bangla UI from the start, or English first with Bangla briefs as content?
- Mux or plain R2 playback once real videos are tested on slow connections?
- Should editing an approved creator profile send it back to review? (Currently approval is never reset.)
- The directory filters in memory up to `DIRECTORY_SCAN_LIMIT`. Past that it needs a denormalized search table.
- Which payment gateway, if Stage B happens?
- Are 14 stay-up days and a 50/50 split right? Test with real brands and creators.
- `posted` has no "reject the post" move: a brand who thinks the link or screenshot is wrong can only let it auto-confirm. Add a `posted` to `disputed` move?
- If the creator never sends the insights screenshot after `liveUntil`, the final share stays held. Should it auto-release, or go to admin?
- Admin ledger totals (6.2) read every ledger entry on each load. Past a few thousand entries this needs a running totals table.
- Phase 10: should new creators (rank "New") get a boost so ranked creators don't take every campaign? Ranks currently sort the directory and applicant lists only.
- Phase 10: a creator who thinks the API wrongly marked a video removed has no dispute move. Admins handle it by hand for now.
- Phase 10: the wallet's withdrawal is simulated and instant. A real payout needs Stage B (section 8) and an admin payout queue.
- Should an admin be able to freeze an order that no brand has disputed (for example a creator's complaint, or a disputed post at `posted`)? Phase 6 resolves only brand-opened disputes.
- Deposits (7.6): a dispute refund (`refunded`) releases the deposit, because section 9 asks for the item back only after a cancellation or a missed deadline. Should a refund also need the item back?
- Verification (7.7): should an approved verification video be required before a creator is approved? Currently it only adds a badge.
