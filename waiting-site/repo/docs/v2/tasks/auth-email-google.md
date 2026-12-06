# Auth: email, username and Google

Goal of the phase: new users sign up with a username, email and password (or with Google), and sign in with their email or Google. Old username-only accounts keep signing in with their username. Every new account has a verified email the app can write to. A small badge across the site tells users with an incomplete profile to finish it.

Decisions behind this phase (read once; each spec repeats what it needs):

- **Methods.** Convex Auth v2 Email + Password and Google, both inside `@convex-dev/auth` 2.x. Docs: https://docs.convex.dev/auth/convex-auth/methods/email-password, https://docs.convex.dev/auth/convex-auth/methods/oauth, https://docs.convex.dev/auth/convex-auth/ssr-nextjs/methods.
- **One password per account.** The only password credential for new accounts is Email + Password. The username is a unique handle on `users.username` (index `by_username`), not a second Convex Auth credential: two credentials would mean two passwords, and an email reset would leave the username password unchanged.
- **Sign-in is email or Google.** The username is a unique handle (shown in the app, pre-fills the profile name), not a sign-in identifier. Old username-only accounts (no `email`) sign in through the existing username-password form behind "Signed up with a username?". Username sign-in for email accounts was dropped (see A.2): Convex Auth's Next.js sign-in proxy cannot be called with a request built on the server, and the other ways would expose emails or rely on undocumented internals.
- **Usernames.** `USERNAME_MIN_CHARS` to `USERNAME_MAX_CHARS` long, letters, digits and `_`, stored lowercase, unique. Email sign-up checks availability live and keeps the username in `sessionStorage`; `/validate-email` saves it with `users.setUsername`, because the link has to be opened in the same browser. Google sign-ups, and anyone whose username is still missing, pick one on `/onboarding` before the role.
- **Email sending.** Resend through the `@convex-dev/resend` component (the one new dependency). Convex env: `RESEND_API_KEY`, `SENDER_EMAIL` (on a domain verified in Resend), `SENDER_NAME`, `SITE_URL`. Only the sign-up validation link and the password reset link are sent, with Convex Auth's built-in text.
- **Links, not codes.** Sign-in works only after the validation link is opened. Links work only in the browser that started the flow, and reset links expire after 10 minutes (built in). Pages that open from a link say this in plain words, because many people open mail in the Gmail app, which uses its own browser (to-do-list.md L.2).
- **Email on `users`.** `users` gains `email?` and `name?`. Email + Password users get `email` copied from the email component after sign-up. Google users get `email` only when Google marks it verified, and `name` from Google.
- **No account linking.** A Google user and an email user with the same address are separate users (to-do-list.md L.3).
- **Pre-fill.** When there is no profile yet, the username fills `businessName` (brand) or `displayName` (creator) in the profile form. It is saved only when the user saves the form.
- **Profile status and badge.** `users.profileStatus` returns `null` when signed out, otherwise one of:
  - `incomplete`: no role; or a brand with no saved profile; or a creator with no saved profile or no `ready` sample. Blinking dot, "Complete your profile".
  - `pending_review`: a creator with a saved profile and a `ready` sample, but `approvedByAdmin` false. Steady dot, "Please wait to be verified".
  - `complete`: a brand with a saved profile, or an approved creator. No badge.

  The badge is a small dot with a short label on the "Profile" nav item and in the landing header, so it shows on every page. It links to `/<role>/profile` (or `/onboarding` when there is no role). It never blinks under `prefers-reduced-motion`. No modals, banners or toasts.
- **`SITE_URL`** is the Next.js origin: `http://localhost:3000` on dev, the Netlify URL on production.
- **Order:** A.0 to A.7 (A.2 dropped), one per session. Most tasks share `convex/auth.ts`, `convex/users.ts` and `lib/serverAuth.ts`, so run them in order.

## A.0 Docs for email, username and Google auth

