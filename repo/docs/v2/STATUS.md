# Status

The checklist. Tick a task and add a one-line note at the end of every task (each spec gives the exact **STATUS line**). Sessions start from this file instead of re-reading the repo.

What to build for each task is in `docs/v2/tasks/phase-N.md`. A task with no spec there must not be started.

**Current focus:** Next: PB.0 Docs for the bKash sandbox. FAQ 01: FQ.3 on main.\
Last done: CF.1 on main and CF.2 on waiting. Not verified: the beacon on jora.bd after the cPanel deploy and visits in the Cloudflare dashboard.\
Older unverified checks: git history of this file.
**Open issues:** the items in [known-issues.md](known-issues.md). Check the issues list before a task that touches the same files.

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
- [x] 1.6 Dashboard styling for creators and brands — Built: shared DashboardShell, profile status and stat cards; typecheck and lint pass.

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
- [x] B.14 Shorter accept window — creators accept within 24 hours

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
- [x] A.9 Lock the email for Google-only accounts — users.signedUpWith set on Google sign-up and backfilled; email shown read-only with a Google note

## Auth: Clerk

Specs: `docs/v2/tasks/auth-clerk.md`. One task per session, in order; C.2a to C.2c can run in any order after C.1. Deploy nothing until C.3, C.4 and C.5 are all done.

- [x] C.0 Docs for Clerk auth — stack lines, tech-stack 1/3/5, this phase listed
- [x] C.1 Clerk in Convex — Clerk JWT provider, users.clerkId, svix webhook, shared getAuthUserId
- [x] C.2a Shared getAuthUserId, batch a — import swap only
- [x] C.2b Shared getAuthUserId, batch b — import swap only
- [x] C.2c Shared getAuthUserId, batch c — import swap only
- [x] C.3 Clerk in Next.js — ClerkProvider, ConvexProviderWithClerk, clerkMiddleware proxy, token shim
- [x] C.4 Sign-in and sign-up screens — Clerk SignIn/SignUp with brand appearance, Clerk sign-out
- [x] C.4b Card sign-up face — Clerk email + password with code, in the card style
- [x] C.4c Card sign-in face — Clerk password sign-in, second step and reset, in the card style
- [x] C.4d Flip card on Clerk — card swapped in, three providers and callback route
- [x] C.5 Email settings and account deletion — Clerk UserProfile, Clerk user deleted with the profile
- [x] C.6 Clear the old test accounts — dev data cleared, owner-confirmed
- [x] C.7a Remove Convex Auth: backend — Convex trusts only Clerk
- [x] C.7b Remove Convex Auth: pages and components — old pages, forms and routes deleted
- [x] C.7c Tests use Clerk identities — asUser helper in convex/test/identity.ts
- [x] C.8 Production cutover
- [x] C.9 Sign-in methods on the Profile page — Email and sign-in section lists email, Google and Facebook from Clerk

## Payments: SSLCommerz sandbox

Specs: `docs/v2/tasks/payments-sslcommerz.md`. One task per session, in order.

- [x] P.0 Docs for the SSLCommerz sandbox — rules, tech-stack 1/5/7/8, .env.example
- [x] P.1 Payments table and checkout start — payments table, sandbox session helper, startCheckout action
- [x] P.2 Confirm a validated payment — system checkout move, holdOrder helper, idempotent applyValidation with tests
- [x] P.3 SSLCommerz callback routes — ipn, success, fail and cancel HTTP routes with validation and redirects
- [x] P.4 Brand checkout button and return banner — pay through the SSLCommerz sandbox page, result banner

## Payments: bKash sandbox

