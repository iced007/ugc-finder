# Security: headers

Status: approved and built 2026-12-15 on `main`. Comes from the launch checklist run of 2026-12-15: jora.bd served pages over plain HTTP with no HSTS, no content security policy, no frame protection and an `X-Powered-By: Next.js` header.

The live jora.bd is built from the `waiting` branch. A change on `main` reaches the live site only after the owner merges `main` into `waiting` (taking main's app code) and deploys.

## SH.1 Security headers and HTTPS only

**Goal:** every page sends the standard security headers, the site cannot be framed, and the live site answers only over HTTPS.

**Reads:** `apps/web/next.config.ts`; tech-stack.md section 6 (who loads R2 files, and how).

**Build:**
- `apps/web/next.config.ts`: set `poweredByHeader: false`. Add `async headers()` for `source: "/:path*"` with:
  - `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains` or `preload` yet; the Clerk subdomains must be checked first);
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`;
  - `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'` (enforced: these cannot break a page);
  - `Content-Security-Policy-Report-Only` with the full policy: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` plus the Clerk frontend host and `https://challenges.cloudflare.com`; `connect-src 'self'` plus the Clerk host, the Convex host from `NEXT_PUBLIC_CONVEX_URL` (https and wss) and `https://*.r2.cloudflarestorage.com`; `img-src 'self' data: blob: https://img.clerk.com https://*.r2.cloudflarestorage.com`; `media-src 'self' blob: https://*.r2.cloudflarestorage.com`; `frame-src https://challenges.cloudflare.com`; `worker-src 'self' blob:`; `style-src 'self' 'unsafe-inline'`; `font-src 'self'`; `form-action 'self'`.
- Clerk host: `https://clerk.jora.bd` in production, `https://*.clerk.accounts.dev` in development.
- Build the policy strings in `next.config.ts` from a small list, one host per line, so a later task can add a host in one place.

**Files:** `apps/web/next.config.ts`, `docs/v2/STATUS.md`

**Data:** none
**Config:** none
**Allowed new dependencies:** none

**Manual steps (owner):**
1. In cPanel → Domains, turn on **Force HTTPS Redirect** for `jora.bd` and `www.jora.bd`. If it does nothing, add an HTTPS rewrite at the top of `/home/smartco1/jora.bd/.htaccess`. Then `curl -sI http://jora.bd/` must answer `301` to `https://`.
2. Ask OrangeHost to redirect `www.jora.bd` to `https://jora.bd` (301).
3. Merge `main` into `waiting` and deploy, then sign in, sign up, upload and play a video with the browser console open, and report any `Content-Security-Policy` warnings.

**Stop and ask if:** a page needs a host not listed above, or the enforced part breaks any page.

**Acceptance:**
- With `npm run dev`, `curl -sI http://localhost:3000/` shows every header above and no `X-Powered-By`.
- In the browser pane on the dev server, `/` and `/signin` load with no enforced CSP error in the console.
- Not checkable by the agent (list under "Not verified"): signed-in pages, uploads and video playback with no report-only warnings; the live `curl` checks after deploy.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `SH.1 Security headers and HTTPS only — HSTS, nosniff, frame-ancestors, referrer and permissions policies, report-only CSP, no X-Powered-By`

**Out of scope:** enforcing the full CSP (a later task, once a week of signed-in use shows no warnings); nonces instead of `'unsafe-inline'` (needs dynamic rendering); HSTS `preload`; the fake pay path (`orders.pay`), which gets its own spec.