**Goal:** the project docs describe the new auth design, so later tasks are not blocked by the "fixed stack" rule.

**Reads:** this file (decisions); AGENTS.md ("Fixed stack"); tech-stack.md sections 1, 3, 4, 5 (`users`); docs/v2/to-do-list.md (L.1 format); docs/v2/roadmap.md line 37

**Build:** AGENTS.md stack line; tech-stack section 1 (Auth row, new Email row), section 3 (the decisions, marked planned), section 4 (`USERNAME_MIN_CHARS` 3, `USERNAME_MAX_CHARS` 30), section 5 (`users`: `email?`, `name?`, index `by_username`); to-do-list.md L.2 (links work only in the starting browser) and L.3 (no account linking); one roadmap line.

**Files:** AGENTS.md, docs/v2/tech-stack.md, docs/v2/to-do-list.md, docs/v2/roadmap.md, docs/v2/STATUS.md
**Data:** none · **Config:** none (documented only) · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** another doc still says auth is username-only in a way these edits do not cover

**Acceptance:** `grep -n "Username + Password" AGENTS.md docs/v2/tech-stack.md` shows only the "legacy sign-in kept" wording; the section 5 `users` row lists `role?`, `username?`, `email?`, `name?` and `by_username`.

**STATUS line:** `A.0 Docs for email, username and Google auth — AGENTS.md stack line, tech-stack 1/3/4/5, to-do list L.2 and L.3`
**Out of scope:** code.

## A.1 Email + password backend and username handle

**Goal:** Convex signs users up with email and password, sends the validation email through Resend, stores the email on `users`, and manages unique usernames.

**Reads:** this file (decisions); tech-stack.md sections 4 and 5 (`users`); convex/convex.config.ts, convex/auth.ts, convex/users.ts (`syncUsername` as the pattern), convex/schema.ts (`users` only), convex/lib/config.ts, convex/lib/roles.ts, convex/creatorProfiles.test.ts (test model); the email-password docs page

**Build:**
- `package.json`: add `@convex-dev/resend`. `convex/convex.config.ts`: `defineApp({ env })` with the four Resend/site vars; `app.use` the `authEmail` and `resend` components (keep `authPassword`, `authUsername`).
- `convex/auth.ts`: `setupEmailPassword(...)` with `urls` `<SITE_URL>/validate-email`, `/confirm-email-change`, `/reset-password` and `createUser: internal.users.createUserEmail`. Export `signUpWithEmailPassword`, `completeSignUpWithEmailPassword`, `signInWithEmailPassword`, `startPasswordRecovery`, `checkPasswordRecovery`, `completePasswordRecovery`.
- `convex/schema.ts`: `users` adds `email?`, `name?` and index `by_username`. `convex/lib/config.ts`: `USERNAME_MIN_CHARS` 3, `USERNAME_MAX_CHARS` 30.
- `convex/users.ts`: `createUserEmail` (inserts `{}`, schedules `syncEmail`); `syncEmail` copies the email from the email component. `isUsernameAvailable({ username })` (public, returns a boolean only). `setUsername({ username })` (`requireUser`; validates, lowercases, rejects a taken name or a user who already has one).

**Files:** package.json, convex/convex.config.ts, convex/auth.ts, convex/schema.ts, convex/lib/config.ts, convex/users.ts, convex/users.test.ts, docs/v2/STATUS.md (and `.env.example` for the env var list)
**Data:** `users.email?`, `users.name?`, index `by_username` · **Config:** adds `USERNAME_MIN_CHARS`, `USERNAME_MAX_CHARS`
**Allowed new dependencies:** `@convex-dev/resend`
**Manual steps:** Resend account, API key and verified domain; `npx convex env set` for `RESEND_API_KEY`, `SENDER_EMAIL`, `SENDER_NAME`, `SITE_URL=http://localhost:3000`. Before starting, check in the dashboard whether any existing `users.username` has capitals.
**Stop and ask if:** the email component has no public query returning a user's email; an existing username has capitals or breaks the new rules

