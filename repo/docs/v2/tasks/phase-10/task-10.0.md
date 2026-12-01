# Phase 10: Campaigns, performance pay, wallet and ranks

Goal of the phase: a brand posts a campaign at its own price, invites creators or lets them apply, and pays each creator either a fixed price plus an optional bonus or per 1,000 views, measured through the Meta API. Earnings land in a wallet that can be withdrawn from ৳1,000. Creators rank up by completed orders. See [roadmap](../../roadmap.md#phase-10-campaigns-performance-pay-wallet-and-ranks-l).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Owner decisions (2026-12-01).**
  - The brand sets the price, and chooses the pay model per creator: `fixed_bonus` or `pay_per_view`.
  - The view target is optional. Next to it the brand sees "A view target encourages more engagement with your product."
  - Creators state a preferred model, and brands see it.
  - Many creators per campaign (`slots`).
  - Proof is the API only, never screenshots. Instagram and Facebook, with Facebook gated on 9.1 rows V20 and V21.
  - Removal stops pay and marks the profile; rank is untouched.
  - Withdraw from `WITHDRAW_MIN_TAKA`.
  - Ranks at `RANK_THRESHOLDS` (10, doubling).
  - When inviting, the brand is shown its best-matched creators first (category, then rank, then engagement), with a "Best match" badge and a one-tap Invite (10.14).
- **Rules live in the docs, not here.**
  - Tables and fields: tech-stack.md section 5, "planned (10.x)".
  - Moves and money: section 7, "Campaign orders".
  - API calls, error handling and policy: social-integration.md section 20.
  - Tasks build to them and do not edit tech-stack.md.
- **Campaign orders are ordinary orders.** A `post_on_page` order with `campaignId`, `payModel` and `terms`. Everything up to `posted` is the existing flow: pay, accept within `ACCEPT_WINDOW_HOURS`, shipping, draft, revisions, disputes. Direct-hire orders do not change.
- **One money module.** Every ledger entry for a campaign order is written in `convex/orderMachine.ts`, through `transition` or `payCampaign`. Pure math lives in `convex/lib/orderRules.ts`. No other file calls `addEntry`.
- **API work follows Phase 9's split.** Meta calls go in internal actions only, through `convex/lib/meta.ts`, and tokens are decrypted only there. Every rule and write is an internal mutation that convex-test can call directly. Tests never call Meta.
- **Terms text.** One constant, `CAMPAIGN_CREATOR_TERMS` in `lib/campaignText.ts` (10.4). It is shown on apply (10.4) and on accept (10.5): "Keep the video up at all times, even after the paid days end. Removing it may count against your profile."
- **One spec per task.** Each task ticks its own STATUS line. Run 10.0, then 10.1 to 10.6 in order. 10.7 to 10.9 need Phase 9 (9.2 to 9.8) and 9.1 rows V20 to V23; then 10.11. 10.3, 10.10 and 10.12 can run any time after 10.0; 10.13 after 10.12; 10.14 after 10.5 and 10.12. A task that goes past 8 files or 300 changed lines stops and proposes a split.
- **Not in this phase:**
  - TikTok and YouTube;
  - screenshots for campaign proof;
  - creator disputes of an API removal (tech-stack section 10);
  - real withdrawals (Stage B);
  - a new-creator boost;
  - editing a campaign's terms after an order exists;
  - notifications.

## 10.0 Docs and rules for campaigns

**Goal:** AGENTS.md allows the campaign exceptions, so later tasks are not blocked by the money rule or the "no Meta API" rule.

**Depends on:** none

**Reads:** this file's decisions; AGENTS.md ("App rules"); social-integration.md sections 2 and 20; tech-stack.md section 7 ("Campaign orders")

**Build:**
- AGENTS.md, App rules, `post_on_page` rule:
  - After "Payment is released in two parts: …", add: "Campaign orders (`orders.payModel` set) are paid day by day by `payCampaign` instead (tech-stack.md section 7, 'Campaign orders')."
  - Replace the Meta sentence with the rule quoted in social-integration.md section 2 ("Phase 10 (task 10.0) replaces that rule with").
- AGENTS.md, App rules: add "Campaign ledger entries are written only in `convex/orderMachine.ts`."
- If 9.0 has not run yet, still make only these edits. 9.0's own Meta sentence is replaced later by the same wording.

**Files:** AGENTS.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** AGENTS.md's `post_on_page` rule reads differently from tech-stack.md section 7

**Acceptance:**
- `grep -n "Campaign orders" AGENTS.md` shows the new money sentence.
- `grep -n "Meta API" AGENTS.md` shows campaign orders allowed and direct-hire proof still manual.

**STATUS line:** `10.0 Docs and rules for campaigns — AGENTS.md money and Meta rules with the campaign exception`
**Out of scope:** code, other docs (already updated when the phase was written).
