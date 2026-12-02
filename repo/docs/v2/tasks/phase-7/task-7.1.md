# Phase 7: Polish and demo-readiness

Goal of the phase: it looks and feels like a real product. Demo: a clean walkthrough anyone can follow from the README. See [roadmap](../../roadmap.md#phase-7-polish-and-demo-readiness-m).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Owner decisions (2026-12-02).** Tasks too big for AGENTS.md's 8-file limit are split into parts (7.2a, 7.2b and so on). Notifications are in-app only; Resend stays for auth emails.
- **One file per task number, one section per part.** Each part ticks its own line in `docs/v2/STATUS.md`. One part per session.
- **Order.** Parts of one number run in letter order. 7.5a before 7.6a. 7.8 before 7.6b, because 7.8b changes the arguments of `pay` and `accept`. 7.11 last. 7.2 and 7.10 edit many screens, so run 7.2 after 7.3 to 7.9, and 7.10 after 7.2.
- **Docs are already updated.** tech-stack.md sections 4 to 7, 9 and 10 describe the Phase 7 config names, tables, fields and rules as "planned (7.x)". Tasks build to them and do not edit tech-stack.md.
- **Schema.** Every new field on an existing table is optional, so old rows stay valid.
- **Copy.** Follow brand.md "Voice" and "Payments are simulated". Waiting money reads "On hold for this order". Any screen that shows an amount also shows `SIMULATED_PAYMENT_NOTE`.
- **Tests.** Actions that call R2 cannot run in convex-test. Rules live in queries and internal mutations, which tests call directly.
- **Demo data.** Demo accounts cannot sign in. The owner's own accounts are attached to demo orders (7.1b).

## 7.1a Seed script: people and samples

**Goal:** one command fills a dev deployment with realistic demo creators, brands and sample videos, and another removes them.

**Reads:** this file's decisions; tech-stack.md sections 4, 5 (`users`, `creatorProfiles`, `brandProfiles`, `sampleVideos`) and 6 (Storage); convex/schema.ts, convex/lib/r2.ts (`headObject`), convex/lib/validation.ts, convex/samples.test.ts (`setup`, model for tests)

**Build:**
- `convex/lib/config.ts`: add `SEED_USERNAME_PREFIX`, `SEED_SAMPLE_COUNT`.
- `convex/lib/seedData.ts`: plain data. 8 made-up Bangladeshi creators (mixed categories, prices and platforms; two not approved) and 4 made-up brands. Every social link is an `https://example.com/...` address.
- `convex/seed.ts`, internal functions only. Each first throws unless the Convex env var `ALLOW_SEED` is `"true"`:
  - `run` (action): HEADs `samples/seed/1.mp4` to `SEED_SAMPLE_COUNT`, skips missing ones, then calls `insertPeople` with each key and real size.
  - `insertPeople` (mutation): throws "Demo data already exists." if a username with the prefix exists. Inserts users and profiles. Shares the given samples out in turn (`ready`, `approved`, `video/mp4`), and leaves one sample of an approved creator at review status `pending`.
  - `clear` (mutation): deletes users whose username has the prefix, their profiles and their sample rows. Never deletes R2 objects.
- `.env.example`: `ALLOW_SEED=` with a comment: a Convex env var, never set on production.

**Files:** convex/lib/config.ts, convex/lib/seedData.ts, convex/seed.ts, convex/seed.test.ts, .env.example, docs/v2/STATUS.md
**Data:** writes `users`, `creatorProfiles`, `brandProfiles`, `sampleVideos`
**Config:** adds `SEED_USERNAME_PREFIX`, `SEED_SAMPLE_COUNT`
**Allowed new dependencies:** none
**Manual steps:** on dev only, the owner uploads their own short vertical MP4s to R2 as `samples/seed/1.mp4` to `6.mp4`, runs `npx convex env set ALLOW_SEED true`, then `npx convex run seed:run`
**Stop and ask if:** the selected deployment is production, or seeding seems to need a schema change or sign-in accounts

**Acceptance:**
- convex-test: without `ALLOW_SEED`, `insertPeople` and `clear` throw and write nothing. With it, 6 creators are public, 2 are not, and samples use only the given keys. A second run throws. `clear` leaves a normal user and their profile in place.
- In the browser after the manual steps: `/creators` shows the demo creators and a sample plays.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.1a Seed script: people and samples — guarded seed:run and seed:clear with demo creators, brands and shared sample objects`

**Out of scope:** orders (7.1b), accounts that can sign in, downloading stock video.

## 7.1b Seed script: orders

**Goal:** the demo data includes orders at many stages, and the owner's own brand and creator accounts see some of them.

**Reads:** task-7.1.md decisions; tech-stack.md sections 5 (`briefs`, `orders`, `deliveries`, `posts`) and 7; convex/orderMachine.ts, convex/lib/orderRules.ts, convex/lib/ledger.ts, convex/seed.ts, convex/lib/seedData.ts, convex/seed.test.ts

**Build:**
- `convex/lib/seedData.ts`: 8 orders, each with a brief (product type `none`) and a target status: `awaiting_payment`, `paid_in_escrow`, `in_progress`, `draft_submitted`, `posted`, `live_period`, `completed` and `paid_out` (the last is `deliver_to_brand`, the rest `post_on_page`).
- `convex/seed.ts`:
  - `insertOrders({ brandUsername?, creatorUsername? })` (internal mutation, same guard): inserts each order as `draft`, then walks it to its target only through `transition`, passing the deadlines each step needs. It adds a `ready` delivery with a seed sample key where a video was sent, and a `posts` row where a post exists. It throws if there are no demo people or no seed samples, or if demo orders already exist.
  - Named accounts must exist, have the right role and have a profile. The first four orders use the named brand, the last four the named creator. The other side is always a demo user. Unnamed sides use demo users.
  - `clear` also deletes every order with a demo user on either side, and its `orderEvents`, `ledgerEntries`, `deliveries`, `posts` and `messages` rows, plus briefs left with no orders that belong to a demo brand or were made by the seed.
- Seed briefs have titles starting "Demo: ", so `clear` can find the ones on the owner's brand. Seeded orders get no timers.

**Files:** convex/seed.ts, convex/lib/seedData.ts, convex/seed.test.ts, docs/v2/STATUS.md
**Data:** writes `briefs`, `orders`, `orderEvents`, `ledgerEntries`, `deliveries`, `posts`
**Config:** uses `SEED_USERNAME_PREFIX` and the timer values
**Allowed new dependencies:** none
**Manual steps:** the owner runs `npx convex run seed:insertOrders '{"brandUsername":"…","creatorUsername":"…"}'` on dev with their own usernames
**Stop and ask if:** a status seems reachable only by patching `orders.status`

**Acceptance:**
- convex-test: all 8 orders reach their target status, each has matching `orderEvents`, and no order's release, fee and refund entries exceed its hold. `completed` and `paid_out` hold 0. An unknown username or a wrong role throws and writes nothing.
- convex-test: `clear` removes every demo order and its rows, and leaves the owner's own orders and briefs.
- In the browser: the owner's brand sees the demo orders under its briefs, and the owner's creator under Orders.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.1b Seed script: orders — eight demo orders walked through the state machine, attachable to the owner's accounts, removed by seed:clear`

**Out of scope:** shipments, disputes, demo data for later Phase 7 tables.
