# Auth: move to Clerk

Goal of the phase: sign-up, sign-in, sessions, email checks, password resets and Google sign-in move from Convex Auth v2 to Clerk. Convex still holds the `users` table, roles and every role check. Existing accounts are all test accounts (owner decision, 2026-12-07): they are not moved to Clerk. They are cleared in C.6 and everyone signs up again.

**Status: approved plan, 2026-12-07.** Open decisions 1 and 2 are settled by dropping the old accounts. The Clerk development app is `Jora` (`app_3N9QhpuZSYJjv49vjSagc9OAQq2`); the repo is linked to it and its dev keys are in `.env.local`.

Decisions behind this phase (read once; each spec repeats what it needs):

- **Docs.** Clerk Next.js quickstart: https://clerk.com/docs/nextjs/getting-started/quickstart. Convex with Clerk: https://docs.convex.dev/auth/clerk. Users table and Clerk webhooks: https://docs.convex.dev/auth/database-auth. Follow these docs for API names. If they disagree with this file, stop and ask.
- **Clerk does sign-in; Convex keeps everything else.** Clerk issues the session and the JWT. Convex checks it through `convex/auth.config.ts` (issuer `CLERK_JWT_ISSUER_DOMAIN`, `applicationID: "convex"`). `users` stays the source of truth for `role`, `username` and every app field.
- **Linking a Clerk user to a `users` row.** `users.clerkId?` with index `by_clerkId`. A Clerk webhook (`user.created`, `user.updated`, `user.deleted`), verified with `svix` on a Convex HTTP route, creates, updates or removes the link. A Clerk user with no linked row gets a new `users` row with no role and no username. No `external_id` linking: old users are not imported.
- **One helper, no mass rewrite of the logic.** `convex/lib/auth.ts` exports `getAuthUserId(ctx)` with the same signature as the Convex Auth one. It reads `ctx.auth.getUserIdentity()` and returns the `users._id` found through `by_clerkId`, or `null`. Until C.7a, a token that does not come from Clerk falls back to Convex Auth's `getAuthUserId`, so both sign-ins work while the phase is in progress. The 22 Convex files that import `getAuthUserId` only change that import line.
- **Stable names on the Next.js side.** `lib/convexAuth.tsx` keeps exporting `convexAuthNextjsAccessToken`, now built on Clerk's `auth().getToken({ template: "convex" })` (or the call the Convex docs give). The 22 pages that use it do not change. Renaming it is out of scope.
- **Clerk screens.** `/signin` and `/signup` render Clerk's `<SignIn />` and `<SignUp />` with `routing="hash"`, so no catch-all routes or moved files are needed. A shared `appearance` object maps the brand tokens from `docs/v2/brand.md`. The forms must be usable at 360px with 44px tap targets.
- **What this changes from auth phase A.**
  - Email is checked with a code, not a link. This removes the "open it in the same browser" problem (to-do list L.2).
  - Clerk links a Google account and an email account that share a verified email. This replaces "no account linking" (L.3).
  - The username stays an app handle on `users.username`, picked in `UsernameStep` on `/onboarding`. It is not a Clerk identifier.
  - Resend is no longer used for auth email, because Clerk sends it.
  - `users.signedUpWith` and the A.9 email lock go away: Clerk owns the email.
- **Secrets.**
  - Next.js (`.env.local` and the host): `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`.
  - Convex env: `CLERK_JWT_ISSUER_DOMAIN`, `CLERK_WEBHOOK_SECRET`, and `CLERK_SECRET_KEY` (for C.5 and C.6 only).
  - Use a Clerk development instance until C.8.
- **Order.** C.0 to C.8, one per session. The import batches C.2a to C.2c can run in any order after C.1. C.3, C.4 and C.5 must all be done before anything is deployed, because C.3 removes the Convex Auth provider that the old forms need.

## C.0 Docs for Clerk auth

**Goal:** the docs describe Clerk auth, so later specs do not conflict with them.

**Reads:** this file's decisions, tech-stack.md sections 1, 3 and 5 (the `users` row), AGENTS.md (stack line), ../CLAUDE.md (stack line).

