# Payments: bKash sandbox

Goal of the phase: the brand's checkout (`awaiting_payment` to `paid_in_escrow`) goes through the bKash **sandbox** Tokenized Checkout instead of SSLCommerz. Money out stays manual (`docs/v2/tasks/payouts-01.md`). Everything after the hold (releases, fees, refunds) stays a simulated ledger entry.

**Status: draft, 2026-12-13. Needs the owner's approval before PB.0 starts.** The owner has no bKash sandbox credentials yet; PB.1 to PB.5 cannot be tested until they do (manual step in PB.1).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Replaces SSLCommerz checkout.** bKash takes the money in. The SSLCommerz code from P.1 to P.4 stays in the repo, switched off: its env vars are unset, so `startCheckout` throws "Checkout is not set up", and the order page no longer calls it. Do not delete or edit SSLCommerz code unless a spec here names the file.
- **Docs.** bKash Tokenized Checkout: https://developer.bka.sh/ (Tokenized Without Agreement, Grant Token, Refresh Token, Query Payment). Follow it for paths, headers and field names. If it disagrees with this file, stop and ask. bKash's own PHP plugin https://github.com/bKash-developer/bKash-for-woocommerce (maintained, 2026) is a reference for real request and response shapes only: copy no code, and the docs win.
- **Product.** Tokenized Checkout v2 **without agreement** ("Checkout Only" in the sandbox demo at merchantdemo.sandbox.bka.sh). Create Payment is `POST /tokenized-checkout/payment/create` with `callbackURL`, `amount`, `intent` `sale`, `currency` `BDT`, `merchantInvoiceNumber` and the required `payerReference`; take any other field (for example `mode`) from the v2 docs only. No agreement, no saved wallets, no Auth & Capture, no Refund API, no payout API.
- **Sandbox only.** The code holds only the sandbox base URL `https://tokenized.sandbox.bka.sh/v2/tokenized-checkout` (check it against the docs in PB.1). No live host anywhere until Stage B (tech-stack.md section 8) and the legal check. No sandbox/live switch.
- **No SDK.** Plain `fetch` from Convex actions and HTTP actions. No new dependency.
- **Flow.** Create Payment returns `paymentID` and `bkashURL`; the brand pays on bKash's page (wallet number, OTP, PIN); bKash redirects the browser to our `callbackURL` with `paymentID` and `status` (`success`, `failure`, `cancel`). On `success` we call **Execute Payment**. If Execute errors or times out, call **Query Payment** before deciding anything. A bKash payment is not taken until Execute succeeds, so a brand who closes the tab is not charged.
- **Never trust the callback by itself.** A payment is paid only when Execute or Query says `transactionStatus` `Completed`, `merchantInvoiceNumber` is our `tranId`, `currency` is `BDT` and `Number(amount)` equals `order.price` (whole taka). The `amount` sent to Create Payment is `String(price)`.
- **Token.** Grant and Refresh are limited to 2 calls an hour, and an access token lasts 1 hour. The token lives in a single-row internal table `bkashTokens`. A cron refreshes it every `BKASH_TOKEN_REFRESH_MINUTES`; other actions only read it, and call Grant only when there is no row or the refresh token has expired. Token values are read only by internal functions and never returned, logged or sent to the client. Not encrypted (1-hour token, server-only). **Owner to confirm.**
- **One machine move.** The confirmed payment calls `holdOrder(ctx, orderId, "system")` from P.2, exactly as SSLCommerz did.
- **Late or double payments.** A completed payment for an order no longer `awaiting_payment` becomes `needs_refund`; the order does not move. The owner refunds it by hand in the bKash merchant portal.
- **Refunds are manual (owner's decision, 2026-12-13).** Cancellations, declines and early removals stay simulated ledger refunds. The owner returns real money by hand in the bKash merchant portal (within bKash's 60-day refund window). No Refund API task in this phase.
- **Stuck payments.** Each new bKash payment schedules `reconcile` after `BKASH_RECONCILE_MINUTES`. If it is still `pending`, Query Payment: `Completed` is applied as above; anything else marks it `failed`.
- **Simulated `pay` stays for tests and local work.** `orders.pay` is refused with "Use checkout" when the bKash env vars are set.
- **URLs.** `callbackURL` is the Convex HTTP route `<CONVEX_SITE_URL>/bkash/callback`. After handling, it answers `303` to `<SITE_URL>/brand/orders/<orderId>?payment=<success|failed|cancelled>`.
- **`tranId`** as in P.1 (`J` plus 24 hex characters), sent as `merchantInvoiceNumber`. `payerReference` is the order's last 6 characters (no personal data).
- **Secrets (Convex env only, never Next.js):** `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`. The owner sets them; agents never read or type them.
- **Data.** `payments` gains `provider?` (`sslcommerz`, `bkash`; missing means `sslcommerz`), `paymentId?` (bKash `paymentID`), `trxId?` (bKash `trxID`), index `by_paymentId`. `review` is not used for bKash. New table `bkashTokens`: `idToken`, `refreshToken`, `expiresAt`, `refreshExpiresAt`, `updatedAt`.
- **Scope.** Order checkout only, as with SSLCommerz.
- **Order.** PB.0 to PB.5, one per session, in order.

