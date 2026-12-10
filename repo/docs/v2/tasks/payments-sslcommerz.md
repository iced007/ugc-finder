# Payments: SSLCommerz sandbox

Goal of the phase: the brand's checkout (`awaiting_payment` to `paid_in_escrow`) goes through the SSLCommerz **sandbox** hosted payment page instead of the "test payment" button. Everything after the hold (releases, fees, refunds, withdrawals) stays a simulated ledger entry.

**Status: draft, 2026-12-08. Needs the owner's approval before P.0 starts.** The owner has a sandbox merchant account (sandbox-gw.sslcommerz.com).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Docs.** SSLCommerz v4 API reference: https://sandbox-gw.sslcommerz.com/docs (the old developer.sslcommerz.com/doc/v4 link redirects). Follow it for parameter names. If it disagrees with this file, stop and ask.
- **Sandbox only.** The code holds only the sandbox host `https://sandbox-gw.sslcommerz.com` (stores made in the sandbox-gw merchant panel are not known to the older `sandbox.sslcommerz.com` host; found 2026-12-09). The live host (`securepay.sslcommerz.com`) is not written anywhere until Stage B (tech-stack.md section 8) and the legal check. No sandbox/live switch.
- **No SDK.** Plain `fetch` from Convex actions and HTTP actions. No new dependency.
- **Endpoints used.**
  - Start a session: `POST /gwprocess/v4/api.php` (form-encoded). Response JSON `status` `SUCCESS` and `GatewayPageURL`, the page the brand is sent to.
  - Check a payment: `GET /validator/api/validationserverAPI.php?val_id=…&store_id=…&store_passwd=…&format=json`. Good payment: `status` `VALID` or `VALIDATED`.
- **Never trust a callback by itself.** SSLCommerz posts a form to our success, fail, cancel and IPN URLs. Only the validation API call can mark a payment paid. A payment is paid only when validation says `VALID` or `VALIDATED`, its `tran_id` is ours, `currency_type` is `BDT` and `amount` equals `order.price` (whole taka, compared as a number).
- **Risk.** `risk_level` `1` means SSLCommerz flags the payment as risky. The payment becomes `review` and the order does not move. Admin handling of `review` is a later task.
- **One machine move.** The confirmed payment moves the order through `convex/orderMachine.ts` with actor `system`: `awaiting_payment` to `paid_in_escrow`, ledger `hold` = `price`, `acceptDeadline` set and `expireAcceptWindow` scheduled, exactly as the simulated `pay` does today.
- **Late or double payments.** A valid payment for an order that is no longer `awaiting_payment` (cancelled meanwhile, or paid in another tab) becomes `needs_refund` and the order does not move. The owner refunds it by hand in the SSLCommerz panel. Refund API calls are out of scope.
- **Simulated `pay` stays for tests and local work.** `orders.pay` is refused with "Use checkout" when both SSLCommerz env vars are set, so a deployment with keys cannot skip the gateway.
- **Customer fields SSLCommerz requires.** `cus_name` = brand `businessName`, `cus_email` = `users.email`, `cus_phone` = `brandProfiles.contactPhone` (checkout is refused with a link to the profile when either is missing). Brand profiles have no address yet, so `cus_add1` and `cus_city` are `Dhaka`, `cus_postcode` `1000`, `cus_country` `Bangladesh`, as named constants in `convex/lib/sslcommerz.ts`. **Owner to confirm.** `shipping_method` `NO`, `num_of_item` `1`, `emi_option` `0`, `product_profile` `non-physical-goods`, `product_category` `UGC video`, `product_name` `JORA order <last 6 of orderId>`.
- **URLs.** `success_url`, `fail_url`, `cancel_url` and `ipn_url` are Convex HTTP routes: `<CONVEX_SITE_URL>/sslcommerz/{success,fail,cancel,ipn}`. After handling, the browser routes answer `303` to `<SITE_URL>/brand/orders/<orderId>?payment=<success|failed|cancelled>`.
- **`tran_id`.** `J` plus 24 hex characters from `crypto.randomUUID()` (the API allows 30). Unique through index `by_tranId`.
- **Secrets (Convex env only, never Next.js):** `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`. `SITE_URL` must also be set in Convex env (check it is still there after C.8). The owner sets them; agents never read or type them.
- **Data.** New table `payments`: `orderId`, `brandId` (users), `tranId`, `amount` (whole taka), `status` (`pending`, `paid`, `failed`, `cancelled`, `review`, `needs_refund`), `valId?`, `bankTranId?`, `riskLevel?`, `createdAt`, `updatedAt`. Indexes `by_tranId`, `by_order`. A validated payment wins over an earlier `failed` or `cancelled` mark (those come from unverified browser posts).
- **Order.** P.0 to P.4, one per session, in order.

---

