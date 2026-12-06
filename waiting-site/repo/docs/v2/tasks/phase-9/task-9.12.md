## 9.12 Data deletion, retention and privacy page

**Goal:** the platform meets Meta's data rules: a signed data deletion callback that deletes a user's social data and answers with a status URL, a public deletion status page, automatic purging of long-broken connections, and a public privacy page that explains the social data. These URLs are what App Review (9.13) needs.

**Depends on:** 9.5 (needs `metaUserId`); 9.1 row V17

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 9 and 13 (Disconnect, "Broken for" rows); section 17 row V17; convex/socialConnections.ts (`disconnect`, for what to delete); convex/lib/socialCrypto.ts; convex/lib/meta.ts; convex/crons.ts; app/api/social/instagram/callback/route.ts (model for a route handler; do not edit); components/landing/Footer.tsx

**Build:**
- `convex/socialCompliance.ts`:
  - `parseSignedRequest(signedRequest, secret)`: an exported pure async function.
    - Splits on `.` and base64url-decodes both parts.
    - Requires `algorithm` `HMAC-SHA256`.
    - Checks the HMAC-SHA256 of the payload part with `crypto.subtle`, comparing in constant time.
    - Returns `{ userId }` or `null`.
  - `handleDeletionRequest({ signedRequest, platform })` action:
    - Uses `META_APP_SECRET` for `facebook`; for `instagram`, the secret V17 named.
    - An invalid signature returns `{ ok: false }`.
    - Otherwise it calls `deleteForMetaUser`, makes a 16-character random `confirmationCode`, and returns `{ ok: true, url: "<SITE_URL>/social/deletion/<code>", confirmationCode }`.
  - internal `deleteForMetaUser({ platform, userId, confirmationCode })`:
    - Facebook: matches `socialConnections.by_metaUserId`. Instagram: matches `externalId`.
    - Deletes the token, media and connection rows the same way `disconnect` does. Write the deletes in this file; do not edit `convex/socialConnections.ts`.
    - Inserts `socialDeletionRequests` with `status` `completed` and the count.
    - Matching nothing still records a `completed` request with count 0.
  - `getDeletionStatus({ code: v.string() })`: a query with a `Public:` doc comment. Returns `{ status, createdAt, completedAt }` or `null`. Never the platform user ID.
  - internal `purgeBroken`:
    - Connections in `needs_reauth` whose `lastSyncedAt` (or `connectedAt`) is older than `SOCIAL_PURGE_AFTER_DAYS` lose their token and media and get `stats` cleared.
    - The row stays, so the creator sees "Reconnect".
    - Batches of `SOCIAL_SYNC_BATCH_SIZE`.
- `app/api/social/meta/data-deletion/route.ts` (POST):
  - Reads `signed_request` from the form body and `platform` from the `?platform=` query (`facebook` default, `instagram` if V17 says Instagram has its own URL).
  - Calls `fetchAction(api.socialCompliance.handleDeletionRequest, …)` with no user token.
  - Answers `200` with `{ url, confirmation_code }`, or `400` for an invalid signature.
  - Never logs the body.
- `app/social/deletion/[code]/page.tsx`: public. Shows "Your <APP_NAME> social data was deleted on <date>" or "We can't find that request". Also: how to disconnect from `/creator/social` and how to contact support.
- `app/privacy/page.tsx`: public. A plain-language "Social accounts" section:
  - what is read (profile, followers, recent posts and their metrics) and what is not (passwords, messages, captions, comments, demographics);
  - why it is read; who sees what (section 14);
  - how often it is updated; how to hide, disconnect and delete;
  - that the data is deleted on disconnect or after `SOCIAL_PURGE_AFTER_DAYS` of a broken connection;
  - the deletion callback.

  The page starts with "Draft — to be reviewed with the terms in task 7.8".
- `convex/crons.ts`: run `purgeBroken` once a day.
- `components/landing/Footer.tsx`: a "Privacy" link to `/privacy`.

**Files:** convex/socialCompliance.ts, convex/socialCompliance.test.ts, app/api/social/meta/data-deletion/route.ts, app/social/deletion/[code]/page.tsx, app/privacy/page.tsx, convex/crons.ts, components/landing/Footer.tsx, docs/v2/STATUS.md
**Data:** writes `socialDeletionRequests`; deletes `socialConnections`, `socialTokens`, `socialMedia`
**Config:** uses `SOCIAL_PURGE_AFTER_DAYS`, `SOCIAL_SYNC_BATCH_SIZE`
**Allowed new dependencies:** none
**Manual steps:** the owner sets the Data Deletion Request URL in the Meta app to `<SITE_URL>/api/social/meta/data-deletion` (and the Instagram one, if V17 says it exists), and the privacy policy URL to `<SITE_URL>/privacy`
**Stop and ask if:** V17 is empty; `proxy.ts` redirects the POST route or the public pages; the privacy page needs legal wording beyond the social section

**Acceptance:**
- convex-test (`convex/socialCompliance.test.ts`):
  - A request signed in the test with a known secret parses. A changed payload, a changed signature or another algorithm returns `null`.
  - `deleteForMetaUser` removes the matching Facebook connection, its token and its media, and leaves another creator's rows.
  - `getDeletionStatus` returns `completed` for the new code and `null` for an unknown one.
  - `purgeBroken` clears a 91-day `needs_reauth` connection and leaves an 89-day one and every `active` one.
- In the browser, `/privacy` and `/social/deletion/<code>` load signed out, and the footer links to `/privacy`.
- `curl -X POST` to the route with a bad `signed_request` gets `400`.
- Usable at 360px with no horizontal scroll. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.12 Data deletion, retention and privacy page — signed Meta deletion callback with status page, daily purge of broken connections, /privacy social section, footer link`
**Out of scope:** the full terms and the lawyer review (7.8), deleting whole platform accounts, email confirmations.
