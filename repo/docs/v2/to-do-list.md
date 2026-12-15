# To-do list

Known gaps that are deliberate for now, with the reason and a way to close each one. Bugs go in [known-issues.md](known-issues.md).

## Reminder: recheck the campaign pay methods

**What:** Before campaigns go to real users, recheck both pay models (`fixed_bonus` and `pay_per_view`) against tech-stack.md section 7, "Campaign orders", and the campaign form (`components/brand/CampaignForm.tsx`, `convex/lib/campaignTerms.ts`).

**Check:**
- Whether brands should still type a pay-per-view rate, or the rate should always be worked out from the max price and an optional target (open since 2026-12-03).
- The ৳1,000 cap on a rate worked out from a target (`CAMPAIGN_RATE_PER_1K_MAX_TAKA`).
- The fixed price's per-day warning under ৳10 (`CAMPAIGN_DAILY_WARN_TAKA`): warning only for now, not a server rule.
- A bonus requires a view target; for fixed price the target only decides the bonus.
- tech-stack.md sections 4 and 5 still lack these 2026-12-03 decisions.

## L.1 Courier tracking is not checked automatically

**What:** Shipment progress (`picked_up`, `in_transit`, `out_for_delivery`, `delivered`) comes only from the brand, through `updateStage` in `convex/shipments.ts`. The app does not check Pathao, Steadfast or RedX when the brand taps "Delivered". It also does not sync with them on a schedule. Both sides get a link to the courier's official tracking page (`COURIERS` in `convex/lib/couriers.ts`), and nothing more.

**Why it is a problem:**
- A brand can mark a parcel delivered when it is not. That starts the `RECEIPT_GRACE_HOURS` (24 h) auto-receipt. If the creator doesn't answer, the order moves to `in_progress` (task 4.7) and the delivery-deadline clock starts against the creator.
- Progress can lag behind the courier, or be wrong, because it depends on the brand remembering to update it.
- Today's safeguards are all manual: the creator's "Not received yet" report (it stops auto-receipt), the official tracking link, and disputes (6.3).

**Why it was not fixed:**
- None of the three couriers offers a public tracking API. Their status APIs are merchant APIs, and each needs the merchant's own credentials (an API key and secret, or OAuth client details plus the merchant login). Brands ship from their own merchant accounts, so the platform has no keys that can read their parcels.
- Reading brands' courier keys means storing third-party secrets: encryption, rotation, and making sure they never reach the client. None of that is in the stack, and AGENTS.md says to stop and ask when keys or secrets are needed.
- Scraping the public tracking pages is ruled out by the 4.2 decisions and the 4.6 spec ("Out of scope"). It also breaks whenever a courier changes its site, may go against their terms, and can be blocked by bot protection. Pathao's page also needs the recipient's phone.
- Some product decisions are still open: what happens when the check doesn't say delivered, or can't run at all, and whether the daily sync may set `delivered` itself.

**How it can be solved (recommended path):**
1. **Optional courier connection per brand.** Brand settings take merchant API credentials for each courier. They are stored encrypted in Convex with a key held in a Convex env var, read only inside actions, and never returned by a query. Brands that don't connect keep manual tracking.
2. **Status adapter.** `convex/courierActions.ts` gets an internal action for each courier. It calls the official status endpoint for a tracking number and maps the courier's status names onto `TRACKING_STAGES`.
3. **Check on "Delivered".** `updateStage` schedules the check (`ctx.scheduler.runAfter(0, …)`) and stores the result on the shipment: `courierCheck` (`confirmed`, `not_confirmed` or `unavailable`) and `courierCheckedAt`. Suggested rule: only `confirmed` starts auto-receipt. Otherwise the creator and the admin see "Not confirmed by courier", and the creator confirms receipt by hand.
4. **Daily sync.** A cron in `convex/crons.ts` runs every `COURIER_SYNC_INTERVAL_HOURS` (24), in batches of `COURIER_SYNC_BATCH_SIZE`, over shipments whose order is `shipped` and whose brand has connected keys. It moves stages forward only and logs each change as coming from the courier.
5. **Docs and schema.** Write a new spec, because this changes the 4.2 decision. Add the new `shipments` fields, a `brandCourierAccounts` table (tech-stack.md section 5) and the two config values (section 4). Update section 9's line "Tracking is manual".

**Alternative:** the platform books parcels through its own merchant account with each courier, and the brand pays shipping through the platform. Every tracking number then belongs to the platform, so one set of platform keys covers status checks and no brand secrets are stored. It is a bigger product change, because shipping booking moves into the app.

**Not recommended:** scraping public tracking pages or using unofficial endpoints (see above).








## BRANDS CANNOT SET PRICE FOR THEIR BRIEFS

Spec: [tasks/brief-price.md](tasks/brief-price.md) (NP.1 to NP.5). Owner decisions 2026-12-16: optional brief price as the brand's offer, per-hire price, both sides negotiate before payment (3 counters each, 24 h to reply, 24 h to pay), website only.


















## L.2 Email links work only in the browser that started the flow

**What:** Convex Auth v2 sends a link (not a code) to validate an email and to reset a password. The link works only in the browser where the user started sign-up or reset, and a reset link expires after 10 minutes. Neither can be configured.

**Why it is a problem:** many users read mail in the Gmail app, which opens links in its own browser. The link then fails, and the user has to start again.

**Why it was not fixed:** Convex Auth v2 has no email code (OTP) method, and the one-browser rule is part of its security model.

**How it can be solved:** for now, `/validate-email` and `/reset-password` explain the rule in plain words and link back to start again. Later, switch to a code-based flow if Convex Auth adds one.

