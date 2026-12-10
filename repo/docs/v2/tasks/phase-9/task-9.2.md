## 9.2 Social tables, config and token encryption

**Goal:** the five Phase 9 tables, all Phase 9 config values and a tested AES-GCM helper exist, so later tasks only add functions.

**Depends on:** 9.0

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 10 ("State and CSRF", "Token storage") and 11; tech-stack.md sections 4 and 5 (Phase 9 rows); convex/schema.ts (`sampleVideos`, `deliveries` as models for `v.union` fields and indexes); convex/lib/config.ts; convex/samples.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `socialAuthSessions`, `socialConnections`, `socialTokens`, `socialMedia`, `socialDeletionRequests` exactly as in section 11. Fixed sets are `v.union` of literals. `stats` is a `v.object` of optional numbers plus `fetchedAt`. `pages` is an array of `{ pageId, name, canAnalyze }`. `socialTokens.kind` is `fb_page` or `fb_user` (9.1 row V9 says which are used).
- `convex/lib/config.ts`, with a "Phase 9" comment:
  - `CONNECTABLE_PLATFORMS` = `["instagram", "facebook"] as const`, `META_GRAPH_VERSION` = `"v27.0"`.
  - `SOCIAL_CONNECT_ERROR_CODES` = `denied`, `expired`, `ineligible`, `missing_permissions`, `already_connected`, `different_account`, `no_pages`, `not_available`, `failed`.
  - `SOCIAL_AUTH_SESSION_TTL_MINUTES` 10, `MAX_CONNECTIONS_PER_PLATFORM` 1.
  - `SOCIAL_SYNC_CRON_MINUTES` 30, `SOCIAL_SYNC_BATCH_SIZE` 10, `SOCIAL_SYNC_LEASE_MINUTES` 30, `SOCIAL_SYNC_INTERVAL_HOURS` 24, `SOCIAL_RETRY_BACKOFF_MINUTES` `[60, 240, 720, 1440]`, `SOCIAL_MAX_FAILURES` 7, `SOCIAL_MANUAL_REFRESH_COOLDOWN_MINUTES` 60.
  - `SOCIAL_MEDIA_FETCH_LIMIT` 25, `SOCIAL_METRIC_WINDOW_DAYS` 90, `SOCIAL_METRIC_SAMPLE_SIZE` 12, `SOCIAL_MIN_MEDIA_AGE_HOURS` 48, `SOCIAL_MIN_SAMPLE_ITEMS` 3, `SOCIAL_PUBLIC_MEDIA_COUNT` 6.
  - `SOCIAL_STALE_AFTER_HOURS` 72, `SOCIAL_HIDE_AFTER_DAYS` 30, `SOCIAL_PURGE_AFTER_DAYS` 90.
- `convex/lib/socialCrypto.ts` (plain TypeScript, Web Crypto only, no Convex imports):
  - `newState()`: 32 random bytes as base64url.
  - `sha256Hex(text)`.
  - `encryptToken(plain, keyBase64)` returns `{ cipher, iv, keyVersion: 1 }`: AES-256-GCM, a fresh 12-byte IV, base64 strings.
  - `decryptToken({ cipher, iv }, keyBase64)`.
  - A key that does not decode to 32 bytes throws "SOCIAL_TOKEN_KEY must be 32 bytes, base64". Error messages never include the plaintext or the key.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/socialCrypto.ts, convex/socialCrypto.test.ts, docs/v2/STATUS.md
**Data:** the five new tables (social-integration.md section 11)
**Config:** adds every name above
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** `crypto.subtle` AES-GCM is not available in convex-test's `edge-runtime` environment; the schema needs a field not in section 11

**Acceptance:**
- convex-test (`convex/socialCrypto.test.ts`):
  - Encrypt then decrypt returns the original string.
  - Two encryptions of the same string give different `cipher` and `iv`.
  - Decrypting with another key, or with a changed `cipher`, throws.
  - A 16-byte key throws the "must be 32 bytes" message.
  - `newState()` gives 43 base64url characters, different on each call.
  - `sha256Hex("abc")` equals the known SHA-256 of `"abc"`.
- `npx convex dev` pushes the schema with no errors.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.2 Social tables, config and token encryption — five Phase 9 tables, Phase 9 config, AES-GCM token helper with tests`
**Out of scope:** any function that reads or writes the new tables (9.3 on), key rotation (only `keyVersion` 1 exists).
