## 10.2 Brand campaign pages

**Goal:** a brand creates a campaign from a brief in a form that explains both pay models and the optional target, sees what a creator can earn before saving, and manages its campaigns.

**Depends on:** 10.1

**Reads:** task-10.0.md (phase decisions); tech-stack.md section 7 ("Campaign orders", worked examples); convex/campaigns.ts; convex/lib/campaignTerms.ts; components/brand/BriefForm.tsx and app/brand/briefs/page.tsx (models for the form and list; do not edit); components/dashboard/DashboardShell.tsx; lib/validation/brief.ts (model for the Zod schema)

**Build:**
- `lib/validation/campaign.ts`: a Zod schema matching `checkTerms`, with the same limits imported from `convex/lib/config.ts`.
- `components/brand/CampaignForm.tsx`:
  - A brief picker (the brand's briefs), title, platforms, slots and apply-by.
  - A pay model choice with two cards:
    - "Fixed price + bonus": "Paid day by day while the video is up";
    - "Pay per view": "Paid for every 1,000 views".
  - Fields for the chosen model.
  - "Add a view target (optional)", with the hint "A view target encourages more engagement with your product." For `pay_per_view` it says "Rate: ৳N per 1,000 views (worked out from your target)".
  - A live preview: "Each creator can earn up to ৳<hold>. You pay ৳<hold> per creator when you accept them; anything they don't earn comes back to you."
  - Facebook is disabled, with the note "Facebook campaigns are coming soon", unless `NEXT_PUBLIC_FACEBOOK_CAMPAIGNS` is `"true"` (set only once 9.1 V20 and V21 are Confirmed).
- `app/brand/campaigns/page.tsx`: the form under "New campaign", then `listMine` cards (title, model, hold per creator, slots, apply-by, status) with Close and Cancel buttons and a confirm step.
- `DashboardShell`: "Campaigns" for brands.

**Files:** lib/validation/campaign.ts, components/brand/CampaignForm.tsx, app/brand/campaigns/page.tsx, components/dashboard/DashboardShell.tsx, .env.example, docs/v2/STATUS.md
**Data:** none (uses 10.1's functions)
**Config:** reads the 10.1 names
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand with at least one brief for the browser check
**Stop and ask if:** the brief list needs a new query; the form needs a rule `checkTerms` does not have

**Acceptance:**
- In the browser:
  - Choosing "Pay per view" with ৳5,000 and target 100,000 shows "৳50 per 1,000 views" and "up to ৳5,000".
  - Removing the target makes the rate field required.
  - A bonus without a target shows an inline error.
  - A saved campaign appears in the list and survives reload. Close changes its status.
  - The Facebook option is disabled with the env flag unset.
  - A creator opening `/brand/campaigns` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.2 Brand campaign pages — campaign form with both pay models, optional target hint and earnings preview; /brand/campaigns list`
**Out of scope:** applicants (10.5), editing terms, Facebook availability checks on the server.