**Acceptance:**
- convex-test: `setUsername` saves lowercase, rejects a taken name (any case), a too-short name and a second call. `isUsernameAvailable` is false for a taken name. `syncEmail` leaves a set email unchanged.
- `npx convex dev` pushes; the dashboard shows `authEmail` and `resend`. `npm test`, `npm run typecheck`, `npm run lint` pass.

**STATUS line:** `A.1 Email + password backend and username handle — authEmail and resend, users.email synced, unique lowercase usernames`
**Out of scope:** UI, Google.

## A.2 Username sign-in route (dropped)

Dropped after A.1. `auth.convexProxyHandler` cannot be called with a request built on the server (the format is not documented), so the username-to-email route could not be built safely. New accounts sign in with email or Google; old username-only accounts keep the username form (A.3). Do not start this task. `signInWithEmailPassword` moves to A.3. Details and ways to revisit it: to-do-list.md L.4.

## A.3 Sign-up, sign-in and email validation pages

**Goal:** a new user signs up with username, email and password, opens the validation link, and lands on onboarding. Sign-in takes an email or a username.

**Reads:** this file (decisions); components/auth/AuthForm.tsx, lib/serverAuth.ts, app/signin/page.tsx, app/signup/page.tsx, convex/users.ts (`isUsernameAvailable`, `setUsername`), lib/validation/creatorProfile.ts (Zod model)

**Build:**
- `lib/validation/auth.ts`: Zod for username (config limits and charset), email (trimmed, lowercase) and password (non-empty).
- `components/auth/AuthForm.tsx`, sign-up: username (live "available"/"taken" from `isUsernameAvailable`), email, password. Calls `useSignUpWithEmailPassword`, saves the username in `sessionStorage`, then shows "Check your inbox: we sent a link to <email>. Open it in this browser."
- Sign-in: email and password with `useSignInWithEmailPassword`, then `/dashboard`. Errors: "Wrong email or password.", or "Confirm your email first: check your inbox." for an unvalidated account. Below the form, "Signed up with a username?" switches to the existing username sign-in (`useSignInWithUsernamePassword`) for old accounts.
- `app/validate-email/page.tsx` and `components/auth/ValidateEmail.tsx`: `useCompleteSignUpWithEmailPassword(api.auth, { emailCode })`, then `setUsername` from `sessionStorage` (skip if missing), then `/dashboard`. On failure: "This link has expired or was opened in a different browser. Sign up again from this browser."
- `lib/serverAuth.ts`: add `signInWithEmailPassword` and `completeSignUpWithEmailPassword`; remove `signUpWithUsernamePassword`; keep `signInWithUsernamePassword`.

**Files:** lib/validation/auth.ts, components/auth/AuthForm.tsx, components/auth/ValidateEmail.tsx, app/validate-email/page.tsx, lib/serverAuth.ts, docs/v2/STATUS.md
**Data:** writes `users.username` · **Config:** `USERNAME_MIN_CHARS`, `USERNAME_MAX_CHARS` · **Allowed new dependencies:** none
**Manual steps:** a real inbox; the user types passwords themselves
**Stop and ask if:** the sign-up hook's result cannot tell "email sent" from "complete"

**Acceptance:**
- Sign up: "taken" shows for an existing username. After submit the inbox message shows and the email arrives. The link in the same browser lands on `/onboarding`, and the `users` row has `email` and `username`.
- Sign in with that email reaches `/dashboard`. Before validating, sign-in shows "Confirm your email first". An old username-only account still signs in through "Signed up with a username?".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `A.3 Sign-up, sign-in and email validation pages — username + email sign-up, email sign-in with legacy username form, /validate-email`
**Out of scope:** Google (A.6), reset (A.4), a resend-email button.

## A.4 Forgot password and reset