**Build:**
- tech-stack.md section 1: the Auth row becomes "Clerk (`@clerk/nextjs`) + Convex JWT; Convex Auth v2 until C.7". The Email row becomes "planned removal (C.7a)".
- Section 3: rewrite the "planned" bullets from the decisions above. Keep the role, `proxy.ts` and `convex/lib/roles.ts` bullets.
- Section 5: `users` gets `clerkId?` and `by_clerkId`, and `signedUpWith` is marked "removed in C.7a".
- AGENTS.md and ../CLAUDE.md: replace the Convex Auth v2 stack line with Clerk, saying the legacy Convex Auth sign-in stays until C.7.
- STATUS.md: add an "Auth: Clerk" section listing C.0 to C.8 unticked.

**Files:** docs/v2/tech-stack.md, AGENTS.md, ../CLAUDE.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Acceptance:** the four files match the decisions, and no other doc says Convex Auth is the plan for new work.
**STATUS line:** `C.0 Docs for Clerk auth — stack lines, tech-stack 1/3/5, this phase listed`
**Out of scope:** code.

## C.1 Clerk in Convex: config, link table, webhook

**Goal:** Convex accepts Clerk tokens and keeps `users` linked to Clerk users. Convex Auth sign-in still works.

**Reads:** the Convex docs pages named in the decisions, tech-stack.md sections 3 and 5, convex/auth.config.ts, convex/lib/roles.ts, convex/schema.ts (`users` only), convex/users.ts (`createUserEmail` and `createUserGoogle` only, as a pattern).

**Build:**
- `convex/auth.config.ts`: add the Clerk provider next to `convexAuthProvider()`.
- `convex/schema.ts`: `users.clerkId?` and index `by_clerkId`.
- `convex/lib/auth.ts`: `getAuthUserId(ctx)` as described in the decisions, including the Convex Auth fallback. `convex/lib/roles.ts` imports it.
- `convex/clerk.ts`:
  - `upsertFromClerk` (internal): find the row by `clerkId`, otherwise insert a new row. Copy the primary email only when Clerk marks it verified, and copy `name`.
  - `deleteFromClerk` (internal): clear `clerkId` only. Deleting profiles stays with `DeleteProfile`.
- `convex/http.ts`: `POST /clerk-webhook`. Check the `svix` signature with `CLERK_WEBHOOK_SECRET`, answer 400 on a bad signature, then call the internal mutations.
- `convex/clerk.test.ts`: a new user, a repeated event changes nothing, an unverified email is not copied, `getAuthUserId` with a Clerk identity.

**Files:** package.json, convex/auth.config.ts, convex/schema.ts, convex/lib/auth.ts, convex/lib/roles.ts, convex/clerk.ts, convex/http.ts, convex/clerk.test.ts, docs/v2/STATUS.md
**Data:** `users.clerkId?`, `by_clerkId` (tech-stack.md section 5) · **Config:** none
**Allowed new dependencies:** `svix`
**Manual steps:**
- Turn on the Convex integration for the Clerk development instance of `Jora` (already created and linked).
- Set `CLERK_JWT_ISSUER_DOMAIN` and `CLERK_WEBHOOK_SECRET` in Convex env.
- Add the webhook endpoint `<CONVEX_SITE_URL>/clerk-webhook` in Clerk.
**Stop and ask if:** Convex Auth has already registered `convex/http.ts` routes, or the components claim `/clerk-webhook`.
**Acceptance:**
- `npm test` passes, including every existing test (the fallback keeps them green).
- Clerk's "send test event" creates or updates a `users` row in the dashboard.
- `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.1 Clerk in Convex — Clerk JWT provider, users.clerkId, svix webhook, shared getAuthUserId`
**Out of scope:** Next.js changes, removing Convex Auth.

## C.2a / C.2b / C.2c Use the shared getAuthUserId

**Goal:** every Convex function resolves the caller through `convex/lib/auth.ts`.

**Reads:** convex/lib/auth.ts. In each file, only the import lines.

**Build:** in each file, replace `import { getAuthUserId } from "@convex-dev/auth/server"` with the import from `./lib/auth`. If a call passes a type argument such as `getAuthUserId<"users">(ctx)`, drop it when the new signature needs that. Change nothing else.

