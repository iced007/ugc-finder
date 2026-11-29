# Limitations

Known gaps that are deliberate for now, with the reason and a way to close each one. Bugs go in [known-issues.md](known-issues.md).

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


BRANDS CANNOT SET PRICE FOR THEIR BRIEFS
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
