# Phase 9: Social connections and verified analytics

**Changed 2026-12-08 (D2):** Instagram is read through Facebook Login. One connect covers the Page and its linked Instagram account; there is no Instagram app ID, secret or callback.

Goal of the phase: a creator can connect an Instagram professional account and a Facebook Page through Meta's official OAuth. The platform syncs real metrics once a day and shows them on the creator's profile, labeled **Verified**, next to clearly labeled **Self-reported** numbers. See [roadmap](../../roadmap.md#phase-9-social-connections-and-verified-analytics-l) and the reference doc [social-integration.md](../../social-integration.md).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Owner decisions are answered.** The owner accepted every recommendation in social-integration.md section 18 on 2026-11-30 (D5: thumbnails + metrics + link). 9.0 writes them into AGENTS.md and tech-stack.md. If an answer changes later, update section 18 and the affected specs before the next task.
- **One spec per task, no subtasks.** Each task ticks its own line in `docs/v2/STATUS.md`. Run 9.0, then 9.1 (manual, can run in parallel with 9.2 to 9.5), then 9.2 to 9.13 in order, one per session. Every spec has a **Depends on** line.
- **API facts live in one place.** Endpoints, permissions, token rules and limits are in social-integration.md sections 3 to 9, with labels. A spec never relies on a fact marked **[Unverified]** unless 9.1 has recorded it as Confirmed in section 17. If a needed row is empty or says Not available, stop and ask.
- **Where the code goes.** social-integration.md section 10 ("Where the code goes"). Meta calls only in actions. Every rule (role, owner, uniqueness, limits, state) is checked in an internal mutation the action calls, so convex-test can cover it; actions only call Meta, encrypt and pass on (same split as Phase 5).
- **Tokens.** AES-256-GCM with `SOCIAL_TOKEN_KEY`, stored only in `socialTokens`, read only by internal functions, decrypted only in internal actions. No query, log, URL or client code ever holds a token (section 10, "Token storage").
- **Callbacks.** Next.js route handlers under `app/api/social/`. They pass `code` and `state` to a Convex action with the signed-in user's token and redirect. No `convex/http.ts` (see task A.5).
- **Errors to the UI.** Connect actions return `{ ok: true }` or `{ ok: false, code }`, where `code` is one of `SOCIAL_CONNECT_ERROR_CODES`. Internal mutations throw `ConvexError(code)` and the action maps it. The route handler redirects to `/creator/social?error=<code>`.
- **Unavailable is not zero.** Every metric field is optional. Missing means unavailable and is shown as "—" with a reason; 0 is shown as 0.
- **Development mode is enough.** Every task is accepted with Meta tester accounts. App Review and Business Verification are task 9.13 and need a registered business (decision D12).
- **No new dependencies.** `fetch` and Web Crypto only.
- **Not in this phase:** TikTok and YouTube connections, Instagram account-level insights, demographics, follower history, Facebook Reels and video-level insights, verified numbers in directory filters (D10), screenshot checks of self-reported numbers (D9), checking order posts through Meta (proof of posting stays manual).

## 9.0 Docs and rules for social connections

**Goal:** AGENTS.md and tech-stack.md describe the approved Phase 9 design, so later tasks are not blocked by the "no Meta API" rule or the "schema must match section 5" rule.

**Depends on:** none (D1 to D13 answered, social-integration.md section 18)

**Reads:** this file's decisions; social-integration.md sections 2, 10 ("Secrets", "Token storage"), 11 and 18; AGENTS.md ("App rules", "Fixed stack"); tech-stack.md sections 1, 4, 5 and 9; `.env.example`

**Build:**
- AGENTS.md, App rules: replace the Meta part of the `post_on_page` rule with the two sentences in social-integration.md section 2. Add one rule: "Social tokens are encrypted in `socialTokens`, read only by internal functions, and never returned, logged or sent to the client."
- tech-stack.md section 1: one row "Social APIs | Meta Graph API v27.0 (Instagram Login, Facebook Login for Business) | planned (Phase 9) | `fetch` only; see social-integration.md".
- tech-stack.md section 4: every Phase 9 name from task 9.2 **Config**, with its value, marked "Phase 9 (9.2)".
- tech-stack.md section 5: the five tables in social-integration.md section 11, marked "planned (9.2)", plus one line: "Deleting a user must also delete their `socialConnections`, `socialTokens` and `socialMedia` rows."
- tech-stack.md section 9: after "No scraping, no Meta API.", add "(Phase 9 reads Meta APIs only for profile analytics; see social-integration.md.)"
- `.env.example`: a commented block for `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIG_ID`, `SOCIAL_TOKEN_KEY` ("Convex env vars; set with `npx convex env set`; optional: without them Connect is hidden").

**Files:** AGENTS.md, docs/v2/tech-stack.md, .env.example, docs/v2/STATUS.md
**Data:** none (documented only) · **Config:** none (documented only) · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** section 18 shows an answer that differs from the specs

**Acceptance:**
- `grep -n "Meta API" AGENTS.md` shows the new wording with proof of posting still manual.
- tech-stack.md section 5 lists `socialAuthSessions`, `socialConnections`, `socialTokens`, `socialMedia`, `socialDeletionRequests` as planned; section 4 lists every 9.2 config name.
- `.env.example` has the six new names with empty values.

**STATUS line:** `9.0 Docs and rules for social connections — AGENTS.md Meta rule, tech-stack 1/4/5/9, .env.example`
**Out of scope:** code, roadmap edits (already done when the phase was written).