**Files:**
- C.2a: convex/admin.ts, applications.ts, brandLogo.ts, brandProfiles.ts, briefs.ts, campaignOrders.ts, campaignSuggestions.ts, campaigns.ts
- C.2b: convex/creatorPhoto.ts, creatorProfiles.ts, dashboard.ts, deliveries.ts, earnings.ts, extensions.ts, messages.ts, notifications.ts
- C.2c: convex/orders.ts, posts.ts, ratings.ts, samples.ts, shipments.ts, users.ts, wallet.ts

Each batch also changes docs/v2/STATUS.md.

**Data, Config, dependencies, Manual steps:** none
**Acceptance:** `grep -l "@convex-dev/auth/server" convex/<batch files>` finds nothing. `npm test`, `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.2x Shared getAuthUserId, batch x — import swap only`
**Out of scope:** any other edit to these files.

## C.3 Clerk in Next.js: provider, proxy, server token

**Goal:** the app runs on Clerk sessions. Server pages and the client both send the Clerk token to Convex.

**Reads:** the Clerk quickstart, docs.convex.dev/auth/clerk, proxy.ts, app/layout.tsx, lib/convexAuth.tsx, .env.example.

**Build:**
- `proxy.ts`: `clerkMiddleware` with `createRouteMatcher`. Keep the same `protectedPaths` and `authPaths` and the same redirects. Use the matcher from the Clerk quickstart.
- `components/providers/ConvexClerkProvider.tsx` (client): `ConvexProviderWithClerk` with `useAuth`.
- `app/layout.tsx`: wrap the app in `<ClerkProvider>` and the new provider, in place of `ConvexAuthNextjsServerProvider`.
- `lib/convexAuth.tsx`: export `convexAuthNextjsAccessToken` built on Clerk's token, and `isAuthenticatedNextjs` if anything still imports it. Drop the Convex Auth proxy exports.
- `.env.example`: the Clerk keys from the decisions, each with a one-line comment saying where it lives.

**Files:** package.json, proxy.ts, app/layout.tsx, components/providers/ConvexClerkProvider.tsx, lib/convexAuth.tsx, .env.example, docs/v2/STATUS.md
**Allowed new dependencies:** `@clerk/nextjs`
**Manual steps:** put the two Next.js keys in `.env.local`.
**Stop and ask if:** the Clerk middleware cannot run as Next 16 `proxy.ts`, or a page imports something from `lib/convexAuth.tsx` that is not listed here.
**Acceptance:** signed out, `/dashboard` redirects to `/signin`. `npm run typecheck` and `npm run lint` pass. (Signing in is checked in C.4.)
**STATUS line:** `C.3 Clerk in Next.js — ClerkProvider, ConvexProviderWithClerk, clerkMiddleware proxy, token shim`
**Out of scope:** the sign-in and sign-up screens.

## C.4 Sign-in and sign-up screens

**Goal:** people sign up and sign in with email + password or Google through Clerk, in JORA's look.

**Reads:** docs/v2/brand.md, app/signin/page.tsx, app/signup/page.tsx, components/auth/AuthScreen.tsx, components/auth/SignOutButton.tsx.

**Build:**
- `components/auth/clerkAppearance.ts`: colours, radius and font from the brand tokens. Inputs and buttons at least 44px tall.
- `/signin` renders `<SignIn routing="hash" />` and `/signup` renders `<SignUp routing="hash" />`, both inside `AuthScreen`. After sign-in or sign-up, go to `/dashboard`.
- `SignOutButton`: Clerk's `signOut`, then `/`.
- Clerk dashboard: email + password and Google on; username off; email verification by code.