**Goal:** a user who forgot their password gets a reset link by email and sets a new one.

**Reads:** this file (decisions); components/auth/AuthForm.tsx, lib/serverAuth.ts, lib/validation/auth.ts, proxy.ts, app/signin/page.tsx (layout model)

**Build:**
- `app/forgot-password/page.tsx` and `components/auth/ForgotPasswordForm.tsx`: email field, `useStartPasswordRecovery(api.auth)`. Always say "If an account uses that email, we sent a reset link. It works for 10 minutes, in this browser." Below: "Old username account with no email? Contact support."
- `app/reset-password/page.tsx` and `components/auth/ResetPasswordForm.tsx`: `?code=`, new password, `useCompletePasswordRecovery(api.auth, { emailCode })`, then `/dashboard`. On failure: "This link has expired or was opened in a different browser." with a link to `/forgot-password`.
- `AuthForm.tsx`: "Forgot password?" under the sign-in password. `lib/serverAuth.ts`: add `completePasswordRecovery`. `proxy.ts`: add `/forgot-password` to `authPaths`.

**Files:** components/auth/ForgotPasswordForm.tsx, components/auth/ResetPasswordForm.tsx, app/forgot-password/page.tsx, app/reset-password/page.tsx, components/auth/AuthForm.tsx, lib/serverAuth.ts, proxy.ts, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** a real inbox; the user types the new password
**Stop and ask if:** a reset by username seems needed

**Acceptance:**
- A reset email arrives; an unknown email shows the same message.
- The link in the same browser within 10 minutes sets a new password. Email sign-in then works with it, and the old password fails. A late link, or one opened in another browser, shows the expiry message.
- Usable at 360px; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `A.4 Forgot password and reset — /forgot-password and /reset-password with expiry messages`
**Out of scope:** change password while signed in, change email.

## A.5 Google sign-in backend

**Goal:** Convex completes a Google sign-in and creates a user with Google's verified email and name.

**Reads:** this file (decisions); convex/convex.config.ts, convex/auth.ts, convex/users.ts, convex/users.test.ts; the OAuth docs page (Google)

**Build:**
- `convex/convex.config.ts`: add `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` to `env`; `app.use(authGoogle, { httpPrefix: "/oauth/google", env: { CLIENT_ID, CLIENT_SECRET } })`.
- `convex/auth.ts`: `setupGoogle(auth, { component: components.authGoogle, allowedRedirectOrigins: [<SITE_URL>] })` with `createUser: internal.users.createUserGoogle`. Export `startSignInWithGoogle` and `completeSignInWithGoogle`.
- `convex/users.ts`: `createUserGoogle` (`profile: vGoogleProfile`) inserts `email` only when `emailVerified` is true and `name` when present. No role or username.
- `.env.example`: the two Google vars.

**Files:** convex/convex.config.ts, convex/auth.ts, convex/users.ts, convex/users.test.ts, .env.example, docs/v2/STATUS.md
**Data:** writes `users.email?`, `users.name?` · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** Google Cloud Console: OAuth consent screen (External; email and profile scopes) and a Web client, with the redirect URI `https://<deployment>.convex.site/oauth/google/callback` for dev and production (`npx convex env get CONVEX_SITE_URL`). `npx convex env set` both vars on both deployments.
**Stop and ask if:** a `convex/http.ts` is needed for the callback; `vGoogleProfile` has no `emailVerified`

**Acceptance:**
- convex-test: verified email stores `email` and `name`; unverified stores no `email`; neither sets `role` or `username`.
- The dashboard shows `authGoogle`. `npm test`, `npm run typecheck`, `npm run lint` pass.

**STATUS line:** `A.5 Google sign-in backend — authGoogle component, createUserGoogle stores verified email and name`
**Out of scope:** the button (A.6), other providers, linking.

## A.6 "Continue with Google" and the username step

