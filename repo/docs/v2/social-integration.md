# Social connections and verified analytics

Reference for Phase 9 (`docs/v2/tasks/phase-9/`). Agents: read only the numbered sections a spec names. Section headings are stable.

Meta docs were read on 2026-11-30. The current Graph API version was **v27.0** (released 4 November 2026). Every fact about Meta carries one of these labels:

| Label | Meaning |
| --- | --- |
| **[Confirmed]** | Stated in the official Meta docs linked in section 19 |
| **[Review]** | Works only after App Review, Advanced Access and Business Verification (section 4) |
| **[Dev mode]** | Works in Development mode, for people with a role on the Meta app only |
| **[Unverified]** | Not found in the docs, or the docs contradict each other. Task 9.1 checks it with real calls before any code depends on it |
| **[Decision]** | A product choice for the owner. Section 18 lists the options and a recommendation |

## 1. Goal and scope

Creators can connect an **Instagram professional account** (Creator or Business) and a **Facebook Page**. The platform reads metrics through Meta's official APIs and shows them on the creator's profile, labeled **Verified**. Brands can then judge a creator on real numbers.

- Connecting is optional. A creator can sign up, finish the profile, be approved and take orders without it.
- The platform never asks for an Instagram or Facebook password. Sign-in happens on Meta's own pages (OAuth).
- Numbers the creator types in themselves (the existing `creatorProfiles.socialAccounts`) stay, labeled **Self-reported** (section 15).
- Out of scope: TikTok and YouTube connections, personal Facebook profiles, follower demographics, follower growth charts, ads data, publishing to Meta, comment moderation, and checking order posts through the API. Proof of posting stays manual (tech-stack.md section 9).
- **Phase 10 changes this for campaign orders only:** their post is picked from the connected account and checked daily through the API (section 20). Direct-hire orders keep manual proof.

## 2. What changes in the project rules

AGENTS.md says "Do not build scraping or Meta API checks". That line is about proof of posting on orders. This phase uses the Meta API for something else, profile analytics, so AGENTS.md needs one new rule (task 9.0, after the owner approves decision D1):

> Meta APIs are used only to read a creator's own connected account metrics for the profile (Phase 9). Proof of posting on orders stays manual: no scraping and no Meta API checks of order posts.

**Phase 10 (task 10.0)** replaces that rule with:

> Meta APIs are used to read a creator's own connected account metrics for the profile (Phase 9) and, for campaign orders only, to check the campaign post's views and that it still exists (Phase 10). Direct-hire orders keep manual proof of posting: no scraping and no Meta API checks of their posts.

No new npm dependency is needed. Meta calls use `fetch`, and token encryption uses Web Crypto (`crypto.subtle`), which Convex functions already have.

## 3. Which Meta integration to use

### Instagram: three official setups **[Confirmed]**

| | Instagram API with Instagram Login (Business Login for Instagram) | Instagram API with Facebook Login | Instagram API with Unified Login |
| --- | --- | --- | --- |
| Accounts | Instagram professional (Business or Creator). Personal accounts not supported | Instagram professional (Business or Creator) | Instagram professional |
| Facebook Page needed | No | Yes. Permissions and insights go through the Page linked to the Instagram account | No |
| Business portfolio needed | No | No | **Yes**. The client picks "their business portfolio" at login |
| Login dialog | `https://www.instagram.com/oauth/authorize` | `https://www.facebook.com/v27.0/dialog/oauth` | `https://www.facebook.com/dialog/oauth` with `config_id` |
| Token | Instagram user token, 60 days, refreshable | Facebook user token and Page token | Business Integration System User token, owned by the client's business portfolio |
| API host | `graph.instagram.com` | `graph.facebook.com` | `graph.facebook.com` |
| Insights permission | `instagram_business_manage_insights` | `instagram_manage_insights` (+ `instagram_basic`, `pages_read_engagement`, `pages_show_list`) | `instagram_manage_insights` |

Meta calls Unified Login "the recommended setup for new integrations" and says new Instagram features ship only there. But it needs every creator to own a Meta business portfolio, and the token belongs to that portfolio. Most creators in Bangladesh have neither, and the flow is built for businesses managing their own assets.

**Recommendation (decision D2): Instagram API with Instagram Login.** It is still a live, documented setup, needs no Facebook Page and no business portfolio, and gives one token per creator. Risk: if Meta later moves features only to Unified Login, a migration task follows. Nothing in the Phase 9 design depends on the Instagram Login specifics outside `convex/instagramConnect.ts` and `convex/instagramSync.ts`.

### Facebook: Pages through Facebook Login **[Confirmed]**

Facebook Pages are read with Facebook Login. An app of the Business type uses **Facebook Login for Business**, where a **configuration** (`config_id`) replaces the `scope` parameter for user-token logins. The configuration asks for `pages_show_list`, `pages_read_engagement` and `read_insights`. The login returns a user token. The platform swaps it for a long-lived user token, lists the user's Pages, the creator picks one, and the platform stores only that Page's access token.

Whether `config_id` is strictly required for every login on a Business app is **[Unverified]**. 9.1 checks the dialog with and without it.

## 4. Meta app, permissions, App Review and app modes

### One Meta app, two products

One Meta app of type **Business**, owned by the platform. Products: **Instagram** (API setup with Instagram business login), which has its own Instagram App ID and secret, and **Facebook Login for Business**. **[Confirmed]**

### Permissions requested

| Permission | Platform | Used for | Depends on |
| --- | --- | --- | --- |
| `instagram_business_basic` | Instagram Login | Profile fields, media list, token refresh | none |
| `instagram_business_manage_insights` | Instagram Login | Media insights (views, reach, likes, comments, shares, saves) | `instagram_business_basic` |
| `pages_show_list` | Facebook Login | List the Pages the creator manages | none |
| `pages_read_engagement` | Facebook Login | Page metadata, followers, posts | `pages_show_list` |
| `read_insights` | Facebook Login | Page and post insights | `pages_read_engagement`, `pages_show_list` |
| `public_profile` | Facebook Login | Needs Advanced Access before external users can log in | none |

Do not request anything else. Meta: asking for unneeded permissions "is a common reason for rejection". **[Confirmed]**

**Phase 10 adds one request:** `pages_manage_engagement`, only if 9.1 rows V20 and V21 show it is what `/{video-id}/video_insights` needs for Facebook video and Reel views. If those rows say Not available, campaigns allow Instagram only (section 20).

Not requested: `pages_read_user_content`, `pages_manage_engagement` (Meta lists it for `/{video-id}/video_insights`, see section 7), `business_management`, `instagram_business_content_publish`, `instagram_business_manage_comments`, `instagram_business_manage_messages`, and all ads permissions.

### Access levels and App Review **[Confirmed]**