## P.0 Docs for the SSLCommerz sandbox

**Goal:** the project docs allow sandbox payment code for the checkout only.

**Reads:** this file's decisions; tech-stack.md sections 1, 5, 7 and 8; `.env.example`.

**Build:**
- `AGENTS.md` and the root `CLAUDE.md`: replace the payments line with "Checkout uses the SSLCommerz sandbox only (`docs/v2/tasks/payments-sslcommerz.md`). Everything after the hold is simulated with the ledger table. No live payment host, no real keys in the repo."
- tech-stack.md: section 1 adds the SSLCommerz sandbox line; section 5 adds the `payments` table (marked planned, P.1); section 7 adds the row `awaiting_payment` to `paid_in_escrow`, `system`, "SSLCommerz payment validated (P.2)" and keeps the brand row as "Simulated checkout, only when SSLCommerz env vars are unset"; section 8 says Stage A now takes sandbox payments for the hold only.
- `.env.example`: the two `SSLCOMMERZ_*` names, commented as Convex env, sandbox credentials.

**Files:** AGENTS.md, ../CLAUDE.md, docs/v2/tech-stack.md, .env.example, docs/v2/STATUS.md
**Data:** none (docs only) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** any other doc states payments must stay simulated.

**Acceptance:**
- `grep -n "Write no real payment code" AGENTS.md ../CLAUDE.md` finds nothing.
- tech-stack.md sections 5 and 7 show the `payments` table and the `system` row.

**STATUS line:** `P.0 Docs for the SSLCommerz sandbox — rules, tech-stack 1/5/7/8, .env.example`
**Out of scope:** code; mission.md and roadmap.md.

---

## P.1 Payments table and checkout start

**Goal:** a brand can ask for an SSLCommerz sandbox session for its own unpaid order and get the gateway URL back.

**Reads:** this file's decisions; tech-stack.md section 5 (orders, brandProfiles, users, payments); convex/orders.ts (`requireBrandOrder`, `pay`); convex/lib/roles.ts.

**Build:**
- convex/schema.ts: `payments` table as in the decisions.
- convex/lib/sslcommerz.ts: sandbox host, address constants, `initSession(params)` (form POST, returns `GatewayPageURL` or throws) and `validatePayment(valId)` (returns the parsed JSON). Reads the two env vars; throws "Checkout is not set up" when either is missing.
- convex/payments.ts: action `startCheckout({ orderId })`, `requireRole` brand. An internal query checks the order is the caller's and `awaiting_payment`, and loads name, email and phone. An internal mutation inserts a `pending` payment with a new `tranId`. Then `initSession` and return `{ url }`. On a gateway error, mark the payment `failed` and throw a readable message.
- convex/orders.ts: `pay` throws "Use checkout" when both env vars are set.

**Files:** convex/schema.ts, convex/lib/sslcommerz.ts, convex/payments.ts, convex/orders.ts, docs/v2/STATUS.md
**Data:** `payments` (new) · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** owner sets `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` with `npx convex env set` on the dev deployment; keep `npx convex dev` running.
**Stop and ask if:** the session API needs a parameter not listed in the decisions.

**Acceptance:**
- From the Convex dashboard's function runner, signed in as the owner's brand (owner runs it), `startCheckout` on an `awaiting_payment` order returns a `sandbox-gw.sslcommerz.com` URL that opens the sandbox payment page, and a `pending` row appears in `payments`.
- `startCheckout` on another brand's order, or a paid order, throws.
- `npm run typecheck`, `npm run lint`, `npm test` pass.

**STATUS line:** `P.1 Payments table and checkout start — payments table, sandbox session helper, startCheckout action`
**Out of scope:** callbacks, UI, refunds.

---

## P.2 Confirm a validated payment

**Goal:** one internal function turns a validated SSLCommerz payment into the escrow hold, safely when called twice.

**Reads:** this file's decisions; tech-stack.md section 7 (the `awaiting_payment` rows, money rules); convex/orderMachine.ts; convex/orders.ts (`pay`); convex/payments.ts; convex/orderMachine.test.ts as the test pattern.

**Build:**
- convex/orderMachine.ts: allow actor `system` for `awaiting_payment` to `paid_in_escrow`.
- convex/orders.ts: move the body of `pay` after the role check into `holdOrder(ctx, orderId, actor)` and use it in `pay`.
- convex/payments.ts: internal action `confirm({ tranId, valId })`: calls `validatePayment`, then internal mutation `applyValidation` with the fields it needs. The mutation applies the decisions: wrong `tran_id`, currency or amount leaves the order alone and marks the payment `failed`; `risk_level` 1 marks `review`; an order no longer `awaiting_payment` marks `needs_refund`; otherwise `holdOrder(..., "system")` and marks `paid` with `valId` and `bankTranId`. A payment already `paid`, `review` or `needs_refund` is left as it is. Internal mutation `markClosed({ tranId, status })` for `failed` and `cancelled`, only when the payment is `pending`.
- convex/payments.test.ts: `applyValidation` paid path (order `paid_in_escrow`, one `hold` entry), called twice (still one `hold`), wrong amount, risky, order cancelled first, `markClosed` after `paid` (no change).

