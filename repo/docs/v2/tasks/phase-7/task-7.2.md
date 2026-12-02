# 7.2 Mobile pass; loading, empty and error states

Decisions: task-7.1.md. Run 7.2a first; 7.2b to 7.2f can then run in any order.

**The check** used in 7.2b to 7.2f. For each screen in the part:
1. At 360px wide: no horizontal page scroll, no cut-off text, and every link, button and input at least 44px high.
2. Loading: shows `LoadingState` (or a server-rendered page), never a blank area.
3. Empty: shows `EmptyState` with one line and, where there is a clear next step, a link to it.
4. Error: a failed save shows a readable message with `role="alert"` and leaves the form filled in and usable.

Change only files that fail, and only what fails. A failure in a file outside the part is reported in the final reply, not fixed.

## 7.2a Shared states and error page

**Goal:** one set of loading, empty and error blocks, and a friendly page when something crashes.

**Reads:** task-7.1.md decisions; brand.md (Colour, Shape, Voice); components/ui/Button.tsx, components/ui/Card.tsx, app/layout.tsx, app/not-found.tsx

**Build:**
- `components/ui/States.tsx`: `LoadingState({ label })` (`role="status"`, still under reduced motion), `EmptyState({ title, text?, action? })` and `ErrorState({ text, onRetry? })` (`role="alert"`).
- `app/error.tsx`: client error page with `ErrorState`, "Try again" (calls `reset`) and a link home. It logs the error to the console and never shows its message.
- `app/global-error.tsx`: the same for a root layout crash, with its own `<html>` and `<body>`.
- `app/not-found.tsx`: uses the same look, with links to `/` and `/creators`.

**Files:** components/ui/States.tsx, app/error.tsx, app/global-error.tsx, app/not-found.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** an error page breaks the instant or prerender checks

**Acceptance:**
- An unknown URL shows the 404 page with both links.
- With a temporary `throw` in a page (removed afterwards), the error page shows, "Try again" retries, and the thrown message is not visible.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2a Shared states and error page — LoadingState, EmptyState, ErrorState, error and global-error pages, restyled 404`

**Out of scope:** using the blocks on other screens (7.2b to 7.2f), error reporting services.

## 7.2b Mobile and states: public and sign-in pages

**Goal:** public and sign-in pages pass the check at the top of this file.

**Reads:** this file's check; brand.md (Colour, Type, Shape); components/ui/States.tsx; the files below

**Build:**
- Screens to check: `/`, `/creators`, `/creators/<id>`, `/signin`, `/signup`, `/onboarding`, `/forgot-password`.
- Fix what fails, with the blocks from `components/ui/States.tsx`.

**Files** (only those that fail): components/landing/IntroHero.tsx, components/landing/Header.tsx, app/creators/page.tsx, app/creators/[profileId]/page.tsx, components/directory/DirectoryFilters.tsx, components/auth/AuthForm.tsx, components/auth/RoleChoice.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in with a new account for /onboarding
**Stop and ask if:** a fix needs a Convex change or a file not listed

**Acceptance:**
- Every screen above passes the check; the final reply lists what was fixed and any screen that could not be opened.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2b Mobile and states: public and sign-in pages — landing, directory, profile and auth screens checked at 360px with shared states`

**Out of scope:** redesigns, new copy, other screens.

## 7.2c Mobile and states: creator pages

**Goal:** creator pages pass the check at the top of this file.

**Reads:** this file's check; brand.md (Colour, Type, Shape); components/ui/States.tsx; the files below

**Build:**
- Screens to check: `/creator`, `/creator/profile`, `/creator/samples`, `/creator/orders`, `/creator/orders/<id>`, `/creator/earnings`.
- Fix what fails, with the blocks from `components/ui/States.tsx`.

**Files** (only those that fail): app/creator/page.tsx, components/creator/CreatorProfileForm.tsx, components/creator/SampleList.tsx, components/creator/SampleUploader.tsx, components/creator/IncomingOrderList.tsx, components/creator/CreatorOrderView.tsx, components/creator/EarningsView.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator, once with data and once without
**Stop and ask if:** a fix needs a Convex change or a file not listed

**Acceptance:**
- Every screen above passes the check; the final reply lists what was fixed and any screen that could not be opened.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2c Mobile and states: creator pages — creator dashboard, profile, samples, orders and earnings checked at 360px with shared states`

**Out of scope:** redesigns, new copy, other screens.

## 7.2d Mobile and states: brand pages

**Goal:** brand pages pass the check at the top of this file.

**Reads:** this file's check; brand.md (Colour, Type, Shape); components/ui/States.tsx; the files below

**Build:**
- Screens to check: `/brand`, `/brand/profile`, `/brand/briefs`, `/brand/briefs/new`, `/brand/hire/<id>`, `/brand/orders/<id>`.
- Fix what fails, with the blocks from `components/ui/States.tsx`.

**Files** (only those that fail): app/brand/page.tsx, components/brand/BrandProfileForm.tsx, app/brand/briefs/page.tsx, components/brand/BriefForm.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/HireForm.tsx, components/brand/BrandOrderView.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand, once with data and once without
**Stop and ask if:** a fix needs a Convex change or a file not listed

**Acceptance:**
- Every screen above passes the check; the final reply lists what was fixed and any screen that could not be opened.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2d Mobile and states: brand pages — brand dashboard, profile, briefs, hire and order pages checked at 360px with shared states`

**Out of scope:** redesigns, new copy, other screens.

## 7.2e Mobile and states: admin lists

**Goal:** admin lists pass the check at the top of this file.

**Reads:** this file's check; brand.md (Colour, Type, Shape); components/ui/States.tsx; the files below

**Build:**
- Screens to check: every view in the `/admin` menu except Activity log.
- Fix what fails, with the blocks from `components/ui/States.tsx`.

**Files** (only those that fail): components/admin/AdminDashboard.tsx, components/admin/CreatorReviewList.tsx, components/admin/DisputeList.tsx, components/admin/LedgerView.tsx, components/admin/OrderList.tsx, components/admin/RemovalReportList.tsx, components/admin/UserList.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as an admin
**Stop and ask if:** a fix needs a Convex change or a file not listed

**Acceptance:**
- Every screen above passes the check; the final reply lists what was fixed and any screen that could not be opened.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2e Mobile and states: admin lists — admin lists checked at 360px with shared states`

**Out of scope:** redesigns, new copy, other screens.

## 7.2f Mobile and states: order panels and activity log

**Goal:** order panels and the activity log pass the check at the top of this file.

**Reads:** this file's check; brand.md (Colour, Type, Shape); components/ui/States.tsx; the files below

**Build:**
- Screens to check: the delivery, post, shipment, notes and timeline blocks on both order pages at several statuses, video playback, and the admin Activity log.
- Fix what fails, with the blocks from `components/ui/States.tsx`.

**Files** (only those that fail): components/orders/DeliveryPanel.tsx, components/orders/PostPanel.tsx, components/orders/ShipmentPanel.tsx, components/orders/OrderNotes.tsx, components/orders/OrderTimeline.tsx, components/video/SignedVideo.tsx, components/admin/ActivityLog.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand, a creator and an admin, with seeded orders (7.1b)
**Stop and ask if:** a fix needs a Convex change or a file not listed

**Acceptance:**
- Every screen above passes the check; the final reply lists what was fixed and any screen that could not be opened.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.2f Mobile and states: order panels and activity log — order panels, video player and activity log checked at 360px with shared states`

**Out of scope:** redesigns, new copy, other screens.