- **Standard Access** (the default) only lets the app request permissions from people who have a **role on the Meta app** (admin, developer, tester).
- Creators on the platform have no role on the app, so every permission above needs **Advanced Access**. **[Review]**
- Advanced Access needs **App Review** per permission (a use-case description and a screencast per permission) and **Business Verification** of the business that owns the app.
- Until Business Verification is done, users from other businesses cannot grant permissions.
- A privacy policy URL is required. It must be public, crawlable and not geo-blocked (Platform Terms 4.a).
- A data deletion callback URL or a data deletion instructions URL is required in the app's Basic settings (section 9).
- Apps with Advanced Access must complete the yearly Data Use Checkup.
- Submission limits: 3 submissions in progress and 15 in any rolling 30 days.

### App modes **[Confirmed]**

- **Development mode:** permissions can be requested only from people with a role on the app. Everything in Phase 9 can be built and demoed this way with tester accounts. **[Dev mode]**
- **Live mode:** anyone can authorize, but only permissions approved in App Review are granted.
- Instagram tester setup (adding an Instagram account as an Instagram tester and accepting the invite) is **[Unverified]**. 9.1 writes down the exact steps.

### Blocker for real creators

Showing verified metrics for real creators needs Business Verification, which needs a registered business. Without it, Phase 9 works only for accounts with a role on the Meta app (decision D12). Every task in this phase can be finished and accepted in Development mode.

## 5. OAuth flows

Both flows start in a Convex action and end at a Next.js route handler, so the signed-in creator is known at both ends (section 10).

### Instagram (Business Login for Instagram) **[Confirmed]**

1. Authorize: `GET https://www.instagram.com/oauth/authorize` with `client_id` (the **Instagram** App ID, not the Meta app ID), `redirect_uri` (exact match with a registered URI), `response_type=code`, `scope=instagram_business_basic,instagram_business_manage_insights`, `state`. Optional: `enable_fb_login` (default `true`), `force_reauth`.
2. Redirect back: `?code=...&state=...`. A trailing `#_` is a fragment, so the server never sees it. The code is valid for 1 hour and works once.
3. Cancel: `?error=access_denied&error_reason=user_denied`.
4. Exchange the code server-side: `POST https://api.instagram.com/oauth/access_token`, form fields `client_id`, `client_secret`, `grant_type=authorization_code`, `redirect_uri`, `code`. The response has `access_token` (short-lived, 1 hour), `user_id` and `permissions` (comma-separated). It may be wrapped in a `data` array; handle both shapes. A reused code returns "Matching code was not found or was already used".
5. Long-lived token: `GET https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=...&access_token=<short>`. The response has `access_token`, `token_type`, `expires_in` (5184000 seconds = 60 days).
6. Read the account: `GET https://graph.instagram.com/v27.0/me?fields=user_id,username,account_type,profile_picture_url,followers_count,follows_count,media_count`. `account_type` is `Business` or `Media_Creator`.

**[Unverified]:** whether `/me` with `user_id` works on `graph.instagram.com`. The IG User reference page lists `id` but not `user_id`, and says `id` is "Available for Page-backed Instagram accounts". 9.1 confirms which ID stays the same across reconnects. The stored `externalId` uses that field.

### Facebook Page (Facebook Login for Business) **[Confirmed]** unless marked

1. Dialog: `GET https://www.facebook.com/v27.0/dialog/oauth` with `client_id` (Meta app ID), `redirect_uri`, `state`, `response_type=code`, and `config_id` (configuration with the three Page permissions). To ask again for a permission the creator declined, add `auth_type=rerequest`.
2. Cancel: `?error=access_denied&error_reason=user_denied`.
3. Exchange server-side: `GET https://graph.facebook.com/v27.0/oauth/access_token?client_id&redirect_uri&client_secret&code`. The response has `access_token`, `token_type`, `expires_in`. This is a short-lived user token (one to two hours).
4. Long-lived user token: `GET https://graph.facebook.com/v27.0/oauth/access_token?grant_type=fb_exchange_token&client_id&client_secret&fb_exchange_token=<short>` (about 60 days).
5. `GET /me?fields=id`: the app-scoped user ID. Store it as `metaUserId`; the deletion callback and revoke use it.
6. `GET /me/permissions`: each permission is `granted` or `declined`. All three must be `granted`.
7. `GET /me/accounts?fields=id,name,tasks,access_token`: the Pages the creator manages. Only Pages whose `tasks` include `ANALYZE` can read insights.
8. The creator picks one Page. The server reads the list again, keeps only that Page's `access_token`, and drops the user token.

A Page token taken from a long-lived user token "do[es] not have an expiration date" except in certain conditions (get-long-lived guide). The Pages "getting started" page instead calls it "short-lived". **[Unverified]**: 9.1 runs `debug_token` on a real Page token and writes down `expires_at` and `data_access_expires_at`.

## 6. Tokens

| Token | Lifetime | Renewal | Stored |
| --- | --- | --- | --- |
| Instagram short-lived | 1 hour **[Confirmed]** | Swap for long-lived at once | Never |
| Instagram long-lived | 60 days **[Confirmed]** | `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=...`. Only works if the token is at least 24 hours old, not expired, and `instagram_business_basic` is granted. The new token is valid 60 days from the refresh. A token not refreshed within 60 days expires and cannot be refreshed **[Confirmed]** | Encrypted, `socialTokens` |
| Facebook short-lived user | 1 to 2 hours **[Confirmed]** | Swap for long-lived at once | Never |
| Facebook long-lived user | about 60 days **[Confirmed]** | Login again | Encrypted on the `socialAuthSessions` row only while the creator picks a Page (at most `SOCIAL_AUTH_SESSION_TTL_MINUTES`) |
| Facebook Page | No expiry when taken from a long-lived user token, unless invalidated **[Confirmed on one page; Unverified in practice]** | Login again | Encrypted, `socialTokens` |

Invalidation:

- **[Confirmed]** Error 460: the person logged out or changed their password. Error 458: the person removed the app. Meta also says tokens "may be invalidated before the expected expiration time" for security reasons and that lifetimes may change.
- **[Confirmed]** Permissions not used for 90 days must be granted again. A daily sync uses every permission, so this should not happen while syncs run.
- **[Confirmed]** Platform Terms 7.e.iii: Meta may suspend APIs or permissions an app has not used for 28 days.
- **[Unverified]** Losing the Page role and removing a permission are expected to invalidate the Page token, but the docs read do not say so.

Revoking:

- **[Confirmed]** Facebook: `DELETE /{user-id}/permissions` with the app access token (`<app-id>|<app-secret>`) de-authorizes the app for that user.
- **[Unverified]** Instagram Login: no revoke endpoint was found. On disconnect the platform deletes its own data and tells the creator where to remove the app in Instagram's settings.

## 7. Data available

**Unavailable is not zero.** Meta returns an empty data set, or leaves out a field, when data does not exist. It does not return 0. Every metric field in the Phase 9 tables is optional: missing means unavailable, and 0 means a real zero. **[Confirmed]**

### Instagram account fields (`instagram_business_basic`) **[Confirmed]**

`user_id`, `username`, `name`, `account_type`, `profile_picture_url`, `followers_count`, `follows_count`, `media_count` (plus `biography` and `website`, which are not stored).

### Instagram media (`GET /me/media`, `instagram_business_basic`)

