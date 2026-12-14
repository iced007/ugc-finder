# SEO: search visibility

Status: approved 2026-12-14; S.1 and S.2 built on `main`. The `waiting` branch (the live jora.bd) gets S.1 and the JSON-LD only: its sitemap lists `/` and `/waitlist`, and its robots.txt also blocks `/creators`, which is closed there.

Goal of the phase: Google can find, read and show every public page of jora.bd well, and never indexes signed-in pages. No code can guarantee a ranking; the owner's manual steps (Search Console, Business Profile, links from other sites) matter as much as this code.

Public pages: `/` (landing), `/creators` (directory), `/creators/[profileId]` (approved creator). Everything else is private or a sign-in flow.

## S.1 Site metadata, robots and sitemap

**Goal:** every public page has a real title, description, canonical URL and share preview; robots.txt and sitemap.xml exist.

**Reads:** brand.md (copy rules and the tagline), tech-stack.md section 2, app/layout.tsx, app/page.tsx, app/creators/page.tsx, app/opengraph-image.alt.txt.

**Build:**
- New env var `NEXT_PUBLIC_SITE_URL` (`https://jora.bd` in production), read once in lib/siteUrl.ts. `metadataBase` in app/layout.tsx uses it instead of Netlify's `URL`, which the cPanel deploy does not set. Add it to `.env.example`.
- app/layout.tsx: title template `%s | JORA`, default title and description that say "UGC creators in Bangladesh" in plain words, `openGraph` (site name, `en_BD` locale, type website) and `twitter` card `summary_large_image`, reusing app/opengraph-image.png.
- app/page.tsx: own `metadata`. app/creators/page.tsx is a client component, so the directory's `metadata` goes in a new app/creators/layout.tsx, with its own `%s | JORA` template so creator pages keep the suffix. Canonicals drop query strings.
- app/robots.ts: allow `/`, disallow the signed-in areas (`/brand`, `/creator` and its subpaths but not `/creators`, `/admin`, onboarding, sign-in and sign-up routes, `/api`), point at the sitemap.
- app/sitemap.ts: `/` and `/creators` only in this task.

**Files:** lib/siteUrl.ts (new), app/layout.tsx, app/page.tsx, app/creators/layout.tsx (new), app/robots.ts (new), app/sitemap.ts (new), .env.example, docs/v2/STATUS.md

**Data:** none. **Config:** none. **Allowed new dependencies:** none

**Manual steps:** set `NEXT_PUBLIC_SITE_URL=https://jora.bd` in the GitHub build that produces the cPanel deploy branch.

**Stop and ask if:** a signed-in route's path is unclear; app/page.tsx or app/creators/page.tsx is a client component and cannot export `metadata`.

**Acceptance:**
- `curl localhost:3000/robots.txt` lists the disallowed paths and the sitemap URL; `/creators` is not blocked.
- `curl localhost:3000/sitemap.xml` lists `/` and `/creators` with the site URL.
- View source on `/` and `/creators`: unique `<title>`, `meta description`, `link rel=canonical`, `og:image`.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.1 Site metadata, robots and sitemap — NEXT_PUBLIC_SITE_URL, titles, canonicals, robots.ts, sitemap.ts`

**Out of scope:** Bangla page versions, a new share image, analytics, Search Console code.

## S.2 Creator pages in the sitemap, structured data

**Goal:** approved creator pages are in the sitemap, and Google can read who JORA is from structured data.

**Reads:** tech-stack.md sections 4 and 5 (creatorProfiles), convex/creators.ts (the two `Public:` queries only), app/sitemap.ts, app/creators/[profileId]/page.tsx.

**Build:**
- convex/creators.ts: new query `listForSitemap`, doc comment starting `Public:`. Returns `{ profileId }` for approved creators only, at most `SITEMAP_MAX_CREATORS`. creatorProfiles has no updated time, so no `lastModified`.
- convex/lib/config.ts: add `SITEMAP_MAX_CREATORS` (5000).
- app/sitemap.ts: add one entry per creator. Cached with `"use cache"` and `cacheLife("days")` (Cache Components rejects `revalidate`). Static pages still go out if Convex fails.
- app/creators/[profileId]/page.tsx: description (bio, 160 characters) and `alternates.canonical` in the existing `generateMetadata`. Unapproved or missing profiles already 404.
- app/layout.tsx: one JSON-LD `Organization` script (name, URL, logo, description, area BD). brand.md lists no social pages; add `sameAs` once it does.

**Files:** convex/creators.ts, convex/lib/config.ts, app/sitemap.ts, app/creators/[profileId]/page.tsx, app/layout.tsx, convex/creators.test.ts (new), docs/v2/STATUS.md

**Data:** reads creatorProfiles; no schema change. **Config:** `SITEMAP_MAX_CREATORS` (new). **Allowed new dependencies:** none

**Manual steps:** keep `npx convex dev` running.

**Stop and ask if:** the sitemap query would need a schema change.

**Acceptance:**
- A test shows `listForSitemap` returns approved creators only, with no user ID fields.
- `/sitemap.xml` lists an approved creator's URL and not an unapproved one.
- The JSON-LD on `/` passes Google's Rich Results Test (owner checks, once deployed).
- `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `S.2 Creator sitemap and structured data — listForSitemap, creator URLs in sitemap, Organization JSON-LD`

**Out of scope:** Person or Review structured data for creators, per-creator share images.

## Owner steps (no code)

1. After S.1 is live: add `jora.bd` as a Domain property in Google Search Console, verify it with the TXT record in cPanel DNS, and submit `https://jora.bd/sitemap.xml`.
2. Create a Google Business Profile for JORA.
3. Get links to jora.bd: creators' bios, Bangladeshi business directories, press, the brand's Facebook and Instagram pages.
4. Check Search Console's Pages and Core Web Vitals reports monthly.
