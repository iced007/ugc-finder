# Creativity 01: creativity first, no followers needed

Goal: anyone can become a creator, brands hire for the video and the idea, not for an audience, and followers are never required or shown. Owner decisions, 2026-12-05.

Nothing is shipped, so no migrations or backfills: old fields, values and seed data can be changed or removed outright.

## Decisions

**What a brand buys**
- The video itself is the main product. The brand posts it or runs it as an ad. `deliver_to_brand` becomes the main order type.
- Posting on the creator's own page is an optional paid extra (`post_on_page` or `both`), offered only by creators who turn it on in their profile.
- Follower counts are never required and never shown in the directory, on cards or on the public profile.

**Who can be a creator**
- Anyone. Social links are optional and shown as "My pages" (Services 01: only to the brand of an accepted order, never on public pages).
- Approval needs at least one video uploaded to JORA and approved by an admin. Links to outside videos never count towards approval.
- A creator with no samples gets a fixed JORA practice brief (film something from home, hook in the first 3 seconds, 15 to 30 seconds). It is uploaded with the normal sample uploader. Once approved it is their first sample.
- The creator ticks "This is my own work" on every sample and link. Brands can report stolen work.

**Quality bar**
- Admins rate each sample on two things: **hook** (do the first 3 seconds make you keep watching?) and **editing** (pace, cuts, captions, sound).