- **[Confirmed]** Fields: `id`, `media_type` (`IMAGE`, `VIDEO`, `CAROUSEL_ALBUM`), `permalink`, `timestamp`, `thumbnail_url` (video only), `media_url`, `like_count`, `comments_count`. Paged with `paging.cursors.after`.
- **[Confirmed]** `media_url` is left out for videos with copyrighted or licensed audio, even for the owner, and for Reels whose owner turned off downloads. Treat it as optional. Use `thumbnail_url` for videos and `media_url` for images.
- **[Confirmed]** If the owner hides like counts, or turns off likes, comments or views, those fields are left out.
- **[Unverified]** `media_product_type` (which tells a Reel from a feed video) and `caption` are listed on the media reference under "Facebook Login only". Without `media_product_type`, every `VIDEO` is treated as a Reel candidate and the metric is labeled "Average video views" (section 12). 9.1 checks both fields.
- **[Unverified]** The page size and how far back the list goes.
- **[Confirmed]** The CDN URLs are "privacy-aware" and stop working when content is deleted or expires. No lifetime is given. Never copy the files; store the URL and refresh it every sync.

### Instagram media insights (`GET /{media-id}/insights`, `instagram_business_manage_insights`) **[Confirmed]**

| Metric | Product types | Note |
| --- | --- | --- |
| `views` | FEED, REELS, STORY | "Metric in development" |
| `reach` | FEED, REELS, STORY | Estimated |
| `likes`, `comments`, `saved` | FEED, REELS | |
| `shares` | FEED, REELS, STORY | |
| `total_interactions` | FEED, REELS, STORY | "In development". Not used (section 12) |
| `ig_reels_avg_watch_time` | REELS | Not used in this phase |

- **[Confirmed]** Data may be delayed up to 48 hours. Media metrics are kept for up to 2 years.
- **[Confirmed]** Children of a carousel have no insights. Ask for the album itself.
- **[Confirmed]** Asking for a metric a media type does not support makes the request fail. Ask per media type.
- **[Confirmed]** Deprecated, never request: `impressions` (all versions since 21 April 2025; still returned for media made before 2 July 2024), `plays`, `video_views`, `clips_replays_count`, `ig_reels_aggregated_all_plays_count`, `profile_views`.
- **[Unverified]** Whether `views` and `reach` both work for `IMAGE` and `CAROUSEL_ALBUM` through Instagram Login.

### Instagram account insights (`GET /me/insights`)

Not used in this phase. `reach` and `views` are `period=day` with `metric_type=total_value`, and with no `since`/`until` they cover only 24 hours. The maximum range and the "user metrics are stored for up to 90 days" rule need checking first. `follower_count` and `online_followers` are not returned below 100 followers. **[Confirmed]** Account-level 28-day reach is a follow-up.

### Facebook Page fields (Page token, `pages_read_engagement`)

- **[Confirmed]** `name`, `link`, `followers_count`, `fan_count` (returns `followers_count` on New Pages Experience Pages), `verification_status`.
- **[Confirmed]** `picture` is an edge, not a field. **[Unverified]** whether `picture{url}` field expansion or `GET /{page-id}/picture?redirect=false` is the working call.

### Facebook Page insights (`GET /{page-id}/insights`, `read_insights`, a Page token with `ANALYZE`)

| Metric | Periods | Status |
| --- | --- | --- |
| `page_media_view` | day, week, days_28 | **[Confirmed]** valid in v27.0. Replaces `page_impressions` |
| `page_total_media_view_unique` | days_28 is **[Unverified]** | **[Confirmed]** valid. Replaces `page_impressions_unique` |
| `page_post_engagements` | day, week, days_28 | **[Confirmed]** valid |
| `page_video_views` | day, week, days_28 | **[Confirmed]** valid |
| `page_follows` | day | **[Confirmed]** valid. Replaces `page_fans`. Not used |

- **[Confirmed]** Deprecated, never request: `page_impressions*`, `page_fans*`, `page_fan_adds`, `page_fan_removes`, `post_impressions*`, `page_views_*`, `page_video_views_unique`, `post_video_views_unique`.
- **[Confirmed]** Page Insights only exists for Pages with 100 or more likes. Interactions on Reels are not counted. At most 90 days can be read at a time.

### Facebook posts, videos and Reels

- **[Confirmed]** `GET /{page-id}/published_posts`: `limit` up to 100, about 600 posts per year. Meta says the "Page Public Content Access" feature "may be required". `GET /{page-id}/feed` needs a `CREATE_CONTENT`, `MANAGE` or `MODERATE` task plus `pages_read_user_content`, so it is not used.
- **[Confirmed]** Post fields `created_time`, `permalink_url`, `full_picture`. Post insights (lifetime): `post_media_view`, `post_total_media_view_unique`, `post_reactions_by_type_total`, `post_clicks`.
- **[Unverified]** `comments.summary(true)` and `shares` counts with our three permissions. Whether `/published_posts` works without Page Public Content Access when we use the Page's own token.
- **[Unverified]** Listing Reels: the Reels guide shows `GET /{page-id}/video_reels`, but the endpoint reference says reading is not supported. Reels metrics (`blue_reels_play_count`, `fb_reels_total_plays`, `post_video_avg_time_watched`) exist on `/{video-id}/video_insights`, but that page lists `pages_manage_engagement`, which this phase does not request.

**Phase 9 Facebook scope:** Page identity, followers and the four Page-level 28-day metrics (9.7). Recent posts are built only if 9.1 confirms `/published_posts` and post insights work with the three permissions. Facebook Reels and video-level views are out of scope.

## 8. Rate limits and errors

**[Confirmed]**

- Instagram (Business Use Case): calls within 24 hours = 4800 × impressions of the account, per app and account pair.
- Pages API with a Page token: calls within 24 hours = 4800 × engaged users of the Page.
- User or app tokens: Platform limit, 200 × daily active users per hour for the app.
- Headers to read: `X-App-Usage` (percent used) and `X-Business-Use-Case-Usage` (per object, with `estimated_time_to_regain_access` in minutes).
- Rate-limit error codes: `4` (app), `17` (user), `32` (Pages, user token), `613` (custom), `80001` (Pages, Page token), `80002` (Instagram). Stop calling until the time to regain access has passed.

One sync costs about 2 + `SOCIAL_MEDIA_FETCH_LIMIT` calls per account per day, far under these limits.

Error classes used by `convex/lib/meta.ts`:

| Class | When | Effect |
| --- | --- | --- |
| `auth` | code `190` (any subcode, including 458, 460) **[190 Unverified: not re-read]** | connection to `needs_reauth`, reason `token_invalid` |
| `permission` | code `10` or `200`–`299` **[Unverified]** | `needs_reauth`, reason `missing_permission` |
| `rate_limited` | codes above, or a usage header at 100 | retry after `estimated_time_to_regain_access`, or the backoff, whichever is later |
| `not_found` | code `100` on the account or Page object **[Unverified]** | `needs_reauth`, reason `account_unavailable` |
| `transient` | HTTP 5xx, codes `1` and `2`, network failure | backoff |
| `other` | anything else | backoff, `syncStatus` `failed`. Retries continue; after `SOCIAL_MAX_FAILURES` in a row the creator sees "Sync keeps failing" |