**Goal:** a user taps "Continue with Google" on either auth page and comes back signed in. Anyone without a username picks one on `/onboarding` before choosing a role.

**Reads:** this file (decisions); components/auth/AuthForm.tsx, lib/serverAuth.ts, app/signin/page.tsx, app/onboarding/page.tsx, components/auth/RoleChoice.tsx, convex/users.ts (`me`, `setUsername`), lib/validation/auth.ts

**Build:**
- `lib/serverAuth.ts`: add `completeSignInWithGoogle`.
- `components/auth/GoogleButton.tsx`: `useSignInWithGoogle(api.auth)`, `signIn({ redirectTo: <origin>/signin })`. Full width, at least 44px tall, inline SVG "G" mark, "Continue with Google". Shown above the form in `AuthForm.tsx` on both pages, with an "or" divider.
- `components/auth/GoogleCallback.tsx` on `/signin`: `useOauth()` redeems the code, then `/dashboard`. Errors: `ACCESS_DENIED` "Google sign-in was cancelled."; `EXPIRED` or `INVALID_FLOW` "That took too long. Try again."; otherwise "Google sign-in didn't work. Try again."
- `convex/users.ts` `me`: also return `username`. `components/auth/UsernameStep.tsx`: shown on `/onboarding` when `me.username` is missing. Same checks as sign-up; calls `setUsername`; then `RoleChoice` shows.

**Files:** lib/serverAuth.ts, components/auth/GoogleButton.tsx, components/auth/GoogleCallback.tsx, components/auth/AuthForm.tsx, components/auth/UsernameStep.tsx, app/onboarding/page.tsx, convex/users.ts, docs/v2/STATUS.md
**Data:** writes `users.username` · **Config:** username limits · **Allowed new dependencies:** none
**Manual steps:** A.5 manual steps done; the user signs in with their own Google account
**Stop and ask if:** `proxy.ts` redirects off `/signin` before the code is redeemed; a Google sign-in with an email that already has an email account creates a second user or an error (report which)

**Acceptance:**
- New Google user: back on `/onboarding`, asked for a username, then a role. The `users` row has `email`, `name` and `username`. A second Google sign-in reaches `/dashboard` with the same row.
- Cancelling at Google shows "Google sign-in was cancelled."
- Email sign-in and legacy username sign-in still work. Usable at 360px; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `A.6 "Continue with Google" and the username step — Google button, callback on /signin, username on onboarding`
**Out of scope:** account linking, profile picture, One Tap.

## A.7 Profile pre-fill and completeness badge

**Goal:** profile forms start with the username as the name, and a small badge on every page shows until the profile is fully complete ("Please wait to be verified" while a creator waits for approval).

**Reads:** this file (decisions, profile status); convex/users.ts, convex/creatorProfiles.ts and convex/brandProfiles.ts (`getMine`), convex/schema.ts (`sampleVideos` indexes), components/dashboard/DashboardShell.tsx, components/dashboard/ProfileStatusCard.tsx, components/landing/Header.tsx, components/brand/BrandProfileForm.tsx, components/creator/CreatorProfileForm.tsx

**Build:**
- `convex/users.ts`: `profileStatus` query returns `null`, `{ status, role? }` with status `incomplete`, `pending_review` or `complete` per the decisions. It reads the caller's own rows only; creator samples via `by_creator`, `ready` only.
- `components/dashboard/ProfileBadge.tsx`: client component on `profileStatus`. `incomplete`: accent dot with `motion-safe:animate-pulse` and "Complete your profile". `pending_review`: steady dot and "Please wait to be verified". `complete` or `null`: nothing. Has an `aria-label`; never a modal. Used on the "Profile" link in `DashboardShell` and in `Header`, where a small client part shows "Dashboard" plus the badge when signed in and "Sign in" when not.
- `ProfileStatusCard.tsx`: take `status` instead of `hasProfile`, with the same three texts (its callers in `app/creator/page.tsx` and `app/brand/page.tsx` pass it).
- Both profile forms: when `getMine` is `null` and `me.username` is set, start `businessName` / `displayName` with it.

