# Services 01: any service, offers from ৳200, contacts hidden until paid

Goal: brands can buy any kind of creator work, from ৳200 mini jobs up; creators show a price sign instead of a fixed price; brands may offer any amount; nobody sees the other side's contact details until the brand has paid and the creator has accepted. Owner decisions, 2026-12-05.

Selling line: **Brands: start from ৳200. Creators: endless possibilities.**

This builds on Creativity 01 (`creativity-01.md`) and replaces its price tiers (C.5). Nothing is shipped, so no migrations or backfills: old fields and seed data can be changed or removed outright.

## Decisions

**Services**
- A creator lists the services they offer. Each service maps to an existing order type, so the state machine gains no new statuses.

| Group | Services (`SERVICE_TYPES`) | Order type |
| --- | --- | --- |
| Video | `ugc_video` | `deliver_to_brand` |
| Posting | `post_on_page` (posting a video on their own page, the Creativity 01 extra) | `post_on_page` / `both` |
| Small social tasks | `story_share`, `shoutout`, `review_post`, `repost` | `post_on_page` |
| Photo content | `product_photos`, `lifestyle_photos` | `deliver_to_brand` |
| Creative work | `script_writing`, `caption_writing`, `video_editing`, `voiceover` | `deliver_to_brand` |

- `orders.serviceType` is set when the order is created and never changes.
- Photos and creative files are stored in the private R2 bucket and shown only through signed URLs, like videos. Scripts and captions can be plain text.

**Price sign, not price**
- Creators do not set a price. For each service they pick a sign from `WORKS_FROM_STEPS` ("usually works for ৳500+").
- `creatorProfiles.services[]` = `{ type, worksFrom }`. This replaces `pricePerVideo`, and Creativity 01's `priceTier` and `postingPrice`. The posting extra is now the `post_on_page` service with its own sign.
- Cards and the public profile show "From ৳X+" (the lowest sign).

**Offers**
- The brand offers any whole-taka price from `OFFER_MIN_TAKA` to `PRICE_MAX_TAKA`. An offer below the creator's sign is allowed and shows "Below their usual ৳X+".
- The flow stays: the brand pays into escrow, then the creator accepts or declines within the accept window.
- The creator may decline with an optional counter amount ("I'd do it for ৳X"). Declining refunds the brand as today. The brand can re-offer at the counter in one tap, which pre-fills a new order. No new statuses.

**Fee**
- 10% service charge on every order: `PLATFORM_FEE_PERCENT` = 10 (was 20). No minimum fee. At ৳200 the fee is ৳20; at ৳999 it is ৳100.
- Orders below `SPLIT_MIN_TAKA` are paid in one part instead of the upfront and final split (proposal, owner to confirm).

**Contacts hidden until paid and accepted**
- Contact details are shown only to the two parties of an order whose status is `accepted` or later, and never after a cancel or refund before acceptance.
- Hidden fields. Creator: `contactPhone`, social links ("My pages"), `payoutNumber`. Brand: `contactPhone`, `brandEmail`, `facebookPageUrl`, `instagramUrl`, `tiktokUrl`, `youtubeUrl`.
- Public queries (directory, public profiles, applicant cards, campaign pages) never return them. A new `contacts.getForOrder` query returns them only under the rule above.
- Before acceptance, order notes, brief text and offer text that contain a phone number, an email, a link or an @handle are blocked, with a message saying why. The check is a pure function in `convex/lib/contactFilter.ts`.
- This replaces Creativity 01's "social links are shown as My pages" on public pages: links stay optional but are shown only after acceptance.

**Categories**
- Current: beauty, food, fashion, gadgets, baby.
- Added (draft, owner to confirm or extend): home & living, health & fitness, travel, education, finance, gaming, pets, automotive, restaurants, real estate, services, events, e-commerce shops, apps.

## Numbers

| Config name | Value | What it is |
| --- | --- | --- |
| `PLATFORM_FEE_PERCENT` | 10 (was 20) | Service charge on every order, confirmed by the owner |
| `OFFER_MIN_TAKA` | 200 | Lowest offer a brand can make |
| `WORKS_FROM_STEPS` | 200, 500, 1,000, 2,500, 5,000, 10,000 | Signs a creator picks from, per service |
| `SPLIT_MIN_TAKA` | 500 (proposal) | Orders below this are paid in one part |

