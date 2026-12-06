# Campaigns, explained simply (Phase 10)

A plain-language guide to how campaigns work. The exact rules are in [tech-stack.md](tech-stack.md) section 7 ("Campaign orders") and the task specs in [tasks/phase-10/](tasks/phase-10/task-10.0.md). If this page and those ever disagree, those win.

## In one paragraph

A brand posts a **campaign** at its own price. Creators **apply**, or the brand **invites** them. For each creator it picks, the brand chooses how they're paid: a **fixed price** earned day by day while the video stays up (plus an optional **bonus** for hitting a view target), or **pay per view**. The brand pays up front into escrow. We read the video's views from Instagram or Facebook **every day** and pay the creator what they've earned so far. Whatever isn't earned goes back to the brand. Creators collect money in a **wallet** and can withdraw from ৳1,000. Creators who finish more orders **rank higher** and are shown to brands first.

## How it differs from direct hire

| | Direct hire (today) | Campaign (new) |
| --- | --- | --- |
| Who sets the price | The creator | The brand |
| How the creator is found | The brand picks from the directory | Creators apply, or the brand invites them |
| Creators per brief | One | Many (the brand sets the number of "slots") |
| How pay works | 50% when posted, 50% after 14 days | A little every day, based on days live and views |
| Proof the video is up | Link and screenshots, the brand confirms | Read from Instagram/Facebook automatically, never screenshots |

Direct hire keeps working exactly as it does now.

## Step by step

```
Brand creates a campaign (from one of its briefs)
        │
        ├── Creators browse open campaigns and apply ──┐
        └── Brand invites a creator from the directory ─┤
                                                        ▼
            Brand makes each creator an offer (pay model + numbers)
                                                        ▼
            Brand pays the creator's maximum into escrow
                                                        ▼
            Creator accepts  →  (product shipped, if any)  →  draft  →  brand approves
                                                        ▼
            Creator posts, then picks the video from their connected account
                                                        ▼
            Every day: we check the video is still up and read its views,
            and pay the creator what they've earned so far
                                                        ▼
            Pay days end (or the max is earned)  →  unearned money back to the brand
                                                        ▼
            We keep checking weekly for 90 more days that the video is still up
```

Everything from "creator accepts" to "brand approves" is the same flow you already have.

## Top matches: who the brand should invite

As soon as a brand creates a campaign, the page jumps to **"Top matches for this campaign"**. This is a short list of the creators who fit best, shown **above** the applicants so it's the first thing the brand sees.

Who gets in the list:
- approved creators;
- who post on a platform the campaign allows;
- and haven't applied or been offered yet.

The list is sorted by:
1. **Fit:** they make content in the brand's category.
2. **Rank:** more completed orders first.
3. **Engagement:** the verified engagement rate from their connected account, or their self-reported numbers (labeled) before Phase 9.
4. **Pay model:** their preferred pay model matches the campaign's.

How the brand is encouraged to invite them:
- The top creator gets a **"Best match"** badge.
- Each card says **why** it was picked, for example "Makes fashion content · Rank 2 · 4.1% engagement (verified) · Prefers pay per view". These come only from real data, never made-up claims.
- **One tap on "Invite"** opens the offer with the campaign's terms already filled in.
- A line under the heading: "Inviting your top matches is the quickest way to fill your open slots."
- Inviting someone by profile link is still possible, lower down under "Invite someone else".

## The two pay models

The brand picks one **per creator**. Creators can say on their profile which they prefer, and brands see that.

### 1. Fixed price + bonus

- The brand sets a **fixed price** and the number of **pay days**.
- The creator earns `fixed price ÷ pay days` **for each day the video is up**.
- Optional: a **view target** with a **bonus**. If the video reaches the target, the bonus is paid on top. No target means no bonus.

**Example:** ৳7,000 over 14 days, ৳3,000 bonus at 50,000 views.

| Day | What happens | Creator has earned |
| --- | --- | --- |
| 1 | Video is up | ৳500 |
| 9 | Video passes 50,000 views | ৳4,500 + ৳3,000 bonus = ৳7,500 |
| 14 | Pay days end | ৳7,000 + ৳3,000 = **৳10,000** |

The brand paid ৳10,000 into escrow, and all of it was earned, so nothing goes back.

### 2. Pay per view

- The brand sets a **max price** and either a **rate per 1,000 views** or a **view target**.
- With a target, we work out the rate so that reaching the target earns exactly the max price.
- Pay stops at the max price or when the pay days end, whichever comes first.

**Example:** max ৳5,000, target 100,000 views → ৳50 per 1,000 views.

| Views when the pay days end | Creator earns | Back to the brand |
| --- | --- | --- |
| 20,000 | ৳1,000 | ৳4,000 |
| 60,000 | ৳3,000 | ৳2,000 |
| 100,000 or more | ৳5,000 (the max) | ৳0 |

### Why the view target is optional