**Files:** app/signin/page.tsx, app/signup/page.tsx, components/auth/AuthScreen.tsx, components/auth/clerkAppearance.ts, components/auth/SignOutButton.tsx, docs/v2/STATUS.md
**Manual steps:** turn on Google in Clerk. Production needs our own Google client; see C.8.
**Acceptance:**
- **User-run:** a new email sign-up gets a code, lands on `/onboarding`, picks a username and a role, and the `users` row has `clerkId`.
- **User-run:** Google sign-up does the same. Signing out and back in works.
- Both screens are usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.4 Sign-in and sign-up screens — Clerk SignIn/SignUp with brand appearance, Clerk sign-out`
**Out of scope:** deleting the old auth pages (C.7b).

## C.4b to C.4d: the flip card on Clerk

Owner decision, 2026-12-08: keep JORA's flip card and let Clerk check the sign-in. This replaces `<SignIn />` and `<SignUp />` from C.4. Do these in order, all before C.7b. The old screens stay live until C.4d. The card offers email + password, Google and Facebook (owner, 2026-12-08; Apple was dropped the same day; this replaces "no Facebook sign-in"). Production needs our own OAuth app for each (C.8). No Instagram sign-in.

Clerk guides (API names come from these; stop and ask if they disagree), under https://clerk.com/docs/guides/development/custom-flows/authentication/: `email-password.md`, `device-trust.md`, `multi-factor-authentication.md`, `forgot-password.md?sdk=nextjs`, `oauth-connections.md?sdk=nextjs`; bot protection: https://clerk.com/docs/nextjs/guides/development/custom-flows/authentication/bot-sign-up-protection.md

The owner turned off the Clerk dev username on 2026-12-08, so `/onboarding` is the only place a username is picked.

## C.4b Card sign-up face

**Goal:** a sign-up form in the card's style that creates a Clerk account with an emailed code.
**Reads:** the email-password and bot protection guides, components/auth/AuthCardFields.tsx, components/auth/AuthForm.tsx (`SignUpForm` only), lib/validation/auth.ts.
**Build:**
- `CodeStep.tsx`: one code field (`autoComplete="one-time-code"`, numeric keypad), submit, resend and start again. C.4c reuses it.
- `SignUpFace.tsx`: `useSignUp`, email and password checked with Zod, then the code step, then `finalize` to `/dashboard`. Clerk's errors show under the form. Include the bot protection the Clerk app uses.
**Files:** components/auth/CodeStep.tsx, components/auth/SignUpFace.tsx, lib/validation/auth.ts, docs/v2/STATUS.md
**Stop and ask if:** a sign-up ends with a missing field other than the email code.
**Acceptance:** `npm run typecheck` and `npm run lint` pass. (Seen and tried in C.4d.)
**STATUS line:** `C.4b Card sign-up face — Clerk email + password with code, in the card style`

## C.4c Card sign-in face

**Goal:** sign-in, the second-step code and password reset, all in the card's style.
**Reads:** the email-password, device trust, MFA and forgot-password guides, components/auth/AuthCardFields.tsx, components/auth/CodeStep.tsx, components/auth/AuthForm.tsx (`EmailSignInForm` only).
**Build:**
- `SignInFace.tsx`: `useSignIn` with email and password. Handle `needs_client_trust` and `needs_second_factor` (email code, authenticator app, backup code). No status may leave the user stuck without a message.
- `ResetPassword.tsx`: email, code, new password, signing out other sessions.
- No username sign-in: old accounts were cleared in C.6.
**Files:** components/auth/SignInFace.tsx, components/auth/ResetPassword.tsx, components/auth/CodeStep.tsx, docs/v2/STATUS.md
**Stop and ask if:** the task passes 300 changed lines (move reset into its own task).
**Acceptance:** `npm run typecheck` and `npm run lint` pass. (Seen and tried in C.4d.)
**STATUS line:** `C.4c Card sign-in face — Clerk password sign-in, second step and reset, in the card style`

## C.4d Swap in the flip card

**Goal:** `/signin` and `/signup` show the flip card, running on Clerk.
**Reads:** docs/v2/brand.md, the OAuth guide, components/auth/AuthForm.tsx (`CardFace` and `AuthForm` only), components/auth/AuthScreen.tsx.
**Build:**
- `AuthCard.tsx`: the switch and the two flipping faces, moved from `AuthForm`, with no animation under `prefers-reduced-motion`.
- `GoogleButton.tsx`: becomes the three provider buttons, using Clerk's `sso` with Google and Facebook. `app/sso-callback/page.tsx`: `<HandleSSOCallback />`.
- The two pages render `AuthCard`. `clerkAppearance.ts` stays for the account window.
**Files:** components/auth/AuthCard.tsx, components/auth/GoogleButton.tsx, app/sso-callback/page.tsx, app/signin/page.tsx, app/signup/page.tsx, docs/v2/STATUS.md
**Acceptance:**
- **User-run:** email sign-up with code, sign-in, a sign-in from a new browser, password reset, Google and Facebook all work.
- The card flips and the URL follows. Usable at 360px, tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.4d Flip card on Clerk — card swapped in, three providers and callback route`
**Out of scope:** two-step setup screens and payout re-checks (needed before real payments; not specced yet).