---

## PB.0 Docs for the bKash sandbox

**Goal:** the project docs allow bKash sandbox checkout and mark SSLCommerz as switched off.

**Reads:** this file's decisions; tech-stack.md sections 1, 4, 5, 7 and 8; `.env.example`.

**Build:**
- `AGENTS.md` and the root `CLAUDE.md`: replace the payments line with "Checkout uses the bKash sandbox only (`docs/v2/tasks/payments-bkash.md`). The SSLCommerz code stays switched off. Everything after the hold is simulated with the ledger table. Payouts are manual. No live payment host, no real keys in the repo."
- tech-stack.md: section 1 swaps the payments row to bKash Tokenized Checkout sandbox (SSLCommerz noted as switched off); section 4 adds `BKASH_TOKEN_REFRESH_MINUTES` (50) and `BKASH_RECONCILE_MINUTES` (30) as planned; section 5 adds the `payments` fields and `bkashTokens` (planned, PB.1); section 7's `system` row says "bKash payment completed (PB.3)", and the brand row says "only when bKash env vars are unset"; section 8 Stage A names bKash.
- `.env.example`: the four `BKASH_*` names, commented as Convex env, sandbox credentials; the SSLCommerz lines say "switched off, leave unset".
- payments-sslcommerz.md: one line under the title: "Switched off 2026-12-13; replaced by `payments-bkash.md`."

**Files:** AGENTS.md, ../CLAUDE.md, docs/v2/tech-stack.md, .env.example, docs/v2/tasks/payments-sslcommerz.md, docs/v2/STATUS.md
**Data:** none (docs only) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** another doc says checkout must use SSLCommerz.

**Acceptance:**
- `grep -n "SSLCommerz sandbox only" AGENTS.md ../CLAUDE.md` finds nothing.
- tech-stack.md sections 4, 5 and 7 show the new names, fields and `system` row.

**STATUS line:** `PB.0 Docs for the bKash sandbox — rules, tech-stack 1/4/5/7/8, .env.example, SSLCommerz marked off`
**Out of scope:** code; mission.md and roadmap.md.

---

## PB.1 bKash client and token store

**Goal:** Convex can get a valid bKash sandbox token without breaking the 2-calls-an-hour limit.

**Reads:** this file's decisions; tech-stack.md sections 4 and 5 (payments, bkashTokens); convex/crons.ts; the bKash docs pages named in the decisions.