The target is optional in both models. The brand sees this hint next to it: *"A view target encourages more engagement with your product."* It gives the creator a reason to push the video, not just post it.

## Where the money goes

- **The brand pays the creator's maximum up front.** That's the fixed price + bonus, or the max price.
- **Our platform fee is 20%** of everything the creator earns, taken from each daily payment.
- **Anything not earned goes back to the brand** when the order ends.

Example: if a creator earns ৳3,000 gross, they get ৳2,400 and the platform keeps ৳600.

## Keeping the video up

Creators agree to this when they apply and again when they accept:

> Keep the video up at all times, even after the paid days end. Removing it may count against your profile.

| When the video disappears | Money | Profile |
| --- | --- | --- |
| During the pay days | Pay stops. Days already earned stay paid, and the rest goes back to the brand | "Removed a campaign video" mark |
| Up to 90 days after the order completes | Nothing changes | "Removed a campaign video" mark |
| Later than that | Not checked | Nothing |

**Example:** in the fixed-price example above, the video is deleted on day 12, and it was last seen on day 11. The creator keeps 11 days (৳5,500) plus the bonus already earned (৳3,000). The brand gets ৳1,500 back.

A removal **does not** lower the creator's rank. It only shows as a mark that brands can see.

**Deleted or just disconnected?** A video counts as deleted only if it's missing on **two checks an hour apart**. If the creator's Instagram/Facebook login expires, pay **pauses**, and the creator is asked to reconnect. If they reconnect, the missed days are paid. If they stay disconnected for 7 days, the order ends:
- with the days the video was last seen, if the pay days were already over;
- as a removal, if not.

## The wallet

- Every payment lands in the creator's **wallet**, from campaigns and direct hire alike.
- The wallet updates as money is released, so daily for campaigns.
- The creator can **withdraw once the wallet reaches ৳1,000**. A withdrawal takes the whole balance.
- Until then the button says how much more is needed: "৳250 to go".
- Withdrawals are **simulated** for now, like all payments in this project.

## Ranks

Ranks are based on **completed orders** (any kind). They start at 10 and double.

| Completed orders | Shown as |
| --- | --- |
| 0 to 9 | New |
| 10 | Rank 1 |
| 20 | Rank 2 |
| 40 | Rank 3 |
| 80 | Rank 4 |
| 160 | Rank 5 |

- Higher ranks are listed **first** in the directory and in each campaign's applicant list.
- Brands see the rank badge on directory cards, profiles and applicant cards.
- Creators see their rank on their dashboard, with "8 more completed orders to Rank 2".

## How views are counted

- The creator connects their **Instagram professional account** (or **Facebook Page**) through Meta's own login. That's Phase 9.
- After posting, the creator **picks the video from a list** of their own posts. No link pasting and no screenshots.
- Once a day we ask Meta for that video's **view count**, and whether it still exists.
- Meta's numbers can be **up to 48 hours behind**, so earnings lag a little behind real views.
- Our view count never goes down, even if Meta's number dips.

## What has to happen before it works for real

| Needed | Why |
| --- | --- |
| Phase 9 built | It's what connects creators' Instagram/Facebook accounts |
| Meta App Review + Business Verification | Without it, only test accounts can connect. It needs a registered business |
| A check of Facebook video views (V20, V21) | Not confirmed yet. Until it is, campaigns are **Instagram only** |

The parts that don't need Meta can be built now: campaigns, applications, offers, the wallet and ranks.

## Which task builds what

| Task | Builds |
| --- | --- |
| 10.0 | Updates the project rules (AGENTS.md) to allow campaigns |
| 10.1 | Saving campaigns and checking their pay terms |
| 10.2 | The brand's campaign pages |
| 10.3 | The creator's preferred pay model |
| 10.4 | Creators browsing and applying |
| 10.5 | Brands reviewing applicants, inviting and making offers |
| 10.6 | The money rules for campaign orders |
| 10.7 | Picking the video from the connected account *(needs Phase 9)* |
| 10.8 | The daily check and daily pay *(needs Phase 9)* |
| 10.9 | Finishing the order and the 90-day check *(needs Phase 9)* |
| 10.10 | The wallet and withdrawals |
| 10.11 | The earnings box on the order pages |
| 10.12 | Counting completed orders and sorting by rank |
| 10.13 | Rank badges |
| 10.14 | "Top matches" with Best match badge and one-tap Invite |

## Words used

- **Campaign:** a brand's open call for creators, built on one of its briefs.
- **Slots:** how many creators the brand wants in one campaign.
- **Offer:** the pay model and numbers the brand gives one creator.
- **Pay days:** how many days the creator is paid for keeping the video up.
- **View target:** an optional view count. Reaching it earns the bonus, or the full price on pay per view.
- **Escrow / hold:** the money the brand pays up front, which the platform keeps until it's earned or refunded.
- **Aftercare:** the 90 days after completion when we still check weekly that the video is up.
- **Removal mark:** a note on the creator's profile that they deleted a campaign video early.