## 9. Policy constraints

**[Confirmed]** unless marked. Sources: Platform Terms and Developer Policies, both updated 3 February 2026.

- **Use only for the stated purpose.** Data may be used only as disclosed in the privacy policy and the App Review submission (Terms 3.a.viii, 4.c). Using it for something new needs a new review (3.a.vii). Here the purpose is "show the creator's own account performance to brands on the creator's profile, with the creator's consent". **Phase 10 adds a second purpose:** "measure the views of a post the creator chose for a paid campaign, to calculate the creator's pay, with the creator's consent". It must be in the privacy policy and in the App Review use-case text for each permission (9.13), or real creators cannot use campaigns.
- **No selling or sharing.** No selling, licensing or transferring Platform Data (3.a.iv). Never share access tokens, app secrets or Meta user IDs (6.a.iv).
- **Delete when not needed.** Delete data as soon as reasonably possible when it is no longer needed, or when the user asks, and give an easy way to ask (3.d.i). Phase 9: disconnect deletes everything at once (section 13). A connection that has been broken for `SOCIAL_PURGE_AFTER_DAYS` loses its metrics and media (9.12).
- **Privacy policy** must say what is collected, why, and how to request deletion (4.b).
- **Data deletion.** The app needs a data deletion callback URL or an instructions URL. The callback gets a `POST` with a `signed_request` (HMAC-SHA256 with the app secret, holding the app-scoped `user_id`) and must answer `{ "url": "<status page>", "confirmation_code": "<code>" }`. **[Unverified]** whether the Instagram product has its own deauthorize and deletion URLs and which secret signs them.
- **Security incidents** must be reported to Meta as soon as practicable (6.b).
- **Instagram display rule (Developer Policies 6.2):** "Don't use the Instagram Platform to simply display User Content … without our prior permission." The Phase 9 preview shows the creator's own content as **analytics** (a thumbnail and a link next to its metrics), not as a feed or gallery. The App Review use-case text says so. Whether Meta accepts thumbnails is **[Unverified]**. Fallback: a list with metrics and a "View on Instagram" link and no images (decision D5).
- **No copying media.** Never download Instagram or Facebook media into R2 or Convex. That would be "import or backup", which 6.2 also restricts.
- **oEmbed is not an option** for analytics. Its terms forbid "deriving information … for analytics purposes".
- **Versions.** Each Graph API version works for at least two years. Pin `META_GRAPH_VERSION` in config. A follow-up task moves it forward before it expires.

## 10. Architecture

### Where the code goes

| Piece | File | Runs as |
| --- | --- | --- |
| Tables | `convex/schema.ts` | |
| Limits and timers | `convex/lib/config.ts` | |
| AES-GCM, random state, SHA-256 | `convex/lib/socialCrypto.ts` (plain TS, Web Crypto) | inside actions and mutations |
| Graph fetch, version, error classes, usage headers, env | `convex/lib/meta.ts` | actions only |
| Auth sessions, connections, tokens, disconnect (no Meta calls) | `convex/socialConnections.ts` | queries, mutations, internal functions |
| Instagram connect | `convex/instagramConnect.ts` | actions |
| Facebook connect, Page picker, revoke | `convex/facebookConnect.ts` | actions |
| Sync dispatcher, backoff, manual refresh | `convex/socialSync.ts` | internal mutations and queries |
| Instagram sync | `convex/instagramSync.ts` | internal actions |
| Facebook sync | `convex/facebookSync.ts` | internal actions |
| Metric formulas | `convex/lib/socialMetrics.ts` (pure) | |
| Read models for the creator and brands | `convex/socialAnalytics.ts` | queries |
| Deletion callback and purge | `convex/socialCompliance.ts` | action, internal functions |
| OAuth callbacks | `app/api/social/instagram/callback/route.ts`, `app/api/social/facebook/callback/route.ts` | Next.js route handlers |
| Meta deletion callback | `app/api/social/meta/data-deletion/route.ts` | Next.js route handler |
| Creator page | `app/creator/social/page.tsx`, `components/creator/SocialConnections.tsx`, `components/creator/FacebookPagePicker.tsx`, `components/creator/SocialAnalytics.tsx` | |
| Brand preview | `components/social/SocialAnalyticsPreview.tsx`, `components/social/MetricTile.tsx`, `lib/socialFormat.ts` | |

### Why the callbacks are Next.js route handlers

The repo has no `convex/http.ts`. Convex Auth mounts its own HTTP routes through components, and task A.5 says to stop and ask before adding `convex/http.ts`. A route handler on the Next.js origin also gets the creator's auth cookie. So the callback knows who is signed in, and the Convex action checks that the same creator started the flow. The handler only passes `code` and `state` on. It never sees a token or a secret, and it never logs the query string.

Flow (Instagram; Facebook adds the Page step):

```
Creator taps Connect
  → action instagramConnect.start (requireRole creator, saved profile)
      creates socialAuthSessions row {userId, platform, stateHash, expiresAt}
      returns the authorize URL with the raw state
  → browser goes to instagram.com, creator signs in there and approves
  → GET /api/social/instagram/callback?code&state   (or ?error=access_denied)
      route handler: fetchAction(api.instagramConnect.complete, {code, state}, {token})
  → action complete: consumeAuthSession (same user, not expired, unused)
      code → short token → long token → /me → checks → encrypt
      upsertConnection + storeToken, schedule first sync
  → redirect to /creator/social?connected=instagram  or  ?error=<code>
```

Redirect URIs are `<SITE_URL>/api/social/instagram/callback` and `<SITE_URL>/api/social/facebook/callback`, registered exactly in the Meta app. Whether Meta accepts `http://localhost` is **[Unverified]**. If it does not, test on the Netlify URL (decision for 9.1).

### State and CSRF

- `state` = 32 random bytes, base64url. Only its SHA-256 is stored, on a `socialAuthSessions` row with `userId`, `platform` and `expiresAt` = now + `SOCIAL_AUTH_SESSION_TTL_MINUTES`.
- `consumeAuthSession` rejects a missing, expired, used, wrong-platform or other-user session, and marks it used in the same mutation. A replayed callback fails.
- The cron in 9.3 deletes expired sessions, including any Facebook user token held for the Page picker.

### Token storage

- AES-256-GCM through `crypto.subtle`, with a fresh 12-byte IV per encryption. The key is the base64 Convex env var `SOCIAL_TOKEN_KEY` (32 bytes). Each row stores `keyVersion` (starts at 1) so the key can be rotated later.
- Tokens live in their own table, `socialTokens`. Only internal functions read it. No public query or mutation reads or returns it, so a new public field can never leak a token.
- Decryption happens only inside internal actions, just before a Meta call. Plaintext tokens are never written to the database, returned, logged, put in a URL the browser sees, or saved in browser storage.
- `convex/lib/meta.ts` never logs request URLs (they hold `access_token`) or raw Meta error bodies. It logs `code`, `error_subcode` and `type` only.
- **[Unverified]** `appsecret_proof` (HMAC of the token with the app secret) and the app setting "Require App Secret": 9.1 checks them. If they work on both hosts, `meta.ts` sends the proof on every call.

