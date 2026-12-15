# Mission

## One-liner

JORA is a Bangladesh-first marketplace where brands hire creators to post about their products on the creators' own pages and pay safely through the platform. Brands can also buy the video itself for their own ads.

## The problem

Most Bangladeshi sellers sell through Facebook pages and need fresh videos every month. UGC (user-generated content) videos, where a normal person holds a product and talks to the camera, work well because they don't look like ads.

Today a deal usually goes like this:

1. Find a creator through a Facebook group or a friend.
2. Agree a price in Messenger.
3. Send money by bKash.
4. Hope the video comes back on time and is good.

There is no brief, no protection for the brand's money, no guarantee the creator gets paid, and no record of who owns the video.

The bigger pattern is reach, not files. A brand messages a creator's page, sends the product, and the creator posts a video on their own page. What the brand really pays for is a post that goes live and stays up.

## The product

The platform sits in the middle and makes the deal trustworthy.

- **Creators** sign up for free, upload sample videos, add their social accounts (platform, followers, average views), pick categories and set a price. Later they can connect their Facebook Page and its linked Instagram account through Facebook Login, so the profile shows verified numbers next to the self-reported ones (Phase 9).
- **Brands** complete their profile, write a brief (or start from a template), pick a creator, choose an order type and pay at checkout (SSLCommerz). If the order needs the product, the brand ships it by courier.
- **The platform** holds the payment. The creator submits a draft, the brand approves it once, and the creator posts it on their own page with the post link and screenshots as proof. After that, payment is automatic, minus the platform's fee: the upfront share is released a few days after posting (the report window), and the rest when the live period ends. If the brand reports a problem, both stop until an admin decides. A post removed early refunds the money still held.
- **Creators withdraw** their earnings to a bKash, Nagad or Rocket number; an admin pays each request by hand.

| Order type | What the brand gets |
| --- | --- |
| `post_on_page` (main) | A post on the creator's own page that stays live for the agreed period |
| `deliver_to_brand` | The finished video file, for the brand's own ads |
| `both` | The post, plus the original file once the order completes |

**Campaigns (Phase 10).** A brand can also post a campaign at its own price and let creators apply, or invite them. Each creator is paid either a fixed price earned day by day while the post is up (plus an optional bonus at a view target) or per 1,000 views, measured through the Meta API. Campaign posts are picked from the creator's connected account and checked through the Meta API. Creators who complete more orders rank higher and are shown to brands first, and the platform suggests good matches to invite.

**Trust is the product.** Brands know their money is safe and the post will go live and stay up. Creators know they will be paid.

## Who it is for

- **Demand:** small and mid-size Facebook-selling businesses in Bangladesh, especially clothes, cosmetics, food and gadgets.
- **Supply:** young Bangladeshi creators who already make Reels and want to get paid for it.

## Goals

1. A working end-to-end flow: brief, hire, pay, draft, approve, post, stay live, payout.
2. A local feel: Bangla briefs, a familiar checkout (bKash, Nagad and cards through SSLCommerz), creators who understand local customers.
3. Good enough to demo, and to test with real users if the market responds.

## Why this project

It is portfolio-first. It may or may not become a business, but it must show full-stack product skill: multi-role auth, video upload, a payment-state workflow, an admin dashboard and thoughtful UX.

## Non-goals (for now)

- Android apps, and brand or admin screens in the iOS app. The iOS app (Phase 11) is for creators; the website stays the main product.
- Automatic checking of live posts for direct-hire orders. Their proof of posting stays manual: no scraping and no Meta API checks. (The Meta API is used only to read a creator's own connected account for the profile, Phase 9, and to check campaign posts, Phase 10.)
- Real money. Checkout runs on the SSLCommerz sandbox only, and everything after the hold is simulated in a ledger until the legal side is checked (Digital Commerce Operation Guidelines 2021).
- Ad management, script writing and content calendars (possible later upsells).
- Markets outside Bangladesh.

## Known risks

| Risk | Why it matters | Response |
| --- | --- | --- |
| Quality | One bad video loses a brand | Admin review of creators, revision rounds |
| Holding money | Legal and reputational responsibility | Sandbox checkout and a simulated ledger until legal review |
| Going direct | Brands may skip the platform after one order | Make protection and discovery worth the fee |
| Early takedowns | Released money can't be pulled back | Hold part of the payment until the live period ends |
| Fake reach | Follower counts and screenshots can be faked | Admin checks, ratings, ranks, verified numbers from Meta (Phase 9) |
| Unvalidated numbers | Prices, fee and stay-up days are guesses | Keep them in config; test with real users |

## Success looks like

- One full order moves from brief to payout in the app with no manual workarounds.
- A stranger understands the product from the landing page and demo in under two minutes.
- Optional: a handful of real creators and brands complete orders, to validate demand.
