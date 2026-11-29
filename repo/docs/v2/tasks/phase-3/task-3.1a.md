# Phase 3: Briefs and orders

Goal of the phase: a brand writes a brief, hires a creator, and the creator sees the request. See [roadmap](../../roadmap.md#phase-3-briefs-and-orders-m).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Split tasks.** 3.1 and 3.2 are each split into a backend task (a) and a UI task (b). `docs/v2/STATUS.md` changes only when every subtask of a task is done: 3.1a and 3.2a do not touch it; 3.1b ticks 3.1, 3.2b ticks 3.2. This replaces the AGENTS.md "Done means" STATUS step for 3.1a and 3.2a only.
- **The state machine starts in 3.2a.** `convex/orderMachine.ts` holds only `draft` to `awaiting_payment`; task 4.2 adds every other transition.
- **No payment, accept or decline yet.** Orders stop at `awaiting_payment`. Accepting and declining are Phase 4 (tech-stack.md section 7).

Do the tasks in order, one per session: 3.1a, 3.1b, 3.2a, 3.2b, 3.3.

## 3.1a Brief backend and templates

**Goal:** a brand can save briefs with a product type, declared value and an optional template, and read back its own briefs.

**Reads:** tech-stack.md sections 3, 4, 5 (`briefs`) and 9 (physical products); convex/lib/roles.ts, convex/lib/validation.ts, convex/lib/config.ts, convex/brandProfiles.ts (pattern for role checks), convex/creatorProfiles.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `briefs` table and `by_brand` index as in section 5. `brandId` is `v.id("users")`, `deadline` is a timestamp, `productType` is a `v.union` of `none`, `reimbursed`, `keep`, `return_required`.
- `convex/lib/briefTemplates.ts`: plain TypeScript, no Convex imports. `BRIEF_TEMPLATES`: `product_review`, `unboxing`, `before_after`, each with `id`, `label` and default `goals`, `tone`, `requirements`. Export the `BriefTemplateId` type.
- `convex/briefs.ts`: `create` mutation with `requireRole(ctx, ["brand"])`; the brand must have a brand profile ("Set up your brand profile first."). `title`, `product`, `tone` 1 to `BRIEF_TITLE_MAX_CHARS` characters; `goals`, `requirements` 1 to `BRIEF_TEXT_MAX_CHARS`; up to `MAX_REFERENCE_LINKS` links, each checked with `assertHttpsUrl`; `deadline` between `BRIEF_MIN_LEAD_DAYS` and `BRIEF_MAX_LEAD_DAYS` days from now; `templateId`, if given, must be in `BRIEF_TEMPLATES`. `declaredValue` is required for `keep` and `return_required` (whole taka, 1 to `DECLARED_VALUE_MAX_TAKA`) and rejected for `none` and `reimbursed`. Trim text before checking.
- `convex/briefs.ts`: `listMine` query (newest first) and `getMine({ briefId })` query. Both return `null` for a signed-out or non-brand caller; `getMine` also returns `null` for another brand's brief or a malformed ID.
- `docs/v2/tech-stack.md`: add the new config rows to section 4; mark the `briefs` row in section 5 as built.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/briefTemplates.ts, convex/briefs.ts, convex/briefs.test.ts, docs/v2/tech-stack.md
**Data:** `briefs` (new), index `by_brand` (tech-stack.md section 5)
**Config:** adds `BRIEF_TITLE_MAX_CHARS` (80), `BRIEF_TEXT_MAX_CHARS` (2000), `MAX_REFERENCE_LINKS` (5), `BRIEF_MIN_LEAD_DAYS` (3), `BRIEF_MAX_LEAD_DAYS` (60), `DECLARED_VALUE_MAX_TAKA` (50000)
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** the schema needs a field not in tech-stack.md section 5

**Acceptance (convex-test in convex/briefs.test.ts):**
- A brand with a profile saves a valid brief; `listMine` returns it. A brand without a profile and a creator are rejected.
- `keep` without `declaredValue`, `none` with one, a deadline in the past, an `http://` link, six links and an unknown `templateId` are each rejected with a readable error.
- `getMine` returns `null` for another brand's brief and for a creator caller.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** none. 3.1b ticks 3.1. Do not change `docs/v2/STATUS.md` in this task.
**Out of scope:** editing or deleting briefs, any UI (3.1b), attachments or product photos.