**Build:**
- convex/lib/config.ts: `BKASH_TOKEN_REFRESH_MINUTES` = 50, `BKASH_RECONCILE_MINUTES` = 30.
- convex/schema.ts: `bkashTokens` table; `payments` fields and index from the decisions.
- convex/lib/bkash.ts: base URL, `grantToken()`, `refreshToken(rt)`, `createPayment(token, {...})`, `executePayment(token, paymentId)`, `queryPayment(token, paymentId)`. Reads the four env vars; throws "Checkout is not set up" when any is missing. Never logs request bodies or tokens.
- convex/bkashAuth.ts: internal query `readToken`, internal mutation `saveToken`, internal action `getToken` (row valid: return it; else Grant and save), internal action `refresh` (no env vars: do nothing; else Refresh, or Grant when the refresh token expired).
- convex/crons.ts: run `bkashAuth.refresh` every `BKASH_TOKEN_REFRESH_MINUTES`.

**Files:** convex/lib/config.ts, convex/schema.ts, convex/lib/bkash.ts, convex/bkashAuth.ts, convex/crons.ts, docs/v2/STATUS.md
**Data:** `bkashTokens` (new), `payments` (new optional fields) · **Config:** the two names above · **Allowed new dependencies:** none
**Manual steps:** owner applies to bKash for sandbox merchant credentials, then sets the four `BKASH_*` vars with `npx convex env set` on the dev deployment; keep `npx convex dev` running.
**Stop and ask if:** the docs' base URL, paths or token fields differ from the decisions.

**Acceptance:**
- Owner runs `bkashAuth.getToken` from the Convex dashboard twice: one `bkashTokens` row, Grant called once (Convex logs).
- With the env vars unset, `bkashAuth.refresh` does nothing and logs no error.
- `npm run typecheck`, `npm run lint`, `npm test` pass.

**STATUS line:** `PB.1 bKash client and token store — sandbox helper, bkashTokens with cron refresh`
**Out of scope:** payments, routes, UI.

---

## PB.2 Start a bKash checkout

**Goal:** a brand can start a bKash sandbox payment for its own unpaid order and get the bKash page URL back.

**Reads:** this file's decisions; convex/payments.ts (`startCheckout` as the pattern); convex/orders.ts (`pay`); convex/lib/bkash.ts; convex/bkashAuth.ts.