## C.5 Email settings and account deletion

**Goal:** account settings use Clerk, and deleting a profile also deletes the Clerk user.

**Reads:** components/account/EmailSettings.tsx, components/account/DeleteProfile.tsx, convex/lib/accounts.ts, convex/users.ts (`myEmail` and the delete path only).

**Build:**
- `EmailSettings`: show the email and a "Change email or password" button that opens Clerk's `<UserProfile />` in a modal (`useClerk().openUserProfile()`). No password field in our UI.
- `convex/lib/accounts.ts` `deleteSignIn`: for a user with `clerkId`, schedule an internal action that calls Clerk's Backend API `DELETE /v1/users/{id}` with `CLERK_SECRET_KEY`. Keep the current branch for a user with no `clerkId` until C.7a.
- `myEmail`: return the email only, and drop `managedByGoogle`.

**Files:** components/account/EmailSettings.tsx, convex/lib/accounts.ts, convex/clerkApi.ts (the internal action), convex/users.ts, convex/deleteProfile.test.ts, docs/v2/STATUS.md
**Manual steps:** set `CLERK_SECRET_KEY` in Convex env.
**Acceptance:**
- **User-run:** changing the email in Clerk updates `users.email` through the webhook.
- **User-run:** deleting a profile removes the user from Clerk's dashboard.
- `npm test`, `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.5 Email settings and account deletion — Clerk UserProfile, Clerk user deleted with the profile`

## C.6 Clear the old test accounts

**Goal:** no Convex Auth account is left, so every user is a Clerk user.

**Manual only (dev deployment).** The owner confirmed on 2026-12-07 that every existing account is a test account.
1. Before clearing, the agent lists the tables to clear and the row counts, and the owner says yes in chat. This cannot be undone.
2. Clear `users`, the `auth*` tables, and every table that holds user data (profiles, orders, ledger, messages, notifications and the rest) in the Convex dev dashboard.
3. Uploaded files are only orphaned in R2. Leave them; deleting them is out of scope.

**Files:** docs/v2/STATUS.md
**Acceptance:** **User-run:** the `users` table is empty, then a new Clerk sign-up works from `/signup` through onboarding.
**STATUS line:** `C.6 Clear the old test accounts — dev data cleared, owner-confirmed`

## C.7a Remove Convex Auth: backend

**Goal:** Convex trusts only Clerk.

**Reads:** convex/auth.ts, convex/convex.config.ts, convex/auth.config.ts, convex/lib/auth.ts, convex/lib/accounts.ts, convex/schema.ts (`users` only).

**Build:**
- Delete `convex/auth.ts`.
- `convex.config.ts`: drop `authPassword`, `authUsername`, `authEmail`, `authGoogle` and `resend`, and their env entries.
- `auth.config.ts`: keep the Clerk provider only.
- `lib/auth.ts`: drop the fallback.
- `lib/accounts.ts`: drop the Convex Auth branch.
- `schema.ts`: drop `signedUpWith`.
- `package.json`: remove `@convex-dev/auth` and `@convex-dev/resend`.

**Files:** convex/auth.ts (delete), convex/convex.config.ts, convex/auth.config.ts, convex/lib/auth.ts, convex/lib/accounts.ts, convex/schema.ts, package.json, docs/v2/STATUS.md
**Stop and ask if:** any `users` row still has no `clerkId` (C.6 not finished), or anything outside the listed files imports `api.auth` or `components.auth*`.
**Acceptance:** `npx convex dev` pushes. `npm run typecheck` and `npm run lint` pass. (`npm test` is fixed in C.7c.)

## C.7b Remove Convex Auth: pages and components

**Goal:** no Convex Auth code is left in Next.js.

