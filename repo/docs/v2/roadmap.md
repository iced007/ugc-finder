# Roadmap

Each phase ends in something you can demo. Stop after any phase and you still have a working project.

Effort: S = a few days, M = about a week, L = one to two weeks. What is done is tracked in [STATUS.md](STATUS.md). How things work is in [tech-stack.md](tech-stack.md).

| Phase | Name | Effort | Status |
| --- | --- | --- | --- |
| 0 | Foundation | S | done |
| 1 | Accounts and roles | M | done (1.6 awaiting a browser check) |
| 2 | Creator directory and samples | L | next |
| 3 | Briefs and orders | M | |
| 4 | Simulated escrow and state machine | M | |
| 5 | Draft, posting, proof, payout | L | |
| 6 | Admin dashboard | M | |
| 7 | Polish and demo-readiness | M | |
| 8 | Real-world validation (optional) | | |
| 9 | Social connections and verified analytics | L | specs ready; decisions answered |
| 10 | Campaigns, performance pay, wallet and ranks | L | specs ready; 10.7 to 10.9 need Phase 9 |

---

## Phase 0: Foundation (S), done

**Goal:** the project runs locally and deploys.

- Next.js, TypeScript, Tailwind and Convex scaffolded; ESLint, Prettier and strict TypeScript set up.
- Netlify deploys the frontend and Convex cloud the backend.
- Public landing page: hero, how it works, placeholder creator cards, creator and brand CTAs.

**Demo:** a live URL with the landing page.

---

## Phase 1: Accounts and roles (M), done

**Goal:** people can sign up as a creator or a brand.

- Username + Password sign up, sign in and sign out (Convex Auth v2).
- Later (auth phase A, `docs/v2/tasks/auth-email-google.md`): sign-up with username, email and password or Google; sign-in with email or Google (old accounts keep username sign-in); a profile-completion badge.
- One-time role choice after first sign-in; `admin` set by hand.
- Route protection in `proxy.ts` and role checks inside Convex functions.
- Creator profile: display name, bio, categories, price, social accounts.
- Brand profile: business name, Facebook page link, category.
- Shared dashboard shell for creators and brands showing profile state.

**Demo:** sign up as each role, fill in a profile, see role-specific dashboards.

---

## Phase 2: Creator directory and samples (L)

**Goal:** brands can browse approved creators and watch their sample videos.

- Private R2 bucket; presigned uploads and short-lived signed playback through Convex actions.
- Sample upload with progress bar and limits on size, length and format.
- Admin approves or unapproves creators. Only approved creators appear publicly.
- Public creator profile page with samples and social accounts.
- Directory with filters (category, price, platform, followers) and search.

**Depends on:** Phase 1.
**Manual steps:** create a Cloudflare account and R2 bucket, set CORS, create an API token, set four Convex env vars (task 2.1).
**New dependency:** `aws4fetch`.
**Demo:** a creator uploads samples, an admin approves them, a brand filters the directory and watches a sample.

Specs: [tasks/phase-2.md](tasks/phase-2.md).

---

## Phase 3: Briefs and orders (M)

**Goal:** a brand can start an order with a creator.

- Brief form: product, goal, tone, requirements, reference links, deadline.
- Product type on every brief (`none`, `reimbursed`, `keep`, `return_required`) with a declared value for shipped items.
- A few brief templates (product review, unboxing, before/after).
- "Hire this creator" flow: choose an order type (`post_on_page`, `deliver_to_brand`, `both`) and create the order in `draft`, then `awaiting_payment`.
- Creator's incoming orders list (read-only until payment exists).

**Depends on:** Phase 2 (directory and profile page to hire from).
**Demo:** a brand writes a brief, hires a creator, and the creator sees the request.

Accepting and declining move to Phase 4, because the state machine has the creator accept after payment (see tech-stack, section 7).

---

## Phase 4: Simulated escrow and state machine (M)

**Goal:** the money flow works without real money.

- State machine module with tests for every transition in tech-stack section 7, including role checks.
- Ledger table with `hold`, `release`, `fee` and `refund`; fee and split rules from section 7.
- Simulated checkout: the brand "pays", the ledger records a hold, the order moves to `paid_in_escrow`.
- Creator accepts or declines within the accept window.
- Shipment tracking: courier, tracking number, receipt confirmation; the delivery deadline starts at receipt.
- Scheduled timers: accept window, delivery deadline.
- Order detail page with a live status timeline for both sides.