**Files:** convex/orderMachine.ts, convex/orders.ts, convex/payments.ts, convex/payments.test.ts, docs/v2/STATUS.md
**Data:** `payments`, `orders`, `ledgerEntries` · **Config:** `ACCEPT_WINDOW_HOURS` (existing) · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the machine's existing tests need more than the actor change.

**Acceptance:**
- The new tests and all existing tests pass with `npm test`; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `P.2 Confirm a validated payment — system checkout move, holdOrder helper, idempotent applyValidation with tests`
**Out of scope:** HTTP routes, UI, refunding `needs_refund` payments.

---

## P.3 SSLCommerz callback routes

**Goal:** SSLCommerz's success, fail, cancel and IPN posts reach Convex, and the brand lands back on its order page.

**Reads:** this file's decisions; convex/http.ts; convex/payments.ts.

**Build:**
- convex/http.ts: `POST /sslcommerz/ipn`, `/sslcommerz/success`, `/sslcommerz/fail`, `/sslcommerz/cancel`. Read the form body (`tran_id`, `val_id`, `status`).
- `ipn` and `success`: when `val_id` is present, run `payments.confirm`. `ipn` answers `200` text always (log failures, never echo secrets). `success` answers `303` to `SITE_URL/brand/orders/<orderId>?payment=success`.
- `fail` and `cancel`: `payments.markClosed`, then `303` with `payment=failed` or `payment=cancelled`.
- An unknown `tran_id` answers `303` to `SITE_URL/brand` (browser routes; there is no `/brand/orders` list page) or `200` (IPN) and changes nothing. An internal query `orderIdForTran` gives the redirect target.

**Files:** convex/http.ts, convex/payments.ts, docs/v2/STATUS.md
**Data:** `payments` (read and through P.2 functions) · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** owner sets the IPN URL `<dev CONVEX_SITE_URL>/sslcommerz/ipn` in the sandbox merchant panel.
**Stop and ask if:** SSLCommerz sends the success post as GET or JSON instead of a form.

**Acceptance:**
- `curl -X POST <CONVEX_SITE_URL>/sslcommerz/cancel -d tran_id=unknown` returns `303` to `/brand/orders` and changes no row.
- `curl -X POST <CONVEX_SITE_URL>/sslcommerz/success -d tran_id=<a pending tranId> -d val_id=fake` leaves the order `awaiting_payment` (validation fails).
- `npm run typecheck`, `npm run lint`, `npm test` pass.

**STATUS line:** `P.3 SSLCommerz callback routes — ipn, success, fail and cancel HTTP routes with validation and redirects`
**Out of scope:** checking `verify_sign` (validation API is the check), UI.

---

## P.4 Brand checkout button and return banner

**Goal:** the brand pays through the sandbox page from its order and sees the result when it comes back.

**Reads:** this file's decisions; docs/v2/brand.md (colours and copy); components/brand/BrandOrderView.tsx; convex/payments.ts.

**Build:**
- components/brand/BrandOrderView.tsx: the pay button calls `startCheckout` and sets `window.location.href` to the returned URL. Label "Pay ৳<price> with SSLCommerz (sandbox)". While waiting: `loading` state; on error: the message under the button. Missing phone or email: link to `/brand/profile`.
- Return banner from the `payment` search param: `success` and the order still `awaiting_payment`: "Confirming your payment…" (the live query flips it when the IPN or success route lands); `failed`: "Payment failed. Nothing was charged."; `cancelled`: "Payment cancelled.". Remove the param from the URL after showing it.
- convex/payments.ts: query `latestForOrder` (brand owner only, `null` otherwise) returning `status` so a `review` or `needs_refund` payment shows "We are checking this payment. Contact support if it takes more than a day."

**Files:** components/brand/BrandOrderView.tsx, convex/payments.ts, docs/v2/STATUS.md
**Data:** `payments` (read) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the order page needs a change outside BrandOrderView.tsx.

**Acceptance (owner, signed in as a brand, on the dev deployment):**
- Pay an order with a sandbox test card: back on the order page it shows the paid state and the timeline shows the hold.
- Cancel on the sandbox page: the order stays unpaid with "Payment cancelled."
- Usable at 360px with no horizontal scroll; the button is at least 44px tall.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `P.4 Brand checkout button and return banner — pay through the SSLCommerz sandbox page, result banner`
**Out of scope:** admin view of `review` and `needs_refund` payments, Refund API, live host, creator payouts.