**Files (delete unless noted):**
- app/auth/ (refresh, signin, signout)
- app/forgot-password/, app/reset-password/, app/validate-email/, app/confirm-email-change/
- components/auth/ForgotPasswordForm.tsx, ResetPasswordForm.tsx, ValidateEmail.tsx, GoogleCallback.tsx
- components/auth/AuthForm.tsx (edit: keep only `Field` and `FormShell`, which `UsernameStep.tsx` imports)
- components/account/ConfirmEmailChange.tsx
- lib/serverAuth.ts
- proxy.ts (edit: drop `/forgot-password` from `authPaths`)
- docs/v2/STATUS.md (edit)

Do C.4d first. This is more than 8 files, but every change removes code. The user approves this list when approving the spec.

**Stop and ask if:** a file not on this list imports any of them.
**Acceptance:** `grep -r "@convex-dev/auth" app components lib proxy.ts` finds nothing. `npm run typecheck` and `npm run lint` pass.

## C.7c Tests use Clerk identities

**Goal:** `npm test` passes on Clerk identities.

**Build:**
- `convex/test/identity.ts`: `asUser(t, userId)` sets `clerkId: "test_" + userId` on the row and returns `t.withIdentity({ subject: "test_" + userId })`.
- In each test file, replace `t.withIdentity({ subject: X })` with `await asUser(t, X)`. Change nothing else.

**Files:** convex/test/identity.ts, then the 27 test files that call `withIdentity`, in batches of 8 (C.7c1 to C.7c4, in `ls` order), plus docs/v2/STATUS.md.
**Acceptance:** `npm test` passes.

## C.8 Production cutover

**Manual only.**
1. Create the Clerk production instance on the jora.bd domain, and add its DNS records on cPanel.
2. Set up our own Google and Facebook OAuth apps with Clerk's redirect URIs (Facebook also needs a privacy policy and data-deletion link).
3. Set the production keys in the host and in the Convex prod env, and add the prod webhook.
4. Deploy C.0 to C.7.
5. Clear the prod test accounts the same way as C.6, after the owner confirms the table list and counts in chat.
6. Remove the unused Convex env vars: `RESEND_*`, `SENDER_*` and `AUTH_GOOGLE_*`.

**Acceptance:** **User-run:** a new email sign-up, sign-in, password reset and Google sign-in all work on jora.bd.

## C.9 Show sign-in methods on the Profile page

**Goal:** a user sees on their Profile page which ways they can sign in (email and password, Google, Facebook).

**Reads:** components/account/EmailSettings.tsx, docs/v2/brand.md (status colours and radius).

**Build:**
- Rename the "Email" section to "Email and sign-in".
- List three rows from Clerk's `useUser()` in the browser: Email and password (connected when `passwordEnabled`), Google and Facebook from `externalAccounts` (`provider` `google` and `facebook`) with a verified state. Each row has an icon, the name, the linked email on wider screens, and a `done` chip "Connected" or a `neutral` chip "Not connected".
- One line under the rows: this is only for signing in; Instagram stats are connected separately.
- The button reads "Manage email, password and sign-in" ("Manage sign-in" under `sm`) and opens the same Clerk window. Connecting and removing stay in Clerk.

**Files:** components/account/EmailSettings.tsx, docs/v2/STATUS.md
**Data:** none. **Config:** none. **Allowed new dependencies:** none. **Manual steps:** none.
**Acceptance:**
- **User-run:** a user signed in with Facebook sees Facebook "Connected" on `/creator/profile`.
- Usable at 360px with no horizontal scroll; rows and button at least 44px.
- `npm run typecheck` and `npm run lint` pass.
**STATUS line:** `C.9 Sign-in methods on the Profile page — Email and sign-in section lists email, Google and Facebook from Clerk`
**Out of scope:** connect or remove buttons in our UI, Apple, the Phase 9 Instagram connect.

## Open decisions

1. **Old passwords.** Settled: not needed. Old accounts are cleared (C.6).
2. **Username-only accounts with no email.** Settled: not needed, for the same reason.
3. **Hosting.** Clerk's middleware needs a server runtime. Check that the cPanel deploy runs Next as a Node server (`server.js`), not a static export. Check before C.3.
4. **Cost and region.** Check the Clerk plan limits for expected users, and that email codes are delivered reliably in Bangladesh. Check before C.8.