**Depends on:** Phase 3.
**New dependency (ask first):** a test runner, for example `vitest` with `convex-test`.
**Demo:** a brand pays, the creator accepts, funds show as held, and the timeline updates live on both sides.

---

## Phase 5: Draft, posting, proof, payout (L)

**Goal:** the full order loop closes.

- Creator uploads the draft (or, for `deliver_to_brand`, the final video) to R2 with original and preview keys.
- Brand watches the preview and approves, requests changes or opens a dispute.
- Revision loop with version history, limited to `maxFreeRevisions`.
- Post flow: post link and screenshot; the upfront part is paid automatically 48 hours after posting unless the brand reports a problem (planned, Flow 01).
- Live period: the rest is paid automatically at `liveUntil` unless a report is waiting; the insights screenshot is optional (planned, Flow 01). An approved post report refunds what is still held.
- `deliver_to_brand`: payout on approval and the original released to the brand.
- Auto-approve timer: the brand has 48 hours to review a draft or delivered video, with reminders at about 24 and 40 hours, and one free round of changes (planned, Flow 01); a dispute pauses it.
- Creator earnings page (pending and paid). Order notes between brand and creator.

**Depends on:** Phases 2 (R2) and 4.
**Demo:** one complete order from brief to payout, shown live in two browser windows.

---

## Phase 6: Admin dashboard (M)

**Goal:** the operator can see and control everything.

- Lists and filters for all orders, users and creators. (Creator approval itself is built in Phase 2.)
- Ledger view and totals: volume, fees earned.
- Disputes: freeze an order, then refund, partially refund, allow another revision or release.
- Activity log of state changes.

**Depends on:** Phase 5.
**Demo:** an admin views revenue and resolves a disputed order.

---

## Phase 7: Polish and demo-readiness (M)

**Goal:** it looks and feels like a real product.

- Seed script with realistic demo data and sample videos.
- Mobile pass on every page; loading, empty and error states.
- In-app or email notifications for key events.
- Watermarked, lower-quality previews for brand review and public samples.
- Ratings and creator track record (on-time rate, revision rate) in the directory.
- Trust tiers with item-value caps for new creators; deposit for `return_required` items.
- Creator verification video to catch stolen samples.
- Paid-partnership labeling reminder in the creator's posting checklist.
- Terms and license text at checkout, reviewed by a lawyer.
- Bangla/English toggle if time allows.
- README with screenshots, an architecture diagram and a short demo video.

**Demo:** a clean walkthrough anyone can follow from the README.

---

## Phase 8 (optional): Real-world validation

- Landing page test with a small Facebook ad budget to measure cost per lead.
- Handle 3 to 5 real orders by hand and note what breaks.
- Legal check (Digital Commerce Operation Guidelines 2021) before any real money.
- bKash or Nagad integration only after that.
- Automatic post checking through the Meta API once real creators use the platform.

---

## Phase 9: Social connections and verified analytics (L)

**Goal:** brands judge creators on real numbers. A creator can connect an Instagram professional account and a Facebook Page through Meta's official login, and the creator's profile shows **Verified** metrics next to clearly labeled **Self-reported** ones.

- Optional for creators. Connecting happens on Meta's own pages; the platform never asks for a Meta password.
- Instagram (Creator or Business accounts) through Instagram API with Instagram Login. Facebook Pages through Facebook Login for Business, with a Page picker.
- Encrypted tokens, daily sync with backoff, needs-reauth handling, Instagram token refresh.
- Metrics: followers, average Reel views, engagement rate, average reach, recent content with per-post metrics (Instagram); followers and 28-day Page metrics (Facebook). Unavailable metrics are never shown as 0.
- Creator page `/creator/social` to connect, hide, refresh, reconnect and disconnect. Social Analytics Preview on the public profile: identity and followers for everyone, performance for signed-in brands.
- Data deletion callback, purge of broken connections, a privacy page, and an App Review package.

**Depends on:** Phases 1 and 2, and 4.1 (test runner). Recommended after Phase 5 (decision D11).
**Manual steps:** a Meta developer app (Business type) with tester accounts and six Convex env vars (task 9.1).
**External blocker:** real creators can connect only after Meta App Review, Advanced Access and Business Verification, which needs a registered business. Until then the feature works in Development mode for tester accounts.
**Changes a rule:** AGENTS.md allows Meta APIs for profile analytics only; proof of posting stays manual (task 9.0).
**Demo:** a tester creator connects Instagram and a Facebook Page, and a brand sees the Verified block with metrics and recent content on the creator's profile.

