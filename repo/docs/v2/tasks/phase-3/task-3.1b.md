## 3.1b Brief form UI

**Goal:** a brand writes a brief at `/brand/briefs/new`, optionally starting from a template, and sees its briefs at `/brand/briefs`.

**Reads:** spec 3.1a, convex/briefs.ts, convex/lib/briefTemplates.ts, convex/lib/config.ts, lib/validation/brandProfile.ts (pattern for Zod), components/brand/BrandProfileForm.tsx (pattern for layout and errors), app/brand/page.tsx (pattern for the role check), components/dashboard/DashboardShell.tsx

**Build:**
- `lib/validation/brief.ts`: Zod schema with the same rules as 3.1a, built from the `convex/lib/config.ts` constants and `BRIEF_TEMPLATES`.
- `components/brand/BriefForm.tsx`: template picker ("Start from scratch" plus each template); choosing one fills goals, tone and requirements, which stay editable. Product type as radio buttons with one-line hints from tech-stack.md section 9. Declared value field shown only for `keep` and `return_required`. Reference links: add and remove rows, up to `MAX_REFERENCE_LINKS`. Deadline as a date input, sent as the end of that day in local time. Inline errors per field, server errors shown under the form, pending state on submit. On success go to `/brand/briefs`.
- `app/brand/briefs/new/page.tsx` and `app/brand/briefs/page.tsx`: brand-only (redirect like `app/brand/page.tsx`). The list shows title, product type and deadline, newest first, and a "New brief" button. Empty state: "No briefs yet" with the same button.
- `components/dashboard/DashboardShell.tsx`: add "Briefs" (`/brand/briefs`) to the brand nav.

**Files:** lib/validation/brief.ts, components/brand/BriefForm.tsx, app/brand/briefs/new/page.tsx, app/brand/briefs/page.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md
**Data:** none (uses 3.1a)
**Config:** `BRIEF_TITLE_MAX_CHARS`, `BRIEF_TEXT_MAX_CHARS`, `MAX_REFERENCE_LINKS`, `BRIEF_MIN_LEAD_DAYS`, `BRIEF_MAX_LEAD_DAYS`, `DECLARED_VALUE_MAX_TAKA`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a rule in the Zod schema cannot match the Convex check in convex/briefs.ts

**Acceptance:**
- Picking "Unboxing" fills goals, tone and requirements. Switching product type to `keep` shows the declared value field; switching to `none` hides it.
- Submitting an empty title or an `http://` link shows an inline error without a request. A saved brief appears on `/brand/briefs` and is still there after reload.
- A creator opening `/brand/briefs` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `3.1 Brief form with product type, declared value and templates — briefs table, three templates, /brand/briefs form and list`
**Out of scope:** editing or deleting briefs, brief detail page, hiring (3.2b), draft autosave.
