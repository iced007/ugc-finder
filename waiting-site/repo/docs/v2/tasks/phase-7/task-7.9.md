# 7.9 Paid-partnership labeling reminder

Decisions: task-7.1.md.

## 7.9 Paid-partnership labeling reminder in the posting checklist

**Goal:** before submitting a post, the creator is shown how to label it on that platform and confirms they did.

**Reads:** task-7.1.md decisions; tech-stack.md section 9; brand.md (Voice); convex/lib/validation.ts (`PLATFORMS`), components/orders/PostPanel.tsx (`SubmitForm`)

**Build:**
- `lib/partnershipLabels.ts`: for each of `PLATFORMS`, one short step, with this text: Facebook and Instagram, "Turn on the paid partnership label and tag the brand."; TikTok, "Turn on content disclosure and choose branded content."; YouTube, "Tick the paid promotion box in the video details." Plus one line for all: "Platform menus change. Check the platform's own rules before you post."
- `SubmitForm`: a "Before you submit" checklist that follows the chosen platform: the approved video is posted, the brand is tagged, the paid-partnership label is on. Each is a required checkbox. Changing the platform clears the label box. Nothing uploads until all three are ticked.

**Files:** lib/partnershipLabels.ts, components/orders/PostPanel.tsx, docs/v2/STATUS.md
**Data:** none. The answers are not stored.
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the owner compares the four lines with each platform's current help page before launch; the user signs in as a creator with a `draft_approved` order
**Stop and ask if:** the label text seems to need a legal claim

**Acceptance:**
- Each platform shows its own line; switching platform clears the label box.
- Submitting with a box empty shows a message and sends no request; with all three ticked it works as before.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.9 Paid-partnership labeling reminder in the posting checklist — per-platform label step and required checklist before submitting a post`

**Out of scope:** checking posts for labels, storing the answers, campaign posts (Phase 10).