**Build:**
- convex/payments.ts: action `startBkashCheckout({ orderId })`, `requireRole` brand. Reuse the internal order check from `startCheckout` (caller's order, `awaiting_payment`); no name, email or phone needed. Insert a `pending` payment with `provider` `bkash` and a new `tranId`, then `createPayment`, save `paymentId`, schedule `reconcile` (PB.4 adds it; until then schedule nothing) and return `{ url: bkashURL }`. On a bKash error, mark the payment `failed` and throw a readable message.
- convex/orders.ts: `pay` throws "Use checkout" when the four `BKASH_*` vars are set (keep the SSLCommerz check).

**Files:** convex/payments.ts, convex/orders.ts, docs/v2/STATUS.md
**Data:** `payments` · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** Create Payment needs a field not in the decisions.

**Acceptance:**
- Owner, signed in as a brand, runs `startBkashCheckout` from the dashboard on an `awaiting_payment` order: it returns a sandbox bKash URL that opens the payment page, and a `pending` `bkash` row with a `paymentId` appears.
- On another brand's order, or a paid order, it throws.
- `npm run typecheck`, `npm run lint`, `npm test` pass.

**STATUS line:** `PB.2 Start a bKash checkout — startBkashCheckout action, pay refused when bKash is set`
**Out of scope:** execute, routes, UI.

---

## PB.3 Execute and confirm a bKash payment

**Goal:** one internal path turns a completed bKash payment into the escrow hold, safely when called twice.

**Reads:** this file's decisions; convex/payments.ts (`applyValidation`, `markClosed`); convex/orders.ts (`holdOrder`); convex/payments.test.ts.

**Build:**
- convex/payments.ts: internal action `confirmBkash({ paymentId })`: `executePayment`; on error or timeout, `queryPayment`. Pass the result to internal mutation `applyBkashResult`: wrong invoice, currency or amount marks `failed`; not `Completed` marks `failed`; order no longer `awaiting_payment` marks `needs_refund`; otherwise `holdOrder(..., "system")` and mark `paid` with `trxId`. A payment already `paid` or `needs_refund` is left alone. `markClosed` also accepts a `paymentId`.
- convex/payments.test.ts: `applyBkashResult` paid path (one `hold`), called twice (still one `hold`), wrong amount, `Initiated` status, order cancelled first.

**Files:** convex/payments.ts, convex/payments.test.ts, docs/v2/STATUS.md
**Data:** `payments`, `orders`, `ledgerEntries` · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** `holdOrder` needs a change.

**Acceptance:**
- New and existing tests pass with `npm test`; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `PB.3 Execute and confirm a bKash payment — confirmBkash with query fallback, idempotent applyBkashResult with tests`
**Out of scope:** routes, UI, Refund API.

---

## PB.4 bKash callback route and reconcile

**Goal:** bKash's redirect reaches Convex, the brand lands back on its order, and a stuck payment is settled later.

**Reads:** this file's decisions; convex/http.ts; convex/payments.ts.

**Build:**
- convex/http.ts: `GET /bkash/callback` reads `paymentID` and `status`. `success`: run `payments.confirmBkash`, then `303` with `payment=success`. `failure` or `cancel`: `markClosed`, then `303` with `payment=failed` or `payment=cancelled`. Unknown `paymentID`: `303` to `SITE_URL/brand`, no change.
- convex/payments.ts: internal action `reconcile({ paymentId })` as in the decisions; `startBkashCheckout` schedules it after `BKASH_RECONCILE_MINUTES`.

**Files:** convex/http.ts, convex/payments.ts, docs/v2/STATUS.md
**Data:** `payments` · **Config:** `BKASH_RECONCILE_MINUTES` · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** bKash sends the callback as POST or with other parameter names.

**Acceptance:**
- `curl -i "<CONVEX_SITE_URL>/bkash/callback?paymentID=unknown&status=cancel"` returns `303` to `/brand` and changes no row.
- `curl -i "<CONVEX_SITE_URL>/bkash/callback?paymentID=<a pending paymentId>&status=success"` without paying leaves the order `awaiting_payment`.
- `npm run typecheck`, `npm run lint`, `npm test` pass.

**STATUS line:** `PB.4 bKash callback route and reconcile — callback with execute and redirects, scheduled query for stuck payments`
**Out of scope:** UI, IPN (not needed: nothing is charged before Execute).

---

## PB.5 Pay with bKash button

**Goal:** the brand pays through the bKash sandbox page from its order and sees the result when it comes back.

**Reads:** this file's decisions; docs/v2/brand.md (colours and copy); components/brand/BrandOrderView.tsx; convex/payments.ts (`latestForOrder`).

**Build:**
- components/brand/BrandOrderView.tsx: the pay button calls `startBkashCheckout` and sets `window.location.href` to the returned URL. Label "Pay ৳<price> with bKash (sandbox)". Remove the SSLCommerz call and its phone/email profile link. Keep the return banner and `latestForOrder` messages as they are.

**Files:** components/brand/BrandOrderView.tsx, docs/v2/STATUS.md
**Data:** `payments` (read) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the order page needs a change outside BrandOrderView.tsx.

**Acceptance (owner, signed in as a brand, on the dev deployment):**
- Pay with a bKash sandbox wallet: back on the order page it shows the paid state and the timeline shows the hold.
- Cancel on the bKash page: the order stays unpaid with "Payment cancelled."
- Usable at 360px with no horizontal scroll; the button is at least 44px tall.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `PB.5 Pay with bKash button — checkout through the bKash sandbox page`
**Out of scope:** Refund API, admin view of `needs_refund`, agreement checkout, live host, payouts.