## Open items (owner decides in S.0; do not guess)

- The final category list.
- `SPLIT_MIN_TAKA`, or keep the two-part split for every order.
- Whether a counter offer expires, and after how long.

## Order of work

S.0 runs right after Creativity 01's C.0, so both doc passes land before C.1. C.1 then follows this file for prices: no `priceTier` or `postingPrice`. C.5 is replaced by S.2 to S.5.

## S.0 Docs and rules

**Goal:** the project docs describe services, price signs, offers, the 10% fee and the contact lock.

**Reads:** this file's decisions; mission.md; brand.md; tech-stack.md sections 4, 5, 7 and 9; the App rules in `AGENTS.md`

**Build:**
- `../CLAUDE.md` and `AGENTS.md` (keep them identical), App rules: add "Contact details are returned only to the two parties of an accepted order (`docs/v2/tech-stack.md` section 9)" and "Orders carry a `serviceType`; creators show a price sign, not a price."
- mission.md: the selling line, the service groups, offers from ৳200 and the contact lock as a protection.
- brand.md: the selling line in the copy rules.
- tech-stack.md section 4: the Numbers table names, marked planned; `PLATFORM_FEE_PERCENT` 10. Section 5: `services[]`, `orders.serviceType`, the decline counter, and the private contact fields, marked planned; remove `pricePerVideo`. Section 7: fee examples at 10% (৳999 → fee 100: 449 + 50, then 450 + 50) and the one-part rule below `SPLIT_MIN_TAKA`. Section 9: the contact lock and the message filter.
- Record the owner's answers to the open items in this file, and write full specs for S.1 to S.9.

**Files:** ../CLAUDE.md, AGENTS.md, docs/v2/mission.md, docs/v2/brand.md, docs/v2/tech-stack.md, docs/v2/tasks/services-01.md, docs/v2/STATUS.md
**Data:** none
**Config:** documents the names in the Numbers table
**Allowed new dependencies:** none
**Manual steps:** the owner answers the open items
**Stop and ask if:** an open item is unanswered, or a doc says contact details are public today

**Acceptance:**
- `diff ../CLAUDE.md AGENTS.md` prints nothing.
- No doc in the changed files says the fee is 20% or that creators set a fixed price.
- Every open item has an answer in this file.

**STATUS line:** `S.0 Docs and rules — services, price signs, offers from ৳200, 10% fee, contact lock`

**Out of scope:** code.

## Tasks after S.0 (outlines)

Each outline becomes a full spec in S.0. An outline must not be started as it is.

- **S.1 Config and validation.** `PLATFORM_FEE_PERCENT` = 10 and the fee tests; `OFFER_MIN_TAKA`, `WORKS_FROM_STEPS`, `SPLIT_MIN_TAKA` in `convex/lib/config.ts`; `SERVICE_TYPES` and the new `CATEGORIES` in `convex/lib/validation.ts`. Schema: `services[]` replaces `pricePerVideo`; add `orders.serviceType`.
- **S.2 Creator services form.** The creator picks services and a sign for each; Zod schema; checks in `upsertMine`.
- **S.3 Hire form with offers.** Service picker, offer amount from `OFFER_MIN_TAKA`, "Below their usual" note; server checks in the hire mutation.
- **S.4 Decline with counter and re-offer.** Optional counter amount on decline; one-tap re-offer for the brand.
- **S.5 Small-order money rules.** One-part payout below `SPLIT_MIN_TAKA` in `convex/lib/orderRules.ts` and `convex/orderMachine.ts`, with tests.
- **S.6 Contact lock backend.** Remove contact fields from public and pre-accept queries; add `contacts.getForOrder`; tests for every role and status.
- **S.7 Contact lock UI and message filter.** A contacts card on both order pages after acceptance; `convex/lib/contactFilter.ts` used for notes, briefs and offers, with tests.
- **S.8 Photo and creative deliveries.** Image or file upload for photo and creative services through R2 presigned URLs and signed reads, following the BP.8 photo pattern.
- **S.9 Directory and landing.** Service and category filters, "From ৳X+" on cards, the selling line on the landing page.