### Secrets (Convex env vars, never committed)

| Var | What |
| --- | --- |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | From the Instagram product of the Meta app (not the Meta app ID) |
| `META_APP_ID`, `META_APP_SECRET` | Meta app ID and secret (Facebook Login, deletion callback, app token for revoke) |
| `META_LOGIN_CONFIG_ID` | Facebook Login for Business configuration ID. Meta says it is not a secret, but it lives with the rest |
| `SOCIAL_TOKEN_KEY` | 32 random bytes, base64. Make one with `openssl rand -base64 32` |
| `SITE_URL` | Already set (auth phase). Base of the redirect URIs |

They are read with `process.env` through a helper in `convex/lib/meta.ts`, like `convex/lib/r2.ts`, and are **not** added to the required `env` block in `convex/convex.config.ts`. A deployment without them still pushes, and `socialConnections.availability` reports the platform as not available, so the UI hides its Connect button.

### Ownership and uniqueness

- Signing in with Meta proves the creator controlled the account at that moment. For Facebook, the Page must have `ANALYZE` in the creator's `tasks`.
- One `externalId` per platform can be connected to only one creator at a time. Index `by_platform_and_externalId`. A second creator gets `already_connected` (decision D4).
- A creator has at most `MAX_CONNECTIONS_PER_PLATFORM` (1) connection per platform (decision D3). Reconnecting must return the same `externalId`. A different one gets `different_account`: disconnect first.
- Only `creator` users with a saved `creatorProfiles` row can connect.

## 11. Data model

Phase 9 tables (task 9.2). `creatorId` is `users` ID, like `sampleVideos.creatorId`. Times are ms since epoch.

| Table | Fields | Indexes |
| --- | --- | --- |
| `socialAuthSessions` | `userId`, `platform` (`instagram`, `facebook`), `stateHash`, `expiresAt`, `usedAt?`, `status` (`started`, `awaiting_page`, `done`), `pages?` (array of `{ pageId, name, canAnalyze }`), `userTokenCipher?`, `userTokenIv?`, `keyVersion?`, `metaUserId?` | `by_stateHash`, `by_expiresAt`, `by_user` |
| `socialConnections` | `creatorId`, `platform`, `externalId`, `metaUserId?` (Facebook), `handle` (Instagram username or Page name), `profileUrl`, `pictureUrl?`, `accountType?` (`business`, `creator`, `page`), `status` (`active`, `needs_reauth`), `reauthReason?` (`token_invalid`, `token_expired`, `missing_permission`, `account_unavailable`, `ineligible`), `showOnProfile` (boolean), `stats?` (object, below), `connectedAt`, `lastSyncAttemptAt?`, `lastSyncedAt?`, `syncStatus` (`pending`, `ok`, `failed`, `rate_limited`), `syncErrorClass?`, `failureCount`, `nextSyncAt`, `lastManualRefreshAt?` | `by_creator`, `by_platform_and_externalId`, `by_status_and_nextSyncAt`, `by_metaUserId` |
| `socialTokens` | `connectionId`, `kind` (`ig_user`, `fb_page`), `cipher`, `iv`, `keyVersion`, `issuedAt`, `expiresAt?`, `refreshedAt?`, `scopes[]` | `by_connection` |
| `socialMedia` | `connectionId`, `externalId`, `kind` (`reel`, `video`, `image`, `carousel`, `post`), `permalink`, `thumbnailUrl?`, `publishedAt`, `views?`, `reach?`, `likes?`, `comments?`, `shares?`, `saves?`, `metricsFetchedAt?` | `by_connection_and_publishedAt`, `by_connection_and_externalId` |
| `socialDeletionRequests` | `confirmationCode`, `platform`, `status` (`received`, `completed`), `deletedConnections` (number), `createdAt`, `completedAt?` | `by_code` |

`stats` (all optional except `fetchedAt`): `followers`, `following`, `mediaCount` (Instagram); `followers`, `mediaViews28d`, `uniqueViewers28d`, `postEngagements28d`, `videoViews28d` (Facebook); `fetchedAt`.

Rules:

- No captions, no comment text, no demographics, no follower lists. Media rows keep only what the preview shows.
- `socialMedia` holds at most `SOCIAL_MEDIA_FETCH_LIMIT` rows per connection. Each sync upserts by `externalId` and deletes rows that dropped out of the fetched set.
- `creatorProfiles.socialAccounts` is not changed. It is the self-reported data (section 15).
- Computed metrics (section 12) are not stored. `convex/socialAnalytics.ts` computes them on read from at most `SOCIAL_MEDIA_FETCH_LIMIT` rows.

## 12. Metric definitions

Meta-returned metrics are shown as-is. Computed metrics come from `convex/lib/socialMetrics.ts` and are labeled "Calculated by <APP_NAME> from your last N posts".

| Metric | Source | Definition |
| --- | --- | --- |
| Followers | Meta (`followers_count`) | As returned at the last successful sync |
| Following, Posts | Meta (`follows_count`, `media_count`) | Instagram only |
| Facebook 28-day metrics | Meta (Page insights, `days_28`) | Latest `days_28` value. Labels: "Media views (28 days)", "Unique viewers (28 days)", "Post engagements (28 days)", "Video views (28 days)" |
| Average Reel views | Computed | See below |
| Engagement rate | Computed | See below |
| Content metrics | Meta (media insights) | Per item: views, reach, likes, comments, shares, saves |

**Sample.** For each connection, the media rows that:

1. were published in the last `SOCIAL_METRIC_WINDOW_DAYS` (90) days,
2. are older than `SOCIAL_MIN_MEDIA_AGE_HOURS` (48), because insights can lag 48 hours and young posts are still growing,
3. are not Stories (never fetched) or carousel children (never fetched).

Take the newest `SOCIAL_METRIC_SAMPLE_SIZE` (12) of these.

**Average Reel views** = mean of `views` over the sample items of kind `reel`, with `views` present. It is rounded to a whole number. It needs at least `SOCIAL_MIN_SAMPLE_ITEMS` (3) such items; otherwise it is unavailable, with the reason "Not enough recent Reels". If 9.1 shows Reels cannot be told apart from videos, the kind is `video`, and the label is "Average video views". The median of the same items is computed too (decision D8 picks which one is shown).

**Engagement rate** = mean over sample items of `(likes + comments + shares + saves) ÷ followers × 100`, to one decimal.

- An item counts only if all four insights values are present.
- `followers` is the follower count at the last sync. There is no history, so older posts are divided by today's count. The label says "by followers".
- It needs at least `SOCIAL_MIN_SAMPLE_ITEMS` counted items and `followers` > 0; otherwise it is unavailable.
- `total_interactions` is not used because Meta marks it "in development".
- Facebook: no engagement rate in this phase. If posts are built (9.7), the same formula uses reactions + comments + shares, only where all three are present.

**Average reach per post** (shown to brands under the engagement rate) = mean `reach` over sample items with `reach` present, minimum `SOCIAL_MIN_SAMPLE_ITEMS`. Meta marks reach "estimated", and the label says so.

