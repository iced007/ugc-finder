## 9.5 Social accounts page and Page picker

**Goal:** a creator opens `/creator/social`, connects once with Facebook, picks a Page, and sees the Page and its Instagram account as Verified; they can hide, reconnect or disconnect each.

**Depends on:** 9.4

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 14 (Creator) and 16; convex/facebookConnect.ts; convex/socialConnections.ts; app/creator/orders/page.tsx (creator-only page model); components/dashboard/DashboardShell.tsx; lib/config.ts (`APP_NAME`); docs/v2/brand.md

**Build:**
- `app/creator/social/page.tsx`: creator-only, renders `SocialConnections` in `DashboardShell`.
- `components/creator/SocialConnections.tsx`: one "Connect with Facebook" button (`start`), saying we never ask for a password, what is read, who sees it, and that Instagram must be a Creator or Business account linked to a Page. A card each for Instagram and the Page: Verified badge, "Show on my profile", Disconnect with a confirm step, needs-reauth with the reason and Reconnect (`rerequest` for `missing_permission`). One message per `?error=` code. "Coming soon" when not available.
- `components/creator/FacebookPagePicker.tsx`: radio list from `pendingPages`, shown for `?choosePage=`, even with one Page. Pages without `ANALYZE` disabled with the reason. If no Instagram came back, say how to link it. Expired session: "That took too long. Start again".
- `DashboardShell.tsx`: add "Social" after "Samples" in the creator nav.

**Files:** app/creator/social/page.tsx, components/creator/SocialConnections.tsx, components/creator/FacebookPagePicker.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md
**Data:** none new · **Config:** `SOCIAL_CONNECT_ERROR_CODES`
**Allowed new dependencies:** none
**Manual steps:** the owner signs in on Meta with a tester during the browser check; the agent never types Meta credentials
**Stop and ask if:** `proxy.ts` blocks the callback route
**Acceptance:**
- **User-run:** connect, consent, pick a Page: both cards show Verified. A Page without Instagram connects alone with the link instructions. Cancel and a denied permission show their messages. Disconnecting both removes the app from the tester's Facebook business integrations. A brand opening `/creator/social` is redirected.
- Usable at 360px, tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.5 Social accounts page and Page picker — /creator/social with one Meta connect, Instagram and Page cards`
**Out of scope:** metrics (9.9), the public profile (9.10), several Pages.