**Files:** convex/users.ts, convex/users.test.ts, components/dashboard/ProfileBadge.tsx, components/dashboard/DashboardShell.tsx, components/dashboard/ProfileStatusCard.tsx, components/landing/Header.tsx, components/brand/BrandProfileForm.tsx, components/creator/CreatorProfileForm.tsx, docs/v2/STATUS.md (and the two dashboard pages for the prop rename; propose a split if this goes over 300 lines)
**Data:** reads `users`, `brandProfiles`, `creatorProfiles`, `sampleVideos` · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** an admin approves the test creator in `/admin`
**Stop and ask if:** "ready sample" should mean admin-approved samples only

**Acceptance:**
- convex-test: no role is `incomplete`; a brand without a profile is `incomplete` and with one is `complete`; a creator with a profile but no ready sample is `incomplete`, with a ready sample is `pending_review`, and once approved is `complete`; signed out is `null`.
- In the browser: a new brand sees the blinking badge on the dashboard and the landing page, the business name already filled, and no badge after saving. A creator sees "Please wait to be verified" (not blinking) after adding a sample, and no badge after admin approval. With reduced motion on, nothing blinks.
- Usable at 360px; tap targets at least 44px. `npm test`, `npm run typecheck`, `npm run lint` pass.

**STATUS line:** `A.7 Profile pre-fill and completeness badge — profileStatus query, site-wide ProfileBadge, username pre-fills profile name`
**Out of scope:** email reminders, profile completion percentages, notifications (7.3).

## A.9 Lock the email for Google-only accounts

**Goal:** an account that signed up with Google sees its email as read-only ("managed by Google"), so `startChangeEmail` is never called without a password and no longer crashes on prod.

**Reads:** convex/schema.ts (`users`), convex/users.ts (`createUserGoogle`, `myEmail`), convex/users.test.ts, components/account/EmailSettings.tsx

**Build:**
- `convex/schema.ts`: `users.signedUpWith?: "google"`. The auth components offer no lookup from a user to their Google account or password, so the app records it itself.
- `convex/users.ts`: `createUserGoogle` sets `signedUpWith: "google"`. `myEmail` returns `{ email, managedByGoogle }`. Internal mutation `markGoogleSignups` marks existing users with `users.email` set and no verified email in the email component (only Google sign-up creates that state), and returns how many it marked.
- `components/account/EmailSettings.tsx`: when `managedByGoogle`, show the email as plain text with "Your email is managed by your Google account." and no form or password field.
- This replaces the change-email form from A.8 for Google accounts only.

**Files:** convex/schema.ts, convex/users.ts, convex/users.test.ts, components/account/EmailSettings.tsx, docs/v2/tech-stack.md (section 5, `users`), docs/v2/STATUS.md
**Data:** `users.signedUpWith?` (tech-stack.md section 5) · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** after deploying, run once on prod: `npx convex run --prod users:markGoogleSignups`. The owner signs in with a Google account and an email + password account to check the page.
**Stop and ask if:** the backfill would mark a user that signed up with email + password

**Acceptance:**
- convex-test: a new Google user gets `managedByGoogle: true`; an email + password user gets `false`; signed out is `null`; `markGoogleSignups` marks a Google-shaped user and skips one with a verified email.
- In the browser: a Google account sees its email, the Google note, and no password field or change button. An email + password account can still change its email.
- Usable at 360px; tap targets at least 44px. `npm test`, `npm run typecheck`, `npm run lint` pass.

**STATUS line:** `A.9 Lock the email for Google-only accounts — users.signedUpWith set on Google sign-up and backfilled; email shown read-only with a Google note`
**Out of scope:** setting a password for Google accounts, account linking, wrapping `startChangeEmail` (the library export cannot be wrapped without leaving the original public).