**Limits stated in the UI:** Meta data can be up to 48 hours behind. Reach is estimated. Hidden like counts make posts drop out of the sample. Numbers cover only posts on the connected account.

## 13. Sync and lifecycle

| Event | What happens |
| --- | --- |
| Connect | Connection `active`, `syncStatus` `pending`, `nextSyncAt` now. The connect action schedules the first sync at once (from 9.6 and 9.7) |
| Cron every `SOCIAL_SYNC_CRON_MINUTES` | `dispatchDue` takes up to `SOCIAL_SYNC_BATCH_SIZE` `active` connections with `nextSyncAt` ≤ now, sets `nextSyncAt` = now + `SOCIAL_SYNC_LEASE_MINUTES` (so a slow run is not picked up twice), and schedules one sync action each |
| Success | Stats and media replaced, `lastSyncedAt` = now, `syncStatus` `ok`, `failureCount` 0, `nextSyncAt` = now + `SOCIAL_SYNC_INTERVAL_HOURS` |
| `rate_limited` / `transient` / `other` | `failureCount` + 1, `nextSyncAt` = now + `SOCIAL_RETRY_BACKOFF_MINUTES[min(failureCount - 1, last)]`, or later if Meta's `estimated_time_to_regain_access` is longer. Last good data stays |
| `auth` / `permission` / `not_found` | `status` `needs_reauth` with the reason. Syncs stop. Last good data stays until the stale rules hide it |
| Instagram token refresh | In the Instagram sync, before the Meta calls: if `refreshedAt ?? issuedAt` is older than `IG_TOKEN_REFRESH_AFTER_DAYS` (30), refresh and store the new token. If refreshing fails with `auth`, go to `needs_reauth` with `token_expired` |
| "Refresh now" (creator) | Allowed once per `SOCIAL_MANUAL_REFRESH_COOLDOWN_MINUTES` per connection. Sets `nextSyncAt` = now and schedules a sync |
| Reconnect | Same OAuth flow. Same `externalId` required. New token, `status` `active`, sync scheduled |
| Disconnect | Deletes the token, media rows and the connection in one mutation. Facebook: schedules `DELETE /{metaUserId}/permissions` with the app token, best effort. Instagram: the UI tells the creator to remove the app in Instagram's settings |
| Broken for `SOCIAL_PURGE_AFTER_DAYS` (90) | 9.12 cron deletes stats, media and token. The connection row stays as `needs_reauth` with no data, so the creator sees "Reconnect" |

**Freshness** (from `lastSyncedAt`):

- under `SOCIAL_STALE_AFTER_HOURS` (72): normal, "Updated <relative time>";
- stale: shown with a warning, "Last updated <date>";
- older than `SOCIAL_HIDE_AFTER_DAYS` (30), or never synced: brands see only the identity line and "Data out of date"; the creator sees why.

Not real time: one sync a day is enough because Meta data lags up to 48 hours. No webhooks: Instagram Login does not send insights webhooks **[Confirmed]**, and the rest are not needed.

## 14. Display rules

### Creator (`/creator/social`)

- One card per platform: not connected (with why it helps and a Connect button), connected (handle, picture, Verified badge, last updated, sync state, "Show on my profile" toggle, Refresh now, Disconnect), or needs reconnecting (reason in plain words and a Reconnect button).
- Below each connected card: the same metrics brands see, plus why any metric is missing ("Needs at least 3 Reels from the last 90 days", "Meta shows Page insights only for Pages with 100 or more likes", "Hidden like counts leave posts out").
- Connect page copy says: we never ask for your password, what we read, who sees it, how to disconnect and delete.

### Brand-facing Social Analytics Preview (public creator page)

Decision D6 (recommended split):