## L.3 Google and email accounts are not linked

**What:** a person who signs up with email and password and later uses "Continue with Google" with the same address gets a second, separate user.

**Why it is a problem:** that person sees an empty account, a second username and a second role choice.

**Why it was not fixed:** Convex Auth v2 does not document linking accounts across sign-in methods. Linking by email without that support could let someone take over an account.

**How it can be solved:** an "Add Google to my account" action for signed-in users, once Convex Auth supports attaching a second method to one user. A.6 records what actually happens today.

## L.4 Email accounts cannot sign in with their username

**What:** new accounts sign in with email and password, or with Google. Their username is a unique handle: it shows in the app and pre-fills the profile name, but it can't be used to sign in. Only old username-only accounts (no `email`) sign in with a username, through the legacy form behind "Signed up with a username?". This was task A.2, dropped after A.1.

**Why it is a problem:**
- Users who remember their username but not the email they signed up with can't get in. Their only option is a password reset to the right email.
- The sign-in page has two forms (email, and legacy username), which can confuse people about which one to use.

**Why it was not fixed:**
- The plan was a Next.js route (`app/auth/username/route.ts`) that looks up the account's email by username on the server and signs in with it, so the browser never sees the email. That needs a sign-in request built on the server and passed to `auth.convexProxyHandler`. Convex Auth v2 does not document that request's format, and the handler could not be called that way.
- Copying the request the browser sends would depend on undocumented internals. Any `@convex-dev/auth` update could silently break sign-in.
- Adding a second Username + Password credential to each account would give it two passwords. A reset by email would change only one of them.

**How it can be solved (recommended path):**
1. **Wait for official support.** If Convex Auth adds a documented server-side sign-in call, or lets one password credential have both an email and a username, build A.2 on that. The A.2 design in `docs/v2/tasks/auth-email-google.md` still applies: a server-only lookup guarded by `SERVER_LOOKUP_SECRET`, and the same error for an unknown username and a wrong password.
2. **Meanwhile, cut the confusion.** The sign-in page says "Sign in with your email" and keeps "Signed up with a username?" small. A "Forgot which email?" hint points to support.

**Alternative:** match the request format the browser sends to `/auth/signin` (visible in DevTools → Network). Pin `@convex-dev/auth` to the exact version, and add a test that fails if the format changes. It works, but every upgrade of the auth package then has to be checked by hand.

**Not recommended:**
- Looking up the email in the browser from a username. Anyone could then find a person's email address by typing their username.
- A second password credential per account (see above).

## L.5 Auth emails reach only the Resend account owner (no domain yet)

**What:** the project has no domain, so `SENDER_EMAIL` is Resend's test sender, `onboarding@resend.dev`. It delivers only to the email address of the Resend account itself. Links to other addresses (sign-up validation, password reset, adding or changing an email) do not arrive. On dev (30 November 2026), Resend rejected two emails to an outlook.com address with a 422 `validation_error`, "Invalid `to` field".

**Why it is a problem:**
- Do not deploy email sign-up to production like this. Nobody else could create an account, because sign-up needs the validation link.
- Old username accounts can still sign in, but can't add another address, so most of them can't reset a forgotten password.
- The app still says a link was sent. Emails are queued, and a rejection shows only in the Resend component's `emails` table on the Convex dashboard.
- Adding an email to an account has not been tested from start to end.

**Why it was not fixed:** Resend needs a verified domain: one the project owns, with Resend's DNS records added. A free `netlify.app` address can't be used, because those records can't be added to it.

**How it can be solved:**
1. Buy a domain and verify it at resend.com/domains.
2. Set `SENDER_EMAIL` to an address on it, on dev and on production: `npx convex env set SENDER_EMAIL no-reply@your-domain.com` (add `--prod` for production).
3. Before deploying, check that production also has `RESEND_API_KEY`, `SENDER_NAME` and `SITE_URL` (the Netlify URL).
4. Test: add an email to an old username account, open the link in the same browser, reset the password, then sign in with the username and the new password.

**Testing before then (neither tried):**
- Add a plus address of the Resend account's own email (`yourname+test@gmail.com`) on the profile page.
- Or create a second Resend account with the other address and set its API key as `RESEND_API_KEY` on dev only. Check Resend's terms first.

## L.6 A wrong post link is found only after the screenshots upload

**What:** on a `draft_approved` order, `components/orders/PostPanel.tsx` checks only that the post link starts with `https://`. Whether it is on the chosen platform's site is checked by `checkPostUrl` in `convex/posts.ts`, which runs after every screenshot has uploaded. The form also writes expected rejections to the console.

**Why it is a problem:**
- A creator on a slow phone uploads up to `MAX_PROOF_IMAGES` screenshots, then learns the link is wrong, and uploads them all again on the next try.
- The screenshots from a rejected try stay in R2, and nothing removes them.
- A normal rejection, such as "The post link must be on facebook.com or fb.watch.", shows as a red console error in development and looks like a crash.

**Why it was not fixed:** task 5.4 puts the platform-to-domain map in `convex/posts.ts` ("Keep this map local to the file") and asks the form for client checks on the screenshots.

**How it can be solved:**
1. Move the platform-to-domain map and the host check to a plain TypeScript file the browser can import, such as `convex/lib/validation.ts`. This replaces the "local to the file" rule in task 5.4.
2. In `PostPanel.tsx`, check the link against the chosen platform before the first upload. Keep the server check as the real safeguard.
3. Log only unexpected errors, not a `ConvexError`.
