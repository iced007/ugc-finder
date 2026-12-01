## 10.1 Campaigns backend: terms, pay models and the optional target

**Goal:** a brand can create a campaign from one of its briefs, with a default pay model and terms checked on the server, and close or cancel it.

**Depends on:** 10.0

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 4 (Phase 10 rows) and 5 (`campaigns`, `campaignTerms`); convex/schema.ts; convex/lib/config.ts; convex/lib/roles.ts; convex/briefs.ts (model for brand-owned queries and mutations); convex/briefs.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: export `payModel` (`v.union` of `fixed_bonus`, `pay_per_view`) and `campaignTerms` (an object with all fields optional except `payDays`); add `campaigns` with its two indexes.
- `convex/lib/config.ts`: the 10.1 names from section 4.
- `convex/lib/campaignTerms.ts` (pure):
  - `checkTerms(model, terms)` returns the clean terms or throws a readable error. Rules:
    - `payDays` within `CAMPAIGN_PAY_DAYS_MIN..MAX`.
    - Money within `CAMPAIGN_PRICE_MIN..MAX_TAKA`.
    - `fixed_bonus`: needs `fixedPrice`. `bonus` needs `viewTarget`. No `maxPrice` or `ratePer1k`.
    - `pay_per_view`: needs `maxPrice` and either `ratePer1k` (within the rate limits) or `viewTarget`. With `viewTarget`, the rate is set to `floor(maxPrice * 1000 / viewTarget)` and must be at least `CAMPAIGN_RATE_PER_1K_MIN_TAKA`.
    - `viewTarget` within its limits. All whole numbers.
  - `holdFor(model, terms)`: `fixedPrice + (bonus ?? 0)` or `maxPrice`.
- `convex/campaigns.ts`:
  - `create({ briefId, title, platforms, slots, defaultPayModel, defaultTerms, applyBy })`. `requireRole` brand; must own the brief; `slots` 1..`CAMPAIGN_MAX_SLOTS`. `applyBy` at least 1 day ahead and no later than the brief's `deadline`. `platforms` is 1 or 2 of `instagram`, `facebook`. Status `open`.
  - `close` and `cancel` (owner only; `open` only). Closing keeps orders, cancelling is allowed only while no campaign order exists.
  - `listMine` returns the brand's campaigns, newest first, or `null` for the wrong role.
  - `getMine` returns one campaign with `hold` from `holdFor`.
- `convex/campaigns.test.ts`.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/campaignTerms.ts, convex/campaigns.ts, convex/campaigns.test.ts, docs/v2/STATUS.md
**Data:** `campaigns` (new), indexes `by_brand`, `by_status_and_applyBy`; reads `briefs`
**Config:** adds the `CAMPAIGN_PRICE_*`, `CAMPAIGN_PAY_DAYS_*`, `CAMPAIGN_MAX_SLOTS`, `CAMPAIGN_VIEW_TARGET_*` and `CAMPAIGN_RATE_PER_1K_*` names
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** a field not in tech-stack.md section 5 seems needed; Facebook must be blocked before 9.1 V20/V21 are filled (leave both allowed here; 10.2 hides Facebook)

**Acceptance:**
- convex-test (`convex/campaigns.test.ts`):
  - `fixed_bonus` with a `bonus` but no `viewTarget` is rejected. With both, the hold is fixed + bonus.
  - `pay_per_view` ৳5,000 with target 100,000 stores `ratePer1k` 50. With neither a rate nor a target it is rejected.
  - Out-of-range days, slots and amounts are rejected. A brief from another brand is rejected. A creator caller is rejected.
  - `cancel` works on a new campaign. `close` twice is rejected the second time.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.1 Campaigns backend — campaigns table, campaignTerms validator and checks, create/close/cancel/listMine`
**Out of scope:** UI (10.2), applications (10.4), orders (10.5).