- **Everyone** (as today's public page): for each connected account with `showOnProfile`, the platform, handle, picture, followers and a **Verified** badge with "Connected through Instagram/Facebook · updated <date>".
- **Signed-in brands and admins only**: average Reel views, engagement rate, average reach, the Facebook 28-day metrics, and the recent content grid (up to `SOCIAL_PUBLIC_MEDIA_COUNT` items: thumbnail if allowed by D5, kind, date, views, likes, comments, and a "View on Instagram/Facebook" link).
- Signed-out visitors and creators see "Sign in as a brand to see verified performance".
- Only approved creators (the existing `getPublic` rule). Accounts with `showOnProfile` false, `needs_reauth` past the hide limit, or never synced are not shown to brands.
- An unavailable metric shows "—" with a reason. A zero shows "0". Every value block shows the freshness line.
- States: loading skeleton, nothing connected (the section shows the self-reported rows only), error ("Couldn't load verified data"), stale, hidden.
- Mobile-first: usable at 360px, 44px tap targets, images lazy-loaded with fixed aspect ratio and a placeholder when the CDN URL fails.
- Uses the existing tokens (`canvas`, `paper`, `ink`, `ink-soft`, `line`, `success-soft`, `pending`, `danger`) and the card style of the current "Social accounts" section. No new design system.

## 15. Self-reported fallback

Recommended (decision D9): no new tables and no screenshot review in this phase.

- The existing `creatorProfiles.socialAccounts` rows (platform, link, followers, average views) are labeled **Self-reported** everywhere they show: the profile form, the public page and the directory cards.
- If a platform has a Verified connection shown on the profile, the self-reported row for that platform is not shown publicly, so brands never see two different follower counts for one platform. The creator still sees and edits it.
- TikTok and YouTube stay self-reported only.
- The directory's follower filter keeps using self-reported numbers in this phase (decision D10).
- Self-reported numbers are never styled like verified ones: no badge, plain text, and a "Self-reported" label.

Later option: screenshot proof checked by an admin ("Admin checked"), a third label. Not in this phase.

## 16. Edge cases

| Case | Handling |
| --- | --- |
| No connected accounts | Public section shows self-reported rows (labeled) or "No social accounts yet". Creator page shows the Connect cards |
| Instagram only / Facebook only / both | Each connected platform gets its own block. Order: Instagram, then Facebook |
| Personal Instagram account | Business Login for Instagram supports only professional accounts. If Meta still returns an account whose `account_type` is not `Business` or `Media_Creator`: `ineligible`, nothing stored. Message: how to switch to a Creator account in the Instagram app |
| Permissions partly granted | Instagram: `permissions` in the token response must include both scopes. Facebook: `/me/permissions` must show all three `granted`. Otherwise `missing_permissions`, nothing stored. Facebook's Reconnect adds `auth_type=rerequest` |
| OAuth cancelled | Callback gets `error=access_denied`. Session marked used. Message "Connection cancelled. Nothing was shared" |
| State missing, expired, reused or another user's | `expired` error: "That link expired. Start again" |
| Facebook user with no Pages, or no Page with `ANALYZE` | `no_pages`: "You need to be an admin of a Facebook Page, or have the Insights task, to connect it" |
| Several Pages | Picker lists each Page with a name; Pages without `ANALYZE` are shown disabled with the reason. The creator picks one |
| Page with under 100 likes | Connection works; Page insights unavailable with the 100-likes reason. Followers still shown |
| Instagram under 100 followers | Media insights still work; only account demographics (not used) are missing |
| Newly connected, first sync not done | "Getting your data from Instagram…" for the creator; brands see the identity line only |
| No recent content / under 3 items | Computed metrics unavailable with "Not enough posts in the last 90 days" |
| Partial data (some metrics missing) | Each missing metric shows "—" and its reason. Others still show |
| Hidden like counts | Items without `likes` drop out of the engagement sample. Creator sees the reason |
| Token expired (Instagram not refreshed in 60 days, e.g. after long failures) | `needs_reauth`, `token_expired`. Creator: "Reconnect Instagram". Brands: last data until stale or hidden |
| Token revoked, password changed, app removed | `auth` error → `needs_reauth`, `token_invalid`. Same display |
| Lost Page role | Expected `auth` or `permission` error **[Unverified]** → `needs_reauth` |
| Meta API down | `transient` → backoff, last data kept, stale rules apply |
| Rate limited | `rate_limited` → wait for Meta's time or backoff |
| Creator deletes the Instagram account or Page | `not_found` or `auth` → `needs_reauth`, `account_unavailable`; purged after `SOCIAL_PURGE_AFTER_DAYS` |
| Instagram username changed | Next sync updates `handle` and `profileUrl` (keyed by `externalId`) |
| Account sold or handed to someone else | Instagram tokens stay valid while refreshed, so the platform cannot tell. Mitigation: the creator's consent screen says they must disconnect accounts they no longer own; brands can report to admin (Phase 6). Facebook: losing the Page role breaks the token |
| Creator reconnects a different account | `different_account`: "This is a different account. Disconnect @old first" |
| Account already connected to another creator | `already_connected`: "This account is connected to another creator. Contact support if it is yours." No data about the other creator is shown |
| Creator disconnects | Data deleted at once; brands stop seeing it on the next query (live) |
| Creator removes the app on Meta | Meta deletion callback (9.12) deletes matching connections and answers with a status URL; or the next sync fails with `auth` |
| Creator's platform account is unapproved | Can connect; nothing is public until approved (existing rule) |
| Creator account deleted on the platform | No account deletion exists yet. Whoever builds it must delete `socialConnections`, `socialTokens` and `socialMedia` for the user (written into tech-stack in 9.0) |
| Meta env vars missing on a deployment | `availability` false → Connect hidden, "Coming soon" text; existing connections keep their last data |
| Meta deprecates a metric | It comes back empty → shown as unavailable, not 0. `META_GRAPH_VERSION` is bumped in a follow-up task |
| CDN thumbnail URL expired between syncs | Image `onError` → placeholder with the platform icon; link still works |
| Brand tries to read tokens or another creator's private data | No public function returns tokens; brand queries return only `showOnProfile` connections of approved creators |

## 17. Verification checklist (filled in by task 9.1)

Each row gets **Confirmed**, **Not available** or **Different** plus a one-line note. Never paste a token, secret, app-scoped ID or personal data here.

| # | Check | Result |
| --- | --- | --- |
| V1 | Instagram tester setup steps (where to add, how the tester accepts) | |
| V2 | Business Login for Instagram works in Development mode for a tester Creator account and a tester Business account | |
| V3 | Redirect URI rules: is `http://localhost:3000/...` accepted, or only `https` | |
| V4 | Code exchange response shape (`data` array or flat) and the ID fields in it | |
| V5 | `/me?fields=user_id,username,account_type,...` on `graph.instagram.com`: which ID stays the same after disconnect and reconnect | |
| V6 | `media_product_type` and `caption` returned through Instagram Login | |
| V7 | Media insights `views,reach,likes,comments,shares,saved` work for `VIDEO`/Reels, `IMAGE` and `CAROUSEL_ALBUM` (note any per-type errors) | |
| V8 | `/me/media` default page size and how far back it goes | |
| V9 | `refresh_access_token` on a token older than 24 hours | |
| V10 | Facebook Login for Business: `config_id` required? `scope` ignored? | |
| V11 | Page token from `/me/accounts` after `fb_exchange_token`: `debug_token` `expires_at` (0 = never) and `data_access_expires_at` | |
| V12 | Page fields `followers_count`, `link`, picture call that works | |
| V13 | Page insights `page_media_view`, `page_total_media_view_unique`, `page_post_engagements`, `page_video_views` with `period=days_28` | |
| V14 | `/published_posts` with only the three permissions; post insights `post_media_view`, `post_reactions_by_type_total`; `comments.summary(true)`, `shares` | |
| V15 | `DELETE /{user-id}/permissions` with the app token removes the app for a tester | |
| V16 | Error code and subcode after a tester changes the Instagram password or removes the app (Instagram and Facebook) | |
| V17 | Instagram product settings: deauthorize URL and data deletion URL fields exist? Which secret signs them? | |
| V18 | `appsecret_proof` accepted on `graph.instagram.com` and `graph.facebook.com` | |
| V19 | The rate-limit headers present on Instagram and Page calls | |
| V20 | Phase 10: Facebook Page video and Reel views by video ID (`/{video-id}/video_insights` or post insights): which metric, and which permission it needs | |
| V21 | Phase 10: whether `pages_manage_engagement` can be granted with Facebook Login for Business in Development mode | |
| V22 | Phase 10: `GET /{media-id}?fields=id,permalink,timestamp` and `/{media-id}/insights?metric=views` for one Reel older than `SOCIAL_MEDIA_FETCH_LIMIT` items | |
| V23 | Phase 10: the exact error (code, subcode, HTTP status) for a deleted Instagram media ID and a deleted Facebook video, compared with an expired token | |

## 18. Decisions for the owner

Recommendations are marked ✅. **Answered by the owner on 2026-11-30: every recommendation accepted, D5 as option A.** A later change to any answer needs the affected specs edited first.

| # | Decision | Options | Recommendation | Answer |
| --- | --- | --- | --- | --- |
| D1 | Allow Meta API use for creator analytics | Yes, with proof of posting still manual / No | ✅ Yes. AGENTS.md gets the rule in section 2 | Accepted |
| D2 | Instagram setup | Instagram Login / Unified Login (needs a business portfolio per creator) / Facebook Login (needs a linked Page) | ✅ Instagram Login (section 3) | Accepted |
| D3 | Accounts per platform per creator | One / several | ✅ One Instagram and one Facebook Page. Simpler UI and metrics; several can come later via `MAX_CONNECTIONS_PER_PLATFORM` | Accepted |
| D4 | Same social account on two creator accounts | Block / move to the newest / allow | ✅ Block; admin handles disputes | Accepted |
| D5 | Recent content preview | Thumbnails + metrics + link / metrics + link, no images | ✅ Thumbnails + metrics + link, explained in App Review; switch to no images if Meta objects | Thumbnails + metrics + link (A) |
| D6 | Who sees performance metrics | Everyone / signed-in brands and admins (identity and followers public) / brands only, all of it | ✅ Split: identity and followers public, performance for brands and admins | Accepted |
| D7 | Creator control | Per-account "Show on my profile" / per-metric hiding / none | ✅ Per-account toggle only. Per-metric hiding would let creators cherry-pick | Accepted |
| D8 | Average or median Reel views | Mean / median / both | ✅ Mean labeled "Average", median in the creator view. Revisit with real data | Accepted |
| D9 | Self-reported fallback | Label only / screenshot + admin check / remove self-reported | ✅ Label only in this phase | Accepted |
| D10 | Directory follower filter | Self-reported (as now) / verified when present | ✅ Self-reported in this phase; verified needs a denormalized field (follow-up) | Accepted |
| D11 | When to build Phase 9 | After Phase 5 / after Phase 6 / now | ✅ After Phase 5 (the order loop is the core); it needs only Phases 1, 2 and 4.1 | Accepted |
| D12 | Target | Demo in Development mode with tester accounts / full App Review and Business Verification | ✅ Build and accept in Development mode; App Review (9.13) only once a registered business exists | Accepted |
| D13 | Facebook recent posts | Build if 9.1 confirms / skip | ✅ Build if V14 is confirmed, else Page-level metrics only | Accepted |

## 19. Sources

Read 2026-11-30.

Instagram:
- Overview (setups, hosts, access levels, rate limits): https://developers.facebook.com/docs/instagram-platform/overview
- Instagram API with Instagram Login: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login
- Business Login for Instagram (OAuth, scopes, tokens): https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login
- Get started (fields, media list): https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started
- Access token: https://developers.facebook.com/docs/instagram-platform/reference/access_token
- Refresh access token: https://developers.facebook.com/docs/instagram-platform/reference/refresh_access_token
- IG User: https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user
- IG Media: https://developers.facebook.com/docs/instagram-platform/reference/instagram-media
- Media insights: https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights
- User insights: https://developers.facebook.com/docs/instagram-platform/api-reference/instagram-user/insights
- Insights overview: https://developers.facebook.com/docs/instagram-platform/insights
- Instagram changelog: https://developers.facebook.com/docs/instagram-platform/changelog
- Instagram API with Facebook Login: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login
- Unified Login: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login
- Unified Login authentication: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication
- Webhooks: https://developers.facebook.com/docs/instagram-platform/webhooks
- oEmbed: https://developers.facebook.com/docs/instagram-platform/oembed

Facebook:
- Manual login flow: https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow
- Facebook Login for Business: https://developers.facebook.com/docs/facebook-login/facebook-login-for-business
- Access tokens: https://developers.facebook.com/docs/facebook-login/guides/access-tokens
- Long-lived tokens: https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
- Debugging and errors: https://developers.facebook.com/docs/facebook-login/access-tokens/debugging-and-error-handling
- Request and revoke permissions: https://developers.facebook.com/docs/facebook-login/guides/permissions/request-revoke
- Pages API overview (tasks): https://developers.facebook.com/docs/pages-api/overview
- Page node: https://developers.facebook.com/docs/graph-api/reference/page
- User accounts: https://developers.facebook.com/docs/graph-api/reference/user/accounts
- Page insights: https://developers.facebook.com/docs/platforminsights/page
- Deprecated Page metrics: https://developers.facebook.com/docs/platforminsights/page/deprecated-metrics
- Insights reference: https://developers.facebook.com/docs/graph-api/reference/insights
- Published posts: https://developers.facebook.com/docs/graph-api/reference/page/published_posts
- Page feed: https://developers.facebook.com/docs/graph-api/reference/page/feed
- Video insights: https://developers.facebook.com/docs/graph-api/reference/video/video_insights
- Reels guide: https://developers.facebook.com/docs/video-api/guides/reels-publishing
- Page video_reels: https://developers.facebook.com/docs/graph-api/reference/page/video_reels

Platform:
- Permissions reference: https://developers.facebook.com/docs/permissions
- App Review: https://developers.facebook.com/docs/app-review
- Access levels: https://developers.facebook.com/docs/graph-api/overview/access-levels
- Business Verification: https://developers.facebook.com/docs/development/release/business-verification
- App modes: https://developers.facebook.com/docs/development/build-and-test/app-modes
- Rate limiting: https://developers.facebook.com/docs/graph-api/overview/rate-limiting
- Data deletion callback: https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
- Platform Terms: https://developers.facebook.com/terms/
- Developer Policies: https://developers.facebook.com/devpolicy/
- Versioning: https://developers.facebook.com/docs/graph-api/guides/versioning
- Graph API changelog: https://developers.facebook.com/docs/graph-api/changelog

## 20. Campaign view checks (Phase 10)

Specs: `docs/v2/tasks/phase-10/`. Money rules: tech-stack.md section 7, "Campaign orders".

### What is checked

| Platform | Picking the post | Daily check | Confirms |
| --- | --- | --- | --- |
| Instagram | The creator picks from `socialMedia` rows of kind `reel` or `video` on their connection, published after the draft was approved | `GET /{media-id}?fields=id,permalink,timestamp`, then `GET /{media-id}/insights?metric=views` | V22, V23 |
| Facebook | The creator picks a Page video or Reel from a list fetched at that moment | Video views by video ID (metric and permission from V20) | V20, V21, V23 |

- The check calls the media ID directly, never through `/me/media`, because `socialMedia` keeps only the newest `SOCIAL_MEDIA_FETCH_LIMIT` items. Campaign checks don't write `socialMedia`.
- `views` is "Metric in development" and can lag up to 48 hours **[Confirmed]**. Pay uses the newest value; a lower value than last time is ignored (views never go down in our records).
- Facebook is allowed in a campaign's `platforms` only if V20 and V21 are Confirmed. Otherwise the campaign form offers Instagram only and the spec says to stop and ask.

### Telling "deleted" from "broken"

| Result | Meaning | What happens |
| --- | --- | --- |
| Media found | Live | `lastSeenAt` = now, `missingChecks` = 0, views stored, `payCampaign` runs |
| The V23 "deleted media" error, while the token works | Missing | `missingChecks` + 1 and a recheck after `CAMPAIGN_MISSING_RECHECK_MINUTES`. At `CAMPAIGN_REMOVAL_CONFIRM_CHECKS` the order goes to `removed_early` |
| `auth` / `permission` error, or the connection is `needs_reauth` | Paused | No pay, no missing count. The creator's order page asks them to reconnect. Broken for `CAMPAIGN_REAUTH_GRACE_DAYS` (counted from `lastSeenAt`) ends the order: `completed` if the post was last seen on or after `liveUntil`, otherwise `removed_early` |
| `rate_limited` / `transient` | Retry | The next check uses the Phase 9 backoff |

- If the creator disconnects the account during the pay days, the order is paused the same way. Disconnecting does not delete campaign posts' `views` and `lastSeenAt`, because the ledger depends on them; the token and `socialMedia` are deleted as before.
- The data rules in section 9 still hold: no media files copied, no captions, only the numbers pay needs.

### Policy

A second stated purpose is added in section 9. App Review (9.13) must describe it, with a screencast of a campaign order's daily check, before real creators can use campaigns. Until then campaigns work only for tester accounts in Development mode (decision D12).
