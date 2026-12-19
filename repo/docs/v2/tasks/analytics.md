# Analytics: Cloudflare Web Analytics

Owner decision 2026-12-19: count site traffic with Cloudflare Web Analytics, because cPanel's Awstats shows no domains. It is free, sets no cookies (so no consent banner) and needs no npm package. The domain does not move to Cloudflare: the site was added in the owner's Cloudflare account under Web Analytics, which gave a beacon token. The token is public (it is sent to every visitor), so it may live in the code.

CF.1 on `main`. CF.2 ports it to `waiting`, which serves jora.bd today. One task per session.

## CF.1 Cloudflare Web Analytics beacon

**Goal:** production pages load Cloudflare's beacon, so visits show in the Cloudflare Web Analytics dashboard.

**Reads:** none beyond the files below.

**Build:**
- app/layout.tsx: in production only (`process.env.NODE_ENV === "production"`), render Cloudflare's beacon script at the end of `<body>`: `https://static.cloudflareinsights.com/beacon.min.js`, `defer`, `data-cf-beacon` with token `5d615cbd63a34c6287131853e3221636`. Dev and preview builds send nothing.
- next.config.ts: add the two hosts in the one-place host list. `https://static.cloudflareinsights.com` to `script-src`, `https://cloudflareinsights.com` to `connect-src` (the beacon posts there).

**Files:** apps/web/app/layout.tsx, apps/web/next.config.ts, docs/v2/STATUS.md

**Data:** none. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** after deploy, open jora.bd and check the Cloudflare Web Analytics dashboard (visits can take a few minutes to appear).

**Stop and ask if:** the beacon needs anything beyond the script tag and the two CSP hosts.

**Acceptance:**
- `npm run dev`: no beacon script in the page and no request to cloudflareinsights.com.
- A production build serves the script tag with the token, and the report-only CSP lists both hosts.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `CF.1 Cloudflare Web Analytics beacon — production-only beacon in the root layout, two hosts added to the CSP`

**Out of scope:** cookie banner, Google Analytics, custom events, any analytics page inside the app.

## CF.2 Beacon on the waitlist site

**Goal:** jora.bd, served from `waiting`, sends visits to Cloudflare Web Analytics.

**Build:** on `waiting`, make the CF.1 layout change in its own `repo/app/layout.tsx` (no monorepo there). `waiting` has no CSP yet (SH.1 is not merged into it), so `next.config.ts` stays as it is. Deploy is the usual push to `waiting`, then cPanel Update from Remote and Deploy HEAD Commit.

**Files:** app/layout.tsx on `waiting`; docs/v2/STATUS.md on `main`

**Acceptance:** after deploy, jora.bd's page source has the beacon script, and the Cloudflare dashboard shows visits.

**STATUS line:** `CF.2 Beacon on the waitlist site — CF.1 on waiting`