Specs: [tasks/phase-9/](tasks/phase-9/task-9.0.md). Research, API limits and open decisions: [social-integration.md](social-integration.md).

---

## Phase 10: Campaigns, performance pay, wallet and ranks (L)

**Goal:** a brand posts a campaign at its own price, invites creators or lets them apply, and pays each one either a fixed price (earned day by day while the post is up, plus an optional bonus at a view target) or per 1,000 views. View counts come from the Meta API, never screenshots. Earnings land in a wallet that can be withdrawn from ৳1,000. Creators move up ranks (10, 20, 40, 80, 160 completed orders), and higher ranks are shown first.

- Campaigns built on an existing brief: platforms, slots, apply-by date, a default pay model and terms, and an optional view target ("A view target encourages more engagement with your product").
- Creators set a preferred pay model on their profile. Brands see it and choose the model per creator when they accept an application or invite a creator.
- Each accepted creator gets an ordinary `post_on_page` order with the terms copied onto it, reusing pay, accept, shipping, draft and revision.
- The creator picks the post from their connected account. A daily API check pays the days live and the views, and catches a deleted video (refund of the rest and a mark on the profile).
- Creators agree to keep the video up at all times; deletions after completion are watched for `CAMPAIGN_AFTERCARE_DAYS` and only mark the profile.
- Wallet and simulated withdrawals for all earnings. Rank badges, and the directory and applicant lists sorted by rank.
- "Top matches" on each campaign: the best-fitting, highest-ranked, most engaging creators with one-tap Invite, shown first to encourage invites.

**Depends on:** Phases 5 and 6; Phase 9 (9.2 to 9.8) before 10.7 to 10.9.
**External blocker:** the same as Phase 9, plus App Review for the new purpose (social-integration.md section 9). Facebook campaigns only if 9.1 confirms video views (V20, V21).
**Changes a rule:** AGENTS.md money and Meta rules get a campaign exception (task 10.0).
**Demo:** a brand posts a campaign, invites one creator and accepts another's application with a different pay model; a tester creator's Reel earns daily on the order page; the wallet unlocks at ৳1,000; a directory card shows a rank badge.

Specs: [tasks/phase-10/](tasks/phase-10/task-10.0.md). API details: [social-integration.md](social-integration.md) section 20.

---

## Phase 11: iOS app for creators (L)

**Goal:** creators run their whole side of JORA from a native iOS app: sign in, profile, samples, orders from accept to post link, and earnings. The app uses the same Convex backend and Clerk users as the website. Brands, admin and payments stay on the web for now.

- The repo becomes an npm workspace: `apps/web` (Next.js), `apps/mobile` (Expo), `packages/backend` (Convex). Deploys are updated to match.
- Expo Router app with JORA's colours and type, Clerk sign-in (email, Google, Apple) and the creator-only gate.
- Native video pick or record, R2 upload with progress, and signed playback for samples and drafts.
- TestFlight builds through EAS.

**Depends on:** Phases 5 and 10.10 (the wallet); no backend changes.
**External blocker:** an Apple Developer Program membership, and App Store review for the public release.
**Changes a rule:** mission.md non-goal and tech-stack.md "no native apps" (task 11.0).
**Demo:** a creator accepts an order, uploads the draft and submits the post link from an iPhone while the brand follows along on the website.

Specs: [tasks/phase-11/](tasks/phase-11/task-11.0.md).

---

## If time runs short

1. Phases 0 to 2: a creator marketplace with a directory.
2. Phases 3 to 5: a real transaction flow, the core of the portfolio piece.
3. Phase 6: the operator side.
4. Phase 7: presentation.

## Risks to watch

- **Video upload and playback** is where time is most likely lost. It is built early, in Phase 2.
- **State machine bugs** around money. Write the tests before the UI (Phase 4).
- **Scope creep.** Ad management, scripts and content calendars stay out.
- **Proof of posting is manual.** No scraping or Meta API checks in this version. (Phase 9 uses Meta APIs only for creator profile analytics.)
- **Meta approval (Phase 9).** App Review and Business Verification decide whether real creators can connect. Build and demo in Development mode first.