Specs: `docs/v2/tasks/payments-bkash.md` (draft, needs the owner's approval). Replaces SSLCommerz checkout; SSLCommerz code stays switched off. One task per session, in order. PB.1 to PB.5 need bKash sandbox credentials.

- [ ] PB.0 Docs for the bKash sandbox
- [ ] PB.1 bKash client and token store
- [ ] PB.2 Start a bKash checkout
- [ ] PB.3 Execute and confirm a bKash payment
- [ ] PB.4 bKash callback route and reconcile
- [ ] PB.5 Pay with bKash button

## Payouts: getting money to creators

Specs: `docs/v2/tasks/payouts-01.md`. One task per session, in order.

- [x] W.0 Docs for manual payouts — withdrawals as admin-paid requests, PAYOUT_DUE_DAYS, payout notification
- [x] W.1 Payout requests backend — requested/paid/rejected withdrawals, admin markPaid and reject, payout notifications, tests
- [x] W.2 Admin payout queue — open withdrawals with full number, mark paid with reference, reject with note
- [x] W.3 Creator payout status — requested, paid and rejected rows, payout notifications
- [x] W.4 A payout is recorded once — transaction ID as idempotency key, repeat mark paid is a no-op, one reference per withdrawal

## Profiles: required fields, private details and the brief gate

Specs: `docs/v2/tasks/brand-profile-01.md`; the decisions are at the top of that file. Run BP.1 first. BP.3 needs BP.2; BP.5 needs BP.4; BP.8 needs BP.7; BP.9 needs BP.8; the others can run in any order after BP.1.

- [x] BP.1 Shared profile rules — profile limits in config, assertPlatformUrl, PAYOUT_METHODS
- [x] BP.2 Brand profile: social links, private email and phone — four platform-checked links with at least one required, private brandEmail and contactPhone, isBrandProfileComplete
- [x] BP.3 Block briefs until the brand profile is complete — ConvexError gate in briefs.create, profileStatus uses the helper, BriefForm profile prompt
- [x] BP.4 Creator profile: required social, no duplicates, private phone — at least one platform-checked account, each platform once, private contactPhone, isCreatorProfileComplete
- [x] BP.5 Creator shipping address for product orders — private shippingAddress, required to accept keep and return_required orders, shown to that order's brand in ShipmentPanel
- [x] BP.6 Payout number for withdrawals — bKash, Nagad or Rocket number on the creator profile, masked in the wallet, required to withdraw
- [x] BP.7 Brand logo — private R2 logo with presigned upload and role-checked signed URL, shown on the brand form and creator order page
- [x] BP.8 Creator photo: upload — private R2 photo, role-checked getUrls, Avatar component, photo on the creator form
- [x] BP.9 Creator photo: show it everywhere — Avatar on directory, landing, public page, applicant, brand order and admin review cards

## Fixes 02: campaign slots, inviting creators, readable errors

Specs: `docs/v2/tasks/fixes-02.md`. F.1 and F.2 any time. F.3 before F.3b; F.4a to F.4c any order.

- [x] F.1 Campaigns need at least 3 applications — CAMPAIGN_MIN_SLOTS 3 in create, Zod and the form
- [x] F.2 Invite a creator by name — name search over listPublic in InviteCreator, offer shows the creator's name
- [x] F.3 One helper for readable errors — lib/userError.ts userMessage used by the brand forms
- [x] F.3b One helper for readable errors — and by the creator, order, account and auth forms
- [x] F.4a Throw ConvexError for user-facing messages — order functions
- [x] F.4b Throw ConvexError for user-facing messages — campaign functions and shared helpers
- [x] F.4c Throw ConvexError for user-facing messages — profile and brief functions

## Timers 01: each step's clock starts when the last step is approved

Specs: `docs/v2/tasks/timers-01.md`; decisions at the top (rewritten 2026-12-04: brand-set draft days, 20-hour revision and 25-hour post clocks, extensions). Confirm the proposed numbers at the top of the spec before T.0. Run T.0 to T.6 in order, one per session.

- [x] T.0 Docs and rules for step clocks — tech-stack 4, 5, 7 and 9 describe draft days, hour clocks, extensions and overdue cancel
- [x] T.1 Draft time on the brief — briefs.draftDays with range check, field on the brief and campaign forms
- [x] T.2 Draft clock from the brief's draft time — deliveryDeadline = start + draftDays, brief deadline no longer used
- [x] T.3 Revision and post clocks with warnings — stepDueAt set in transition, warnStepOverdue notifies both sides, brand cancelOverdue with full refund
- [x] T.4 More time: requests and extensions — extensions.request/grant/decline move the draft or revision clock
- [x] T.5 Creator order page clocks — due times, late line, Ask for more time
- [x] T.6 Brand order page clocks — due times, request answers, Give more time, Cancel and refund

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
- [x] J.13 Hero headline in Octopia Neue — next/font/local font-hero, accent-ink second line, eyebrow removed, brand.md Display row

## Motion: buttons and interface

Specs: `docs/v2/tasks/motion-01.md`; the decisions are at the top of that file. Run M.0, then M.1. M.2 to M.5 (cards, menus and panels, lists, success feedback) get specs after M.1. M.6 to M.9 (skeletons, error shake, number pop-in, label swaps) are in `docs/v2/tasks/motion-02.md`.

- [x] M.0 Motion rules in the brand guide — playful buttons, 200ms soft easing, hover-only media query, reduced motion, button variants
- [x] M.1 Button motion, focus ring, loading and danger — lift and press, arrow swap on hero and header, growing focus ring, loading and danger variants
- [x] M.2 Linked cards rise on hover — creator directory cards lift 2px with a deeper shadow; plain cards stay still
- [x] M.3 Panels, the More menu and dialogs fade in — bell panel drops in, More rises from the bar, dialogs rise with a fading backdrop and fade out
- [x] M.4 Dashboard lists fade in — home "Needs you" and "Waiting" lists and creator orders rise in once, 40ms apart
- [x] M.5 Success feedback — profile saves confirm on the button and with a drawn tick; sent offers show the tick and the applicant card glows
- [x] M.6 Skeleton loading and reveal — still placeholder rows on the creator and brand homes and creator orders; rows rise in
- [x] M.7 Error shake — fields shake once with a red border when an error appears; message fades in
- [x] M.8 Number pop-in — creator earnings totals and wallet balance pop in and pop again when they change
- [x] M.9 Button label swaps — changed button labels rise into place; none on page load

## Landing page: chats and how it works

Specs: `docs/v2/tasks/landing-01.md`. Run in order.

- [x] L.1 Random intro chats and Find creators button — made-up chats picked on each load, hero button to sign-up
- [x] L.2 How it works pictures and still cards — four-step order story with two-part payment
- [x] L.3 How it works scroll effect — sticky picture with a fade on desktop, still cards elsewhere

## Flow 01: One brand approval

Specs: `docs/v2/tasks/flow-01.md`. Run in order.

- [x] F.1 Docs and rules — one brand approval, automatic payment unless a report is waiting
- [x] F.2 Shorter draft review — 48 hours, reminders at 24 and 40 hours, one free revision
- [x] F.3 Automatic finish and post reports — live orders complete at liveUntil, reports on posted orders stop payment
- [x] F.4 Order pages and wording — payment dates and Report a problem replace the confirm buttons
- [x] F.5 Remove the old confirmations — payment moves after the draft are system only

## Dashboards: brand and creator home

Specs: `docs/v2/tasks/dashboard-01.md`; the design and decisions are at the top of that file. Run in order, one per session. Commit the Phase 7 changes to `DashboardShell.tsx` before D.2.

- [x] D.1 Home data — orderTurn map, brandHome/creatorHome with needs-you, waiting, setup and toRate, tests
- [x] D.2 Dashboard shell — side menu from 1024px, phone bar with More, Campaigns link for both roles
- [x] D.3 Brand home — needs-you list, next-step card on phones, waiting list, rate card, setup steps
- [x] D.4 Creator home with campaigns — needs-you list with campaign offers, earnings, open campaigns, setup steps

## Order page

Specs: `docs/v2/tasks/order-page-01.md`; the owner decision is at the top of that file.

- [x] O.1 Order page tabs — Next step, Messages, Timeline and Details tabs, chat column from 1024px

## Phase 7: Polish

Specs: `docs/v2/tasks/phase-7/task-7.N.md`; the phase decisions are at the top of `task-7.1.md`. A lettered part is a section of its number's file (7.2b is in `task-7.2.md`). Run parts in letter order, 7.5a before 7.6a, 7.8 before 7.6b, 7.2 after 7.3 to 7.9, 7.10 after 7.2, and 7.11 last.

- [x] 7.1a Seed script: people and samples — guarded seed:run and seed:clear with demo creators, brands and shared sample objects
- [x] 7.1b Seed script: orders — eight demo orders walked through the state machine, attachable to the owner's accounts, removed by seed:clear
- [x] 7.2a Shared states and error page — LoadingState, EmptyState, ErrorState, error and global-error pages, restyled 404
- [x] 7.2b Mobile and states: public and sign-in pages — landing, directory, profile and auth screens checked at 360px with shared states
- [ ] 7.2c Mobile and states: creator pages
- [ ] 7.2d Mobile and states: brand pages
- [ ] 7.2e Mobile and states: admin lists
- [x] 7.2f Mobile and states: order panels and activity log — order panels, video player and activity log checked at 360px with shared states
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

**To do later:** automatic verified numbers from Meta. Deferred on 2026-12-02. Login method chosen on 2026-12-08: Instagram is read through Facebook Login, one connect for the Page and its linked Instagram account (D2 at the top of `task-9.0.md`); the Phase 9 specs are updated. Phase 10 view checks (social-integration.md section 20) depend on this connection.

Specs: `docs/v2/tasks/phase-9/task-9.N.md`; the phase decisions are at the top of `task-9.0.md`, and the Meta research, limits and owner decisions are in `docs/v2/social-integration.md`. Owner decisions D1 to D13 answered 2026-11-30 (section 18; all recommendations, D5 thumbnails). Run 9.0, then 9.2 to 9.13 in order; 9.1 is manual and must be done before 9.6.

- [x] 9.0 Docs and rules for social connections — AGENTS.md Meta rule, tech-stack 1/4/5/9, .env.example
- [ ] 9.1 Meta app setup and API checks (manual)
- [ ] 9.2 Social tables, config and token encryption
- [ ] 9.3 Connection core: auth sessions, connections, Meta client
- [ ] 9.4 Meta connect backend (Page and Instagram)
- [ ] 9.5 Social accounts page and Page picker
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

## Design v2: app pages

Specs: `docs/v2/tasks/design-v2.md`; the decisions are at the top of that file. Run V.0, then V.1 to V.3 in order. V.4 to V.15 can run in any order after V.3, except V.5 after V.4 and V.7, V.8a, V.8b in that order. One task per session. Afterwards `brand.md` needs a full rewrite to match the adopted brand v2 (needs its own spec).

- [x] V.0 Docs for design v2 — brand.md v2 tokens, Live and row rules, held wording; D.2/D.4 marked replaced
- [x] V.1 Colour tokens and the logo dot — v2 values for the existing tokens, live/field/thread tokens, pink record dot
- [x] V.2 Live pill, dates and link rows — live tone, formatDate, RowLink, field borders
- [x] V.3 App shell — sidebar from 768px, five-tab phone bar without More, navy bell badge, Sign out on Profile
- [x] V.4 Brand home — needs-you rows with one primary action, Your money card, waiting rows as links
- [x] V.5 Creator home — needs-you rows, earnings card with next payment, waiting rows; campaigns and rank off home
- [x] V.6 Briefs list — order rows with dates, pills and one primary action
- [x] V.7 Campaigns list — campaign cards with apply count, past campaigns section
- [x] V.8a New campaign page — form on /brand/campaigns/new with back link and cancel
- [x] V.8b New campaign form controls — slot stepper, platform and pay-model radio cards with focus rings
- [x] V.9 Find creators — price chips from PRICE_FILTER_BANDS, restyled filters and cards
- [x] V.10 Brand profile — Logo, About and Social links sections, one Save
- [x] V.11 Creator orders — open order cards with one primary action, past orders section
- [x] V.12 Creator campaigns — open campaign rows with places left, application cards with pitch
- [x] V.13 Creator earnings — ready to withdraw card, still to come rows, payout radio cards
- [x] V.14 Creator samples — count line, upload card, sample grid with review pills
- [x] V.15 Order tracker — OrderProgress steps and money row on Next step for post_on_page orders

## Landing v2: the landing page in brand v2

Specs: `docs/v2/tasks/landing-v2.md`; the decisions are at the top of that file. Run after design-v2 V.2. LV.0, then LV.1, then LV.2; LV.3 to LV.5 can run in any order after LV.1. One task per session.

- [x] LV.0 Docs for landing v2 — rickshaw tokens, Display row, intro and match rules, tracker scroll exception
- [x] LV.1 Rickshaw tokens, intro recolour and hero copy — night/pink-light/marigold, marigold and night-outline buttons, pink map, night header
- [x] LV.2 The intro ends on the match — dhaka and replyB joined by marigold threads, header from the start, scroll skips
- [x] LV.3 How it works in kantha — navy numbers, pink record dot, one heading size, two-part step 4
- [x] LV.4 Your money waits for the post — example tracker with scroll-filled dots, no amounts, replaces creator cards
- [x] LV.5 Dark ending — night sign-up section with marigold and outline buttons, night footer
- [x] LV.6 Footer with links and the river scene — link columns, hidden links for unbuilt pages, lazy one-colour Buriganga SVG
- [ ] LV.7 How it works as a circle selector — dropped by the owner 2026-12-16; the LV.3 How it works stays

## SEO: search visibility

Specs: `docs/v2/tasks/seo.md`. The `waiting` branch has S.1 and the JSON-LD only.

- [x] S.1 Site metadata, robots and sitemap — NEXT_PUBLIC_SITE_URL, titles, canonicals, robots.ts, sitemap.ts
- [x] S.2 Creator sitemap and structured data — listForSitemap, creator URLs in sitemap, Organization JSON-LD

## Security: headers

Specs: `docs/v2/tasks/security-headers.md`. Live only after `main` is merged into `waiting` and deployed.

- [x] SH.1 Security headers and HTTPS only — HSTS, nosniff, frame-ancestors, referrer and permissions policies, report-only CSP, no X-Powered-By

## Phase 11: iOS app for creators

Specs: `docs/v2/tasks/phase-11/task-11.N.md`; the phase decisions are at the top of `task-11.0.md`. Run 11.0, then 11.1 and 11.2 (11.2b on the `waiting` branch after main is merged into it), then 11.3 and 11.4, then 11.5 to 11.9 in any order, then 11.10 and 11.11.

- [x] 11.0 Docs and rules for the iOS app — mission, tech-stack and agent rules allow the Expo app and the monorepo
- [x] 11.1 Monorepo — apps/web and packages/backend as npm workspaces, @/convex alias, split env examples
- [x] 11.2 Deploy files after the move — Netlify, Vercel and server.js build apps/web and deploy packages/backend
- [ ] 11.2b cPanel workflow on the waiting branch
- [x] 11.3 Expo app scaffold — apps/mobile with Expo Router, brand tokens and a live Convex query
- [x] 11.4 Sign-in and creator gate — Clerk email and Google, username and creator role onboarding, web-only screen for brands
- [x] 11.5a Creator home — greeting, approval pill, dashboard numbers and setup card on the Home tab (profile step opens jora.bd until 11.5b)
- [x] 11.5b Creator profile form — native profile screen with Zod schema, inline errors, Saved message; Home steps open it
- [x] 11.5c Profile photo — square-crop picker, upload through createUpload and confirm, photo from getUrls
- [x] 11.6 Samples in the app — pick or record, R2 upload with progress and retry, signed playback, delete
- [x] 11.7 Orders in the app — grouped list with countdown, order page with brief, timeline and money, accept and decline
- [x] 11.8 Order work in the app — receipt, drafts with change requests and playback, post link with proof screenshots (draft upload stays on jora.bd: it needs the web's watermarked preview; insights, removal and more time stay web-only, owner decision 2026-12-15)
- [x] 11.9 Earnings in the app — totals, per-order lines, wallet history, payout details and withdraw from the minimum
- [ ] 11.10 App identity and TestFlight build
- [x] 11.11 Sign in with Apple — native Apple button with Clerk on both auth screens
- [x] 11.12a Native tab bar and tokens — Liquid Glass NativeTabs with SF Symbols, Profile and Payout pushed over the tabs, canvas colour tokens
- [x] 11.12b Rows, Home and timeline — canvas order rows with Live pulse, Home greeting and pill, thread-red timeline
- [x] 11.12c Welcome and Matched — night Welcome intro once per install, Matched moment after accepting
- [x] 11.12d Brand fonts — Plus Jakarta Sans titles and Inter text, loaded at start behind the splash screen
- [x] 11.12e Board shell — five tabs, collapsing large title, glass ⋯ menu
- [x] 11.12f Home board — Needs you card, Held for you, grouped orders
- [x] 11.12g Orders board — Active/Done switch, grouped rows, order as a sheet
- [x] 11.12h Profile tab — avatar, handle and settings rows
- [x] 11.12i Briefs and Chat tabs — open briefs from campaigns, order notes as chats

## Brief price and offers

Spec: `docs/v2/tasks/brief-price.md`.

- [x] NP.1 Brief price — optional briefs.price within the creator price limits, brief form field, list label
- [x] NP.2 Offer status — offered status and rows, pay-window expiry, system start after payment, labels
- [x] NP.3 Offer mutations — create as offer, accept, counter with cap, decline, withdraw, offer and pay timers, start on payment
- [x] NP.4 Brand offer UI — price in the hire form, shared OfferPanel, pay-by time
- [x] NP.5 Creator offer UI — answer offers on the order page, offer rows in the list, app hint

## QA 01: fixes from the agent test run

Specs: `docs/v2/tasks/qa-01.md`. Any order, except QA.7a before QA.7b; QA.3, QA.4 and QA.7b change the schema.

- [x] QA.1 Order money after a dispute — dispute-settled step, refund split spelled out, creator net shown to brand
- [x] QA.2 Failed sample uploads — pending row deleted on failure, no review chip on unfinished rows
- [x] QA.3 Post report reason — removalReason saved and shown to admin, report and dispute copy fixed
- [x] QA.4 Campaign application states — order-aware labels, not-picked notice, platform required
- [x] QA.5 Brief, hire and ship forms — product only when shipped, required labels, order-page names for hire options, phone prefill
- [x] QA.6a Creator profile — public page link, payout number on profile and earnings
- [x] QA.6b Onboarding and badge — one-click username, badge names what is missing, no business-name prefill
- [x] QA.7a Upload during preview — original uploads while the preview records, pending delivery cancelled on failure (Slow 4G times not measured: needs sign-in)
- [x] QA.7b Delivery cleanup — cron removes pending deliveries older than an hour and their files

## FAQ 01: anyone can hire anyone

Specs: `docs/v2/tasks/faq-01.md`; the owner decisions are at the top of that file. FQ.1 and FQ.3 on `main` in any order; FQ.2, then FQ.4, on `waiting` after FQ.1 (`waiting` has its own layout; see the spec). One task per session.

- [x] FQ.1 FAQ page — /faq with rickshaw band, section index and 18 questions; FAQ replaces How it works in the footer; sitemap entry; theme-color
- [x] FQ.2 FAQ page on the waitlist site — FQ.1 ported to waiting, waitlist intro and links, not-open-yet answer
- [ ] FQ.3 Hiring wording on the role choice
- [x] FQ.4 One waitlist button and the FAQ in the hero — Join the waitlist plus Read the FAQ, I want to hire on the form and footer

## Analytics

Specs: `docs/v2/tasks/analytics.md`. CF.1 on `main`, CF.2 on `waiting`.

- [x] CF.1 Cloudflare Web Analytics beacon — production-only beacon in the root layout, two hosts added to the CSP
- [x] CF.2 Beacon on the waitlist site — CF.1 on waiting
