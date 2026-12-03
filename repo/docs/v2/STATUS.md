# Status

The checklist. Tick a task and add a one-line note at the end of every task (each spec gives the exact **STATUS line**). Sessions start from this file instead of re-reading the repo.

What to build for each task is in `docs/v2/tasks/phase-N.md`. A task with no spec there must not be started.

**Current focus:** Dashboards D.1 to D.4 are done; Phase 10 next is 10.7 (see below). D.4 typecheck and lint passed; owner decisions 2026-12-03: a "Campaign" chip added to the D.3 NeedsYouList and NextStepCard, and a rank line kept in the earnings card; open campaigns show title, product and pay model (no brand name, as `listOpen` returns none). Not yet confirmed for D.4 (needs the owner's creator sign-in): a campaign offer in the needs-you list with the Campaign chip and See offer opening the order page; up to three open campaigns linking to /creator/campaigns; setup steps for a new creator; no horizontal scroll at 360px and 44px targets. D.3 typecheck and lint passed (about 420 changed lines, kept as one change by the owner); not yet confirmed (needs the owner's brand sign-in and `seed:run`): the least-time order first at 1440px and 360px, the three setup steps for a brand with no orders, the rate card for a finished unrated order, no horizontal scroll at 360px and 44px targets. D.2 not yet confirmed: side menu at 1440px, bottom bar at 360px with nothing hidden under it, More with the keyboard and Escape, 44px targets, active link on every dashboard page, the bell, and pages at the new width. All D.1 Acceptance items passed (`npm test` 331 of 331, typecheck and lint). Phase 10 next is 10.7 (Pick the campaign post from the connected account), which needs Phase 9 (9.2 to 9.8) and 9.1 rows V20 to V23; every other Phase 10 task that can run without Phase 9 is done. Not yet confirmed for 10.14 (needs the owner's brand sign-in, a new campaign, and approved creators with an account on its platforms): a new campaign scrolling to "Top matches" with a "Best match" badge; "Invite" opening the offer prefilled and the invited creator leaving the list; the section gone with no slots left; cards at 360px. The 10.14 convex-test items, `npm test` (352 of 352), typecheck and lint passed, and the "No matches yet" state showed at 360px with no horizontal scroll. Engagement is self-reported (Phase 9 not built). The new-campaign highlight is detected in `CampaignApplicants.tsx` (`app/brand/campaigns/page.tsx` is a server page and `CampaignForm.tsx` is outside the Files), so the page file is unchanged. Not yet confirmed for 10.13 (needs `creators:backfillCompletedOrders` run on dev, a creator with 12 completed orders, and the owner's creator sign-in): "Rank 1" on that creator's directory card, profile and applicant card; the creator dashboard showing "8 more completed orders to Rank 2"; the applicant card and dashboard at 360px. "New" with "0 completed orders" on the directory cards and a profile at 360px with no horizontal scroll, typecheck and lint passed. All 10.12 Acceptance items passed (`npm test` 346 of 346, typecheck and lint); its tests are in `convex/orderMachine.test.ts`, the only test file in its Files; the owner still runs `npx convex run creators:backfillCompletedOrders` once on each deployment after the push. Not yet confirmed for 10.10 (needs the owner's creator sign-in with released earnings): the wallet card showing the balance and "to go" text, Withdraw emptying it after the confirm, and the earnings page at 360px with no horizontal scroll and 44px tap targets. The 10.10 convex-test items, `npm test` (334 of 334), typecheck and lint passed; `convex/earnings.test.ts` (outside the Files list, with the owner's OK) now expects `isCampaign` on each row. All 10.6 Acceptance items passed (`npm test` 327 of 327, typecheck and lint); `system` removing a campaign order does not yet add to `creatorProfiles.removalMarks` (10.8). All 10.0 and 10.1 Acceptance items passed. Not yet confirmed for 10.5 (needs the owner's brand and creator sign-ins): the brand seeing the applicant's preference, sending an offer with the other model and seeing the mismatch note; the creator's order page showing the offer and the terms text; /brand/campaigns and the creator order page at 360px with no horizontal scroll and 44px tap targets. The 10.5 convex-test items, `npm test` (318 of 318), typecheck and lint passed. Applicant cards sit in a new "Applicants and invites" section under "Your campaigns" (CampaignList is in CampaignForm.tsx, outside 10.5's Files). Owner decisions (2026-12-03, after 10.5; not yet in tech-stack.md section 5 or the 10.4/10.5 specs): a campaign's `slots` caps applications, not hires (labelled "Applications" on the campaign form); `applications.apply` rejects once non-withdrawn applications reach `slots`, and a withdrawal before apply-by frees a place; brands reject applicants only after `applyBy` (`campaignOrders.reject` and the applicant cards); `offer` still allows at most `slots` campaign orders; creators see only the campaign card (title, product, category, platforms, pay) until an offer gives them the order page with the full brief. The brief form now asks for a category (`briefs.category?`, checked against `CATEGORIES`); older briefs have none. `npm test` 319 of 319, typecheck and lint passed after these changes. Not yet confirmed for 10.4 (needs the owner's approved creator sign-in): the terms checkbox blocking Apply until ticked, an application showing under "My applications" and being withdrawn, and /creator/campaigns at 360px with no horizontal scroll and 44px tap targets. The 10.4 convex-test items, `npm test` (312 of 312), typecheck and lint passed. Owner decision (2026-12-03): `briefs.category?` added for the open campaign cards (not yet in tech-stack.md section 5). Not yet confirmed for 10.3 (needs the owner's creator sign-in): the pay-model choice on the profile form surviving a reload, and the form's radio choices at 360px with 44px tap targets. The 10.3 convex-test items, `npm test` (304 of 304), typecheck, lint, and the "Open to either" label on the public profile and directory cards at 360px with no horizontal scroll passed. Not yet confirmed for 10.2 (needs the owner's creator sign-in): a creator opening /brand/campaigns being redirected. The other 10.2 browser items, 360px and 44px tap targets, typecheck and lint passed. Owner decision (2026-12-03): a pay-per-view rate worked out from a view target is also capped at `CAMPAIGN_RATE_PER_1K_MAX_TAKA` (`checkTerms` and the campaign form; tech-stack.md section 5 states only the formula); `npm test` 304 of 304. Owner decisions (2026-12-03), campaign form only: a bonus makes the view target required; the form shows the fixed price per pay day and warns, without blocking, under `CAMPAIGN_DAILY_WARN_TAKA` (10, new in `convex/lib/config.ts`, not yet in tech-stack.md section 4). L.1 not yet confirmed: "Find creators" opening the sign-up page while signed out. L.3 not yet confirmed in a browser: the still cards showing with reduced motion on, and a screen reader reading each step once. Phase 7 next is 7.6a (Item-value caps by trust tier), since 7.2c to 7.2f run after 7.3 to 7.9 (7.2a and 7.2b were done early at the owner's request). All 7.5a Acceptance items passed (`npm test` 284 of 284, typecheck and lint); the owner still runs `npx convex run ratings:backfill` once on each deployment after the push. Not yet confirmed for 7.5c (needs the owner's brand sign-in with a completed order): the rating card as the second card on a finished order; "Rate <creator>" on /brand/briefs opening the order at the card and gone after rating; 360px with no horizontal scroll and 44px tap targets. The 7.5c convex-test item, `npm test` (285 of 285), typecheck and lint passed. Not yet confirmed for 7.5b (needs the owner's brand sign-in with a completed order, from 7.1b): the brand rating a completed order and seeing the rating after a reload; the creator page showing the new average; an open order showing no form; 360px and 44px tap targets on the rating form. "New creator" on directory cards and the creator page, and 360px with no horizontal scroll on both, passed in the browser, with `npm test` (284 of 284), typecheck and lint. Not yet confirmed for 7.4b (needs the owner's creator and brand sign-ins, with an `in_progress` order, in Chrome and Safari): the brand's video showing the watermark, with sound, at most 480 pixels high; R2 accepting the `video/webm` preview upload (CORS); "Download original" on a paid `deliver_to_brand` order saving the full-quality file; hiding the tab during "Preparing preview" showing a message and trying again working; 360px with no horizontal scroll and 44px tap targets. The 7.4b convex-test items, `npm test` (276 of 276), typecheck and lint passed. All 7.4a Acceptance items passed (typecheck and lint). Not yet confirmed for 7.3c (needs the owner's brand and creator sign-ins in two windows): the creator's count rising without a reload when the brand pays, tapping the item opening the order and lowering the count, "Mark all as read" clearing the count, the panel working with the keyboard alone, and 360px with no horizontal scroll and 44px tap targets. 7.3c typecheck and lint passed. All 7.3a and 7.3b Acceptance items passed (`npm test` 276 of 276, typecheck and lint). Not yet confirmed for 7.2b (needs the owner's sign-in with a new account): /onboarding passing the check. The other 7.2b screens passed, along with typecheck and lint. All 7.2a Acceptance items passed; `app/global-error.tsx` was not seen in a browser (only a root layout crash shows it). Not yet confirmed for 7.1b (needs the owner's sign-ins after `npx convex run seed:insertOrders` with their usernames on dev): the owner's brand seeing the demo orders under its briefs, and the owner's creator seeing them under Orders. The 7.1b convex-test items, `npm test` (258 of 258), typecheck and lint passed. Not yet confirmed for 7.1a (needs the owner's manual steps on dev: seed MP4s uploaded to R2 as `samples/seed/1.mp4` to `6.mp4`, `ALLOW_SEED` set to true, then `npx convex run seed:run`): `/creators` showing the demo creators and a sample playing. The 7.1a convex-test items, `npm test` (254 of 254), typecheck and lint passed. Automatic Meta verification (Phase 9, from 9.1) is deferred since 2026-12-02; creator numbers stay self-reported for now. 9.1 is unfinished: none of V1–V23 is recorded. All 9.0 Acceptance items passed. JORA: J.4b to J.12b are ticked. Outside their Files lists, two edits: `app/creator/page.tsx` passes `Money` into `StatCard` (J.6), and the admin tab segmented control is the review tabs in `CreatorReviewList` (J.12a). Not checked in a browser for any JORA task (needs the owner's brand, creator and admin sign-ins, plus the 360px and 44px tap-target checks): every Acceptance layout item. `npm run typecheck` passes, `npm run lint` has 0 errors (4 warnings in generated Convex files), and `npm test` passes 249 of 249. J.1 still waits on the owner's artwork approval. Not yet confirmed for A.7 (needs brand, creator and admin sign-ins): a new brand seeing the blinking badge on the dashboard and the landing page, the business name already filled, and no badge after saving; a creator seeing the steady "Please wait to be verified" after adding a sample, and no badge after admin approval; nothing blinking with reduced motion on; 360px usability and 44px tap targets. The A.7 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for A.6 (needs `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` on the dev deployment, which does not yet have the Google functions, plus the owner's Google and password sign-ins): a new Google user landing on /onboarding, picking a username then a role, with `email`, `name` and `username` on the `users` row; a second Google sign-in reaching /dashboard with the same row; "Google sign-in was cancelled." after cancelling at Google; email and legacy username sign-in still working; the username step at 360px. Also unchecked: whether a Google email matching an email account creates a second user or an error. The A.6 typecheck, lint, `npm test` and 360px sign-in and sign-up checks passed. Not yet confirmed for A.5 (needs the Google Cloud client and both `AUTH_GOOGLE_*` vars on the deployment): the dashboard showing `authGoogle`. Its convex-test items, `npm test`, typecheck and lint passed. All J.2 Acceptance items passed; the creator page title will read "<name> on JORA | JORA" until J.6 drops its own suffix. Not yet confirmed for messages in the activity log (needs an admin sign-in): "Activity" on an order showing both sides' messages in time order with its status changes; "Brand" and "Creator" showing only that side's messages, "Admin" and "Automatic" showing none; 360px with no horizontal scroll. Its convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for the brand/creator search in the activity log (needs an admin sign-in): a name listing matching brands and creators; picking one showing only their orders; "Activity" on one opening its log and "Back to <name>'s orders" returning; "Show all activity" returning to the full log; 360px with no horizontal scroll and 44px tap targets. Its convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 6.4 (needs an admin sign-in): "Activity log" listing recent changes with readable labels; the actor buttons narrowing the list; "Activity" on an order in "All orders" opening that order's log and "Show all activity" returning to the full log; 360px with no horizontal scroll and 44px tap targets. The 6.4 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 6.3 (needs a brand, a creator and an admin sign-in): a dispute opened by a brand appearing under "Disputes"; the admin playing the latest version and resolving it; the brand's and creator's order pages showing the new status and money without a reload; 360px with no horizontal scroll and 44px tap targets. The 6.3 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 6.2 (needs an admin sign-in): "Ledger" under Money; the tiles changing with the range buttons; "Paid in" minus released, fees and refunded equalling "Held in escrow now" for "All time"; 360px with no horizontal scroll and 44px tap targets. The 6.2 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 6.1 (needs an admin sign-in): "All orders" listing orders newest first and the status filter narrowing them; "All users" with "Creators" showing each creator's approval state; "Load more" appearing past 20 rows; a signed-in brand or creator opening /admin being redirected (only the signed-out redirect was checked); 360px with no horizontal scroll and 44px tap targets. The 6.1 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.13 (needs an admin sign-in, plus the brand and creator order pages): a pending report appearing, approving it showing "Post removed early" with the refund on both order pages, rejecting another showing the reason there; a non-admin opening /admin being redirected; 360px with no horizontal scroll and 44px tap targets. The 5.13 `npm test`, typecheck and lint passed. Not yet confirmed for 5.12 (needs a brand and a creator sign-in in two windows): a removal report showing the waiting line on both pages without a reload, with no refund in either timeline; 360px with no horizontal scroll and 44px tap targets. The 5.12 `npm test`, typecheck and lint passed. All 5.11 and 5.10 Acceptance items passed. Not yet confirmed for 5.9 (needs a brand and a creator sign-in in two windows): a note sent by the brand appearing on the creator's page without a reload, and the creator's reply appearing on the brand's page the same way; 360px with no horizontal scroll and 44px tap targets. The 5.9 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.8 (needs a creator and a brand sign-in): "Earnings" in the creator nav, the page showing the totals and rows, a row opening its order, and a brand opening /creator/earnings being redirected; 360px with no horizontal scroll and 44px tap targets. The 5.8 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.7 (needs a brand and a creator sign-in): the brand's order page showing the countdown next to the review buttons and the creator's page showing the matching line; 360px with no horizontal scroll and 44px tap targets. The 5.7 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.6 (needs a brand and a creator sign-in in two windows, on a `deliver_to_brand` order): the brand approving, both timelines showing "Creator paid", and "Download original" saving the MP4 with the expected file name; the same URL returning 403 after `PLAYBACK_URL_TTL_SECONDS`; 360px with no horizontal scroll and 44px tap targets. The 5.6 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.5 (needs a brand and a creator sign-in in two windows, and `liveUntil` moved into the past in the Convex dashboard): the creator sending insights, the brand confirming, and both timelines showing "Completed" with "Released to creator" equal to price minus the platform fee; on a second order inside its live period, the brand reporting removal and both pages showing "Post removed early" with "Refunded to brand" equal to the amount the confirm named; 360px with no horizontal scroll and 44px tap targets. The 5.5 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.4 (needs a brand and a creator sign-in in two windows): the creator submitting a link and a screenshot, the brand seeing both without a reload and confirming, and both timelines showing "Post is live" with "Released to creator" equal to the amount the confirm named; 360px with no horizontal scroll and 44px tap targets. The 5.4 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.3 (needs a brand and a creator sign-in in two windows): the brand requesting changes, the creator seeing the feedback without a reload and sending version 2, and the brand seeing both versions with the feedback under version 1; 360px with no horizontal scroll and 44px tap targets. The 5.3 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.2 (needs a brand and a creator sign-in in two windows): the brand playing the creator's draft, approving it, and the creator's page showing "Draft approved" without a reload; on another order, a dispute showing its reason on both pages; 360px with no horizontal scroll and 44px tap targets. The 5.2 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 5.1 (needs a creator sign-in, with an `in_progress` order): a creator uploading a short MP4, seeing progress, then "Version 1" and the status "Draft sent for review"; 360px with no horizontal scroll and 44px tap targets. The 5.1 convex-test items, `npm test`, typecheck and lint passed. Not yet confirmed for 4.8 (needs a brand and a creator sign-in in two windows): the brand paying and the creator's timeline showing "Paid" without a reload; the creator accepting and the brand's timeline updating the same way; both showing "Held in escrow ৳<price>"; 360px with no horizontal scroll and 44px tap targets. The 4.8 convex-test items passed. All 4.7 Acceptance items passed. Not yet confirmed for A.4 (needs a real inbox and a typed password): the reset email arriving; the link in the same browser within 10 minutes setting a new password and reaching /dashboard; email sign-in working with the new password and failing with the old one; a late link, or one opened in another browser, showing the expiry message. The A.4 typecheck, lint, unknown-email message and 360px checks passed. Not yet confirmed for A.3 (needs a real inbox and typed passwords): "Username taken" showing for an existing username; the inbox message after submit and the email arriving; the link in the same browser landing on /onboarding with `email` and `username` on the `users` row; email sign-in reaching /dashboard; "Confirm your email first" before validating; an old username-only account signing in through "Signed up with a username?"; the inbox message at 360px. The A.3 typecheck, lint and 360px form checks passed. Not yet confirmed for A.1 (needs a Convex dashboard sign-in): the dashboard showing the `authEmail` and `resend` components. All other A.1 Acceptance items passed. Not yet confirmed for 4.6 (needs a brand and a creator sign-in, with a `keep` order): the brand shipping with Steadfast, the creator seeing the tracking code and "Track on Steadfast" opening the official page in a new tab; the brand moving it to `delivered` and the creator seeing the auto-confirm time; the creator tapping "I received the product" and both pages showing the order in progress; 360px with no horizontal scroll and 44px tap targets. The 4.6 convex-test items passed. Not yet confirmed for 4.5 (needs a creator or brand sign-in): the creator seeing "Paid — accept by <date>" on /creator/orders, opening the order, accepting and seeing the next step; a declined order showing "You declined this order"; a brand opening /creator/orders/<orderId> being redirected; 360px with no horizontal scroll and 44px tap targets. The 4.5 convex-test items passed. Not yet confirmed for 4.4 (needs a brand or creator sign-in): a brand opening an order from /brand/briefs, tapping Pay and seeing the "held in escrow" line, then /brand/briefs showing "Paid — waiting for <creator> to accept"; a creator opening /brand/orders/<orderId> being redirected; 360px with no horizontal scroll and 44px tap targets. The 4.4 convex-test items passed. All 4.3 and 4.2 Acceptance items passed. Not yet confirmed for 3.3 (needs a creator or brand sign-in): the order sent in 3.2b appearing on /creator/orders with "Waiting for brand payment" and the dashboard Orders card showing 1; a brand opening /creator/orders being redirected; 360px with no horizontal scroll and 44px tap targets. Not yet confirmed for 3.2 (needs a brand or creator sign-in): a brand sending a `post_on_page` order and seeing "Sent to <creator> — waiting for payment" on /brand/briefs; the duplicate send showing "You already sent this brief to this creator."; a creator being redirected from /brand/hire/<profileId>; a malformed profile ID showing the 404 page; 360px with no horizontal scroll and 44px tap targets on the hire and briefs pages (only the creator page was checked). Not yet confirmed for 3.1 (all in the browser): picking "Unboxing" filling goals, tone and requirements; the declared value field showing for `keep` and hiding for `none`; inline errors for an empty title and an `http://` link with no request; a saved brief appearing on /brand/briefs and surviving reload; a creator being redirected from /brand/briefs; 360px with no horizontal scroll and 44px tap targets. Not yet confirmed for B.13: from /creators/<id>, "How it works" and "Creators" scroll to the landing sections and the app name opens `/`; at 360px each header link is at least 44px high with no horizontal scroll. Not yet confirmed for B.12: a real unapproved creator's ID showing the 404 page, and no metadata error in the dev terminal. Not yet confirmed for B.8: sign in and sign out still working. Not yet confirmed for 2.9 (in the browser): a new upload showing "Waiting for review" and appearing under "New samples"; approve removing it from the tab, playing on the public page and showing "Approved"; decline showing "Declined" and staying off the public page; 360px with no horizontal scroll and 44px tap targets. All 2.8 Acceptance items passed. Not yet confirmed for B.11: a replayed PUT getting 412 with the first file still playing, and the 360px layout. A new upload reaching `ready` was checked by hand. Not yet confirmed for B.10: the cron showing in the Convex dashboard, a run deleting a stale pending row and its R2 object, and the scheduled second delete after deleting a new sample. Not yet confirmed for B.7: saving a creator profile with price 499 shows the minimum-price error. Not yet confirmed for 2.6: sample playback on a public profile (the only approved creator has no ready samples) and the 404 page for a real unapproved creator (only a malformed ID was tried). Upload, playback and deletion were tested by hand. Not yet confirmed: playback access for other viewers and 403 after URL expiry (2.3); in-browser size and length limits, brand redirect and 360px layout (2.4); admin review list in the browser, approve and unapprove, and creator/brand rejection (2.5). Not yet confirmed for 2.7: the checks with three approved creators (only two exist), platform and follower filters keeping a matching creator, and unapproved creators staying hidden.
**Queued for Phase 2:** 2.8 and 2.9 (separate sample approval). They edit convex/samples.ts and convex/sampleActions.ts, the same files as B.10 and B.11, so do them after those fixes.
**Open issues:** B.5 and the items in [known-issues.md](known-issues.md). Check the issues list before a task that touches the same files.

Specs for finished phases stay in the old folder as history: `docs/tasks/phase-0.md`, `docs/tasks/phase-1.md`, `docs/tasks/phase-bugs-01.md`.

## Phase 0: Foundation

- [x] 0.1 Scaffold Next.js + TypeScript + Tailwind, init Convex, dev server runs — App Router scaffolded; Convex dependency and folder added.
- [x] 0.2 Folder structure, ESLint, Prettier, `.env.example` — Component and config folders, formatting scripts, Convex env template.
- [x] 0.3 Landing page: header, hero, footer — Responsive header, hero and footer with CTAs.
- [x] 0.4 Landing page: how it works, placeholder creator cards, creator and brand CTAs — Four-step flow, six placeholder cards, bottom CTAs.
- [x] 0.5 Deploy frontend to Netlify and backend to Convex cloud — `netlify.toml` deploys Convex before building Next.js.

## Phase 1: Accounts and roles

- [x] 1.1a Auth backend (Convex) — Convex Auth v2 Username + Password backend.
- [x] 1.1b Auth wiring in Next.js — SSR auth handlers, provider, session-refresh proxy.
- [x] 1.1c Sign up, sign in, sign out pages — Responsive auth pages, readable errors, sign-out control, landing links.
- [x] 1.2 Role choice after first sign-in, role helpers for Convex functions — One-time creator/brand onboarding; `requireUser` and `requireRole`.
- [x] 1.3 Route protection and role-based dashboards — Proxy redirects and role-specific dashboard pages.
- [x] 1.4 Creator profile form — creatorProfiles table, role-checked getMine/upsertMine, Zod schema, saved form.
- [x] 1.5 Brand profile form — brandProfiles table, role-checked getMine/upsertMine, Zod schema, saved form.
- [x] 1.6 Dashboard styling for creators and brands — Built: shared DashboardShell, profile status and stat cards; typecheck and lint pass. Needs a browser check at 360px before ticking.

## Bug fixes 01

- [x] B.1 Proxy checks auth through its own context — Uses `ctx.isAuthenticated()`.
- [x] B.2 Role choice never sticks on "Saving…" — Dashboard link stays visible after saving; failures logged.
- [x] B.3 Profile queries return null instead of throwing — Both `getMine` return null for the wrong role; forms show a sign-in link.
- [x] B.4 Sign out recovers from failure and drops signed-in UI — Failures show a message; success refreshes the router.
- [x] B.5 Root layout has a prerenderable shell — Fallback added, but the instant-UI error at app/layout.tsx:29 remains on /signin. Needs a new spec (see K.7); resolved in B.8.
- [x] B.6 Show the real app name — Header, footer and title use `APP_NAME`.

## Bug fixes 02

- [x] B.7 Limits in one config module — price and social-account limits moved to convex/lib/config.ts
- [x] B.8 Instant-UI error — dev validation worker cannot load Convex Auth's dynamically imported client provider (vercel/next.js#98393); fixed by `experimental.devValidationWorker: false`
- [x] B.10 Sample cleanup — cron removes stale pending samples; deletes re-run after the upload URL expires
- [x] B.11 One-time upload URLs — PUT signed with If-None-Match, 412 treated as already uploaded
- [x] B.12 Creator page metadata — `instant = false` on the creator page; nothing cached
- [x] B.13 Landing header works on every page — header links point at landing sections and are `min-h-11` tap targets
- [ ] B.14 Shorter accept window (spec in `docs/v2/tasks/bugfix-01.md`)

## Phase 2: Creator directory and samples

- [x] 2.1 R2 bucket, config module and signing helper — aws4fetch signer, convex/lib/config.ts, R2 env vars documented
- [x] 2.2 Sample upload backend — sampleVideos table, presigned upload, confirm and delete with ownership checks
- [x] 2.3 Signed playback for samples — role-checked short-lived URLs and a SignedVideo player
- [x] 2.4 Sample upload UI — uploader with progress and limits, sample list with playback and delete
- [x] 2.5 Admin creator approval — admin review list with samples, approve and unapprove
- [x] 2.6 Public creator profile page — approved-only public query and /creators/[profileId]
- [x] 2.7 Creator directory — /creators with URL-based filters, search and load more
- [x] 2.8 Sample review backend — reviewStatus on samples, admin approve/decline, public queries show approved samples only
- [x] 2.9 Sample review UI — admin "New samples" tab with approve/decline, review badges on the creator's sample list

## Phase 3: Briefs and orders

- [x] 3.1 Brief form with product type, declared value and templates — briefs table, three templates, /brand/briefs form and list
- [x] 3.2 Hire flow creates an order with an order type — orders table, orderMachine started (draft to awaiting_payment), hire page from the creator profile
- [x] 3.3 Creator's incoming orders list — role-checked listForCreator, /creator/orders read-only cards, Orders nav and stat card

## Phase 4: Simulated escrow and state machine

- [x] 4.1 Test runner set up — vitest and convex-test, first creatorProfiles tests
- [x] 4.2 State machine module with tests for every transition and role — full transition table with actor, order-type and product-type checks, orderEvents log, table-driven tests
- [x] 4.3 Ledger table, fee calculation and split release — ledgerEntries, orderRules fee and split helpers, ledger effects inside transition with a no-overdraw check
- [x] 4.4 Simulated checkout — getMine, pay and cancel mutations, /brand/orders/[orderId] with test payment and escrow hold
- [x] 4.5 Creator accepts or declines within the accept window — accept/decline mutations, delivery deadline rule, /creator/orders/[orderId] with accept and decline
- [x] 4.6 Shipment tracking: courier, tracking number, receipt confirmation — Pathao/Steadfast/RedX details with official tracking links, brand-updated stages, receipt or not-received from the creator, ShipmentPanel on both order pages
- [x] 4.7 Scheduled timers: accept window and delivery deadline — expireAcceptWindow, autoReceive and expireDelivery scheduled from pay, accept, updateStage and confirmReceived; idempotent checks
- [x] 4.8 Order detail page with timeline — getTimeline from orderEvents and ledger totals, live OrderTimeline and money box on both order pages

## Auth: email, username and Google

Specs: `docs/v2/tasks/auth-email-google.md`. Run in order; most tasks share files.

- [x] A.0 Docs for email, username and Google auth — AGENTS.md stack line, tech-stack 1/3/4/5, to-do list L.2 and L.3
- [x] A.1 Email + password backend and username handle — authEmail and resend, users.email synced, unique lowercase usernames
- ~~A.2 Username sign-in route~~ — dropped: the sign-in proxy cannot be called from the server; new accounts sign in with email or Google
- [x] A.3 Sign-up, sign-in and email validation pages — username + email sign-up, email sign-in with legacy username form, /validate-email
- [x] A.4 Forgot password and reset — /forgot-password and /reset-password with expiry messages
- [x] A.5 Google sign-in backend — authGoogle component, createUserGoogle stores verified email and name
- [x] A.6 "Continue with Google" and the username step — Google button, callback on /signin, username on onboarding
- [x] A.7 Profile pre-fill and completeness badge — profileStatus query, site-wide ProfileBadge, username pre-fills profile name
- [x] A.8 Profile email — forgot-password link on username sign-in, add or change email on the profile page, /confirm-email-change, warning for accounts without an email

## Phase 5: Draft, posting, proof, payout

Specs: `docs/v2/tasks/phase-5/task-5.N.md`; the phase decisions are at the top of `task-5.1.md`. Run 5.1 to 5.7 in order; 5.8 and 5.9 can run any time after 5.1. Run 5.10 to 5.13 in order; they replace 5.5's immediate refund.

- [x] 5.1 Draft upload (original and preview keys) — deliveries table, one pending upload per order, presigned PUT and HEAD-checked submit, DeliveryPanel uploader on the creator order page
- [x] 5.2 Brand reviews the preview — deliveryAccess from the section 6 table, signed delivery playback, approve draft, disputes table with fromStatus, DeliveryPanel on both order pages
- [x] 5.3 Revision loop with versions and free-revision limit — revisions table, requestChanges with a friendly limit message, re-upload from revision_requested, version history with feedback
- [x] 5.4 Post flow — posts table, proof screenshots in R2, post link checked against the platform, brand confirmation releasing the upfront share and setting liveUntil, PostPanel on both order pages
- [x] 5.5 Live period — insights screenshot after liveUntil, brand completion releasing the final share, early-removal report with screenshot refunding the rest
- [x] 5.6 deliver_to_brand orders — approveDelivered (approved then paid_out with the full release), signed attachment download of the original for the brand, Download original in DeliveryPanel
- [x] 5.7 Auto-approve and auto-confirm timers — autoApproveAt set and cleared per brand decision, autoApprove/autoConfirmPost/autoComplete with idempotent checks, in-app countdown with day 3 and day 6 reminders, disputes stop them
- [x] 5.8 Creator earnings page — earnings.getMine from ledger totals (paid and pending per order), /creator/earnings with totals and order rows, nav link and dashboard card
- [x] 5.9 Order notes between brand and creator — messages table, role-checked listForOrder and send with limits, live OrderNotes on both order pages, read-only once closed
- [x] 5.10 Removal reports wait for an admin — report saved as pending with no refund, completion blocked while pending
- [x] 5.11 Admin removal decisions — admin-only approve (refund) and reject (reason, timer restarts), pending report list
- [x] 5.12 Removal review states — waiting, rejected and approved lines on both order pages, updated report confirm and refund rule
- [x] 5.13 Admin removal report list — pending reports with screenshots, approve with refund or reject with reason

## Phase 6: Admin dashboard

Specs: `docs/v2/tasks/phase-6/task-6.N.md`; the phase decisions are at the top of `task-6.1.md`. Run 6.1 to 6.4 in order, one per session; they share `convex/admin.ts` and the admin dashboard.

- [x] 6.1 Lists and filters for orders, users and creators — paginated admin order list by status and user list by role with creator approval state, users by_role index
- [x] 6.2 Ledger view and totals — admin ledger summary by 7/30 days or all time with held-now balance, paginated entries by type, ledgerEntries by_type index
- [x] 6.3 Dispute handling — admin dispute list with the latest version; refund, partial refund, another revision or release through the machine; disputes resolved with the admin's note
- [x] 6.4 Activity log of state changes — paginated admin log of orderEvents by actor or order, Activity button on the order list, orderEvents by_actor index

## Brand: JORA

Specs: `docs/v2/tasks/brand-jora.md`; the brand decisions are at the top of that file and the guidelines in `docs/v2/brand.md`. It replaces `styling-01.md`. Run J.0 to J.3 in order, one per session; J.4a to J.12b can run in any order after J.3, with J.4a before J.4b.

- [x] J.0 Brand docs — brand.md guidelines, AGENTS and tech-stack point at it, styling-01 superseded
- [x] J.1 Logo artwork
- [x] J.2 Tokens, fonts and name — JORA palette and status tokens, Plus Jakarta Sans + Inter, APP_NAME JORA
- [x] J.3 UI primitives and status tones — Button/Card/StatusChip/Field/Money, STATUS_TONES, simulated payment note
- [x] J.4a Landing: header and hero — logo header, centred hero with step cards on both sides
- [x] J.4b Landing: sections and footer — brand/creator how-it-works, creator cards, CTA band, footer note
- [x] J.5 Sign-in, sign-up and onboarding — logo, raised auth card, Field/Button primitives, role cards
- [x] J.6 Dashboard shell, directory and creator profile — logo nav with active state, Card/Money/StatusChip, directory cards
- [x] J.7 Payment wording and order status — no escrow claims, simulated-payment note, StatusChip tones on lists and timeline
- [x] J.8 Profiles, samples and account — Field/Button/Card on forms, sample review chips
- [x] J.9 Briefs and hiring — sectioned brief form, order-type cards, primitives
- [x] J.10 Order panels: drafts and notes — version cards with chips, primitives, note bubbles
- [x] J.11 Order panels: posting and shipment — Card/StatusChip/Button, refund wording
- [x] J.12a Admin: tabs and lists — segmented tabs, StatusChip/Money/Button on admin lists
- [x] J.12b Admin: reviews, disputes and reports — StatusChip/Money/Button, danger confirmations

## Landing page: chats and how it works

Specs: `docs/v2/tasks/landing-01.md`. Run in order.

- [x] L.1 Random intro chats and Find creators button — made-up chats picked on each load, hero button to sign-up
- [x] L.2 How it works pictures and still cards — four-step order story with two-part payment
- [x] L.3 How it works scroll effect — sticky picture with a fade on desktop, still cards elsewhere

## Flow 01: One brand approval

Specs: `docs/v2/tasks/flow-01.md`. Run in order.

- [ ] F.1 Docs and rules
- [ ] F.2 Shorter draft review
- [ ] F.3 Automatic finish and post reports
- [ ] F.4 Order pages and wording
- [ ] F.5 Remove the old confirmations

## Dashboards: brand and creator home

Specs: `docs/v2/tasks/dashboard-01.md`; the design and decisions are at the top of that file. Run in order, one per session. Commit the Phase 7 changes to `DashboardShell.tsx` before D.2.

- [x] D.1 Home data — orderTurn map, brandHome/creatorHome with needs-you, waiting, setup and toRate, tests
- [x] D.2 Dashboard shell — side menu from 1024px, phone bar with More, Campaigns link for both roles
- [x] D.3 Brand home — needs-you list, next-step card on phones, waiting list, rate card, setup steps
- [x] D.4 Creator home with campaigns — needs-you list with campaign offers, earnings, open campaigns, setup steps

## Phase 7: Polish

Specs: `docs/v2/tasks/phase-7/task-7.N.md`; the phase decisions are at the top of `task-7.1.md`. A lettered part is a section of its number's file (7.2b is in `task-7.2.md`). Run parts in letter order, 7.5a before 7.6a, 7.8 before 7.6b, 7.2 after 7.3 to 7.9, 7.10 after 7.2, and 7.11 last.

- [x] 7.1a Seed script: people and samples — guarded seed:run and seed:clear with demo creators, brands and shared sample objects
- [x] 7.1b Seed script: orders — eight demo orders walked through the state machine, attachable to the owner's accounts, removed by seed:clear
- [x] 7.2a Shared states and error page — LoadingState, EmptyState, ErrorState, error and global-error pages, restyled 404
- [x] 7.2b Mobile and states: public and sign-in pages — landing, directory, profile and auth screens checked at 360px with shared states
- [ ] 7.2c Mobile and states: creator pages
- [ ] 7.2d Mobile and states: brand pages
- [ ] 7.2e Mobile and states: admin lists
- [ ] 7.2f Mobile and states: order panels and activity log
- [x] 7.3a Notifications backend — notifications table, order status and note notifications from transition and messages.send, listMine and mark read
- [x] 7.3b Approval notifications and decision reminders — sample and profile review notifications, hourly day 3 and day 6 brand reminders
- [x] 7.3c Notification bell — live unread count, notification panel and links in the dashboard shell
- [x] 7.4a Preview maker — makePreview records a watermarked 480p copy in the browser, PREVIEW_* config
- [x] 7.4b Previews for order videos — browser-made watermarked 480p preview uploaded next to the original and streamed to brands
- [x] 7.4c Previews for public samples — dropped by the owner on 2026-12-03: public samples need no watermark, so they keep streaming the original. No code changed
- [x] 7.5a Ratings and track record backend — one rating per finished order, trackRecord rebuilt when an order closes, backfill
- [x] 7.5b Ratings and track record UI — rating form on finished brand orders, track record on directory cards and creator pages
- [x] 7.5c Make rating easy to find — rating card at the top of finished orders, "Rate <creator>" on the briefs list
- [ ] 7.6a Item-value caps by trust tier
- [ ] 7.6b Deposit backend
- [ ] 7.6c Deposit UI
- [ ] 7.7a Verification backend
- [ ] 7.7b Verification UI
- [ ] 7.8a Terms and license text
- [ ] 7.8b Record agreement to the terms
- [ ] 7.9 Paid-partnership labeling reminder in the posting checklist
- [ ] 7.10a Language switch and landing page
- [ ] 7.10b Dashboard language
- [ ] 7.11 README, screenshots, architecture diagram, demo video

## Phase 9: Social connections and verified analytics

**To do later:** automatic verified numbers from Meta. Deferred on 2026-12-02. Two new Meta apps offered only Unified login and Facebook login for Instagram, not the Instagram login these specs describe; choose the login method and update the specs before restarting 9.1. Phase 10 view checks (social-integration.md section 20) depend on this connection.

Specs: `docs/v2/tasks/phase-9/task-9.N.md`; the phase decisions are at the top of `task-9.0.md`, and the Meta research, limits and owner decisions are in `docs/v2/social-integration.md`. Owner decisions D1 to D13 answered 2026-11-30 (section 18; all recommendations, D5 thumbnails). Run 9.0, then 9.2 to 9.13 in order; 9.1 is manual and must be done before 9.6.

- [x] 9.0 Docs and rules for social connections — AGENTS.md Meta rule, tech-stack 1/4/5/9, .env.example
- [ ] 9.1 Meta app setup and API checks (manual)
- [ ] 9.2 Social tables, config and token encryption
- [ ] 9.3 Connection core: auth sessions, connections, Meta client
- [ ] 9.4 Instagram connect and the creator's Social accounts page
- [ ] 9.5 Facebook Page connect with Page picker
- [ ] 9.6 Sync engine and Instagram sync
- [ ] 9.7 Facebook Page sync
- [ ] 9.8 Metric calculations and the creator's analytics query
- [ ] 9.9 Creator analytics view
- [ ] 9.10 Social Analytics Preview on the public creator profile
- [ ] 9.11 Self-reported labels
- [ ] 9.12 Data deletion, retention and privacy page
- [ ] 9.13 End-to-end check, security pass and App Review package

## Phase 10: Campaigns, performance pay, wallet and ranks

Specs: `docs/v2/tasks/phase-10/task-10.N.md`; the phase decisions are at the top of `task-10.0.md`. Money rules are in tech-stack.md section 7 ("Campaign orders"), API rules in social-integration.md section 20. Run 10.0 first, then 10.1 to 10.6 in order. 10.7 to 10.9 need Phase 9 (9.2 to 9.8) and 9.1 rows V20 to V23; then 10.11. 10.3, 10.10 and 10.12 can run any time after 10.0; 10.13 after 10.12; 10.14 after 10.5 and 10.12.

- [x] 10.0 Docs and rules for campaigns — AGENTS.md money and Meta rules with the campaign exception
- [x] 10.1 Campaigns backend — campaigns table, campaignTerms validator and checks, create/close/cancel/listMine
- [x] 10.2 Brand campaign pages — campaign form with both pay models, optional target hint and earnings preview; /brand/campaigns list
- [x] 10.3 Creator's preferred pay model — creatorProfiles.preferredPayModel, profile form choice, label on the profile and directory
- [x] 10.4 Open campaigns and applications — applications table, listOpen/apply/withdraw/listMine with limits, /creator/campaigns with the keep-it-up terms
- [x] 10.5 Applicants, invites and campaign orders — campaign fields on orders, listApplicants/offer/reject, applicant cards with preference note, offer on the creator's order page
- [x] 10.6 Campaign money rules — campaign rows in the machine, no split for campaign orders, campaignEarned/campaignTranche and idempotent payCampaign
- [ ] 10.7 Pick the campaign post from the connected account
- [ ] 10.8 Daily campaign check and daily pay
- [ ] 10.9 Campaign completion and aftercare
- [x] 10.10 Creator wallet — withdrawals table, wallet.getMine/withdraw with WITHDRAW_MIN_TAKA, wallet card and history on the earnings page
- [ ] 10.11 Campaign earnings box on the order pages
- [x] 10.12 Ranks — completedOrders counter in the machine, rankFor from RANK_THRESHOLDS, directory and applicant sort, backfill
- [x] 10.13 Rank badges — RankBadge on directory, profile and applicant cards; rank card on the creator dashboard
- [x] 10.14 Suggested creators to invite — listForCampaign by category, rank and engagement with reasons; Top matches with Best match badge and one-tap Invite above applicants