**Price** (replaced by `services-01.md`, 2026-12-05: creators show a price sign per service, brands offer any amount from ৳200, the fee is 10%)
- ~~New creators pick from JORA price tiers, priced by video length; every new creator charges the same. After reaching a set rank they can set their own price. The platform fee (`PLATFORM_FEE_PERCENT`) is unchanged.~~
- ~~The posting extra has no tier: every creator who offers it sets their own add-on price, since it pays for their audience.~~ Posting is now the `post_on_page` service with its own sign.
- No separate price for raw footage or extra revisions for now; the one free revision stays.
- One payment, held until the brand approves the video or the review window ends (today's `deliver_to_brand` flow, task 5.6 and Flow 01).

**Campaigns**
- The brand chooses the deliverable: **video only** or **with posting**.
- Video only: a fixed price per video.
- With posting: today's pay models stay (per 1,000 views, or day by day while live, Phase 10).
- Applying is free: the creator applies with approved samples, links to past videos, or both, plus an optional one-line idea. No new video is made to apply.
- The brand sets the number of creators and pays every slot when it opens the campaign. It must pick within a set number of days after the campaign closes; unused slots are refunded automatically.
- Later, not in this file: a paid shortlist, where the brand pays a small fixed fee for a test video.

**Finding creators**
- The directory stays, video first, with a new separate **Feed** tab: approved samples play their first 3 seconds, muted, as the brand scrolls.
- Filters: category, language, price and style tags. The creator picks their own style tags from a fixed list (for example talking to camera, unboxing, voiceover, skit).
- Order: by rank, with a "New" boost for 30 days after a creator is approved.

**Phase 9 (Meta)**
- Kept, for per-view campaigns with posting only: 9.1, 9.2, 9.3, 9.4, 9.6, then 10.7, 10.8 and 10.9; 9.12 and 9.13 are still needed for Meta App Review.
- TBA: 9.5 and 9.7 (Facebook Page connect and sync), and the Meta login method (the Phase 9 specs still describe Instagram login).
- Skipped for now: 9.8 to 9.11 (follower analytics, public analytics preview, self-reported labels).
- Part 1 below does not depend on Meta and runs first. Part 2 waits for 9.1.

## Numbers (all confirmed by the owner, 2026-12-05)

| Config name | Value | What it is |
| --- | --- | --- |
| ~~`PRICE_TIERS`~~ | ~~Short up to 15 s ৳800, Standard up to 30 s ৳1,500, Long up to 60 s ৳2,500~~ | Dropped: replaced by `WORKS_FROM_STEPS` in `services-01.md` |
| ~~`OWN_PRICE_MIN_RANK`~~ | ~~1 (10 finished orders, `RANK_THRESHOLDS[0]`)~~ | Dropped: creators never set a fixed price (`services-01.md`) |
| `SAMPLE_SCORE_MAX` | 5 | Hook and editing are rated 1 to this |
| `STYLE_TAGS` | talking to camera, unboxing, voiceover, skit, tutorial, before/after | Fixed list creators choose from |
| `STYLE_TAGS_MAX` | 3 | Tags per creator |
| `NEW_CREATOR_BOOST_DAYS` | 30 | Days of the "New" boost after approval |
| `CAMPAIGN_PICK_DAYS` | 3 | Days the brand has to pick after a campaign closes |
| `PRACTICE_BRIEF_SECONDS` | 15 to 30 | Length asked for in the practice brief |

## C.0 Docs and rules

**Goal:** the project docs describe creativity first.

**Reads:** this file's decisions; mission.md; roadmap.md; tech-stack.md sections 4, 5 and 7; the App rules in `AGENTS.md`

**Build:**
- `../CLAUDE.md` and `AGENTS.md` (keep them identical): the order rule names `deliver_to_brand` as the main order type and `post_on_page` as an optional extra. Meta APIs are used only for posting campaigns (no follower analytics).
- mission.md: one-liner, problem, product, order-type table and risks follow the decisions above ("the brand pays for the video and the idea, not the audience"). Fake reach is no longer a risk; stolen work is.
- roadmap.md: add this phase; mark 9.8 to 9.11 skipped and 9.5, 9.7 TBA.
- tech-stack.md section 4: the names in the Numbers table, marked planned. Section 5: the new fields from C.1, marked planned. Section 7: campaign deliverable, video-only fixed pay, slots paid up front, pick deadline and refund of unused slots, marked planned.
- STATUS.md: the Phase 9 note lists which tasks are kept, TBA and skipped.

**Files:** ../CLAUDE.md, AGENTS.md, docs/v2/mission.md, docs/v2/roadmap.md, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** none
**Config:** documents the names in the Numbers table
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a doc says campaigns are not paid up front today, or another rule needs followers

**Acceptance:**
- `diff ../CLAUDE.md AGENTS.md` prints nothing.
- No doc in the changed files requires followers or calls `post_on_page` the main order type.

**STATUS line:** `C.0 Docs and rules — video is the main product, no followers, trimmed Phase 9`

**Out of scope:** code.

## Tasks after C.0 (outlines)

Each outline becomes a full spec (Reads, Files, Acceptance) after C.0, when the files are known. An outline must not be started as it is.

**Part 1: creativity first (no Meta)**

- **C.1 Config and schema.** The names in the Numbers table in `convex/lib/config.ts`. New fields: creator `styleTags`, `offersPosting`, `approvedAt` (no `priceTier` or `postingPrice`: prices follow `services-01.md`); sample `hookScore`, `editScore`, `isPractice`, `ownWork`; campaign `deliverable`; application `links` and `idea`. Remove follower fields.
- **C.2 Social links optional, no follower counts.** The profile form, validation and `isCreatorProfileComplete` no longer need a social account. "My pages" replaces followers on the form, cards and public page. This replaces part of BP.4.
- **C.3 Practice brief.** A creator with no samples sees the practice brief on the samples page; the upload is marked practice; "This is my own work" tick on every sample.
- **C.4 Hook and editing ratings.** Admin sample review rates both; creator approval needs at least one approved uploaded sample; scores shown to the creator.
- ~~**C.5 Price tiers.**~~ Replaced by S.2 to S.5 in `services-01.md`. Do not build.
- **C.6 Video first hiring.** The hire page leads with the video; posting is shown only when the creator has `offersPosting` on.
- **C.7 Style tags and filters.** The creator picks tags; directory filters for style tags, language and price.
- **C.8 "New" boost.** Directory and suggested-creator sort put newly approved creators higher for `NEW_CREATOR_BOOST_DAYS`, with a "New" badge.
- **C.9 Feed backend.** A `Public:` paginated query of approved samples for the feed.
- **C.10 Feed tab.** A separate tab that plays each sample's first 3 seconds, muted, with a link to the creator. Mobile first, light on data (load only the videos on screen).
- **C.11 Wording.** Landing page, how it works and dashboard copy follow the new mission.

**Part 2: campaigns**

- **C.12 Campaign deliverable.** Video only (fixed price) or with posting (today's pay models); form, validator and earnings preview.
- **C.13 Apply with links and an idea.** Applications take approved samples, outside links (checked platform URLs) and a one-line idea; applicant cards show them.
- **C.14 Slots paid up front, pick deadline.** All slots are held when the campaign opens; after `CAMPAIGN_PICK_DAYS` unused slots are refunded through the state machine.
- **C.15 Report stolen work.** A brand can report a sample or link; an admin decides.

**Phase 9 (posting campaigns only)**

Run the kept Phase 9 tasks after the owner finishes 9.1 and decides the login method. Rewrite their specs for that method first.
