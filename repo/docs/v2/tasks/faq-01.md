# FAQ 01: anyone can hire anyone

Goal: a public FAQ page built around one idea: anyone can hire anyone on JORA. Hiring is open to individuals as well as brands, and the role choice says so. Owner decisions, 2026-12-19.

FQ.1 and FQ.3 run on `main`, in any order, one per session. FQ.2 runs on the `waiting` branch after FQ.1 has been merged into it.

Rules for every task here:

- **Individuals can hire.** People with no business (personal brands, events, side hustles) use the `brand` role. Nothing in the data or role key changes; only the words do.
- **No follower minimum.** Admin review turns away poor sample videos and fake (bot) followers.
- **One role per account.** No role switch.
- **Keep the model off the public page.** The FAQ says what happens, never how it works: no payment split or percentages, no report window or live-period length, no revision count, no fee, nothing about payouts being paid by hand, no dispute rules, no refund maths. Copy the wording below exactly; ask before adding a question.
- **Voice:** `docs/v2/brand.md`, "Voice" and "Payments are simulated". No money amounts, and never "escrow", "safe", "protected" or "guaranteed".
- **One content file.** All questions and answers live in `components/landing/faqContent.tsx`, so the `waiting` branch can reword them without touching the page.

## Copy (main)

Intro: none. Sections, questions and answers, in this order:

**The idea**
- What does "anyone can hire anyone" mean? — Anyone can hire a creator on JORA: a big brand, a small shop, a freelancer, or someone planning an event. You don't need a business, an agency or a big budget. You need a brief. And anyone who makes good videos can join as a creator.
- I don't have a business. Can I still hire? — Yes. People use JORA to: (list) promote themselves as a freelancer, tutor or coach; get the word out about an event, such as a launch, a wedding or a show; sell a side hustle they run from home. (After the list) Sign up as someone who wants to hire and use your own name.
- Do I need a lot of followers to join as a creator? — No. There is no follower minimum. We review every creator before they're listed. We turn away profiles with poor sample videos or fake (bot) followers, so you can trust that every creator on JORA is real.
- Can I hire and create from the same account? — Not yet. Each account either hires or creates. If you want to do both, use a separate account for each.
- Why use JORA instead of messaging a creator directly? — You get a clear brief, a record of what was agreed, and payment through JORA. Neither side has to chase the other.

**For people hiring**
- How do I hire a creator? — Complete your profile, browse creators by category and price, and watch their samples. Then send a brief to the creator you like.
- What can I order? — A post on the creator's own page, the video itself, or both.
- Can creators come to me instead? — Yes. Post a campaign and let creators apply, or invite the ones you like.
- Do I need to send the product? — If your brief needs it, send it by courier. The creator confirms in the app when it arrives.
- What if the draft isn't quite right? — You can ask for changes before anything is posted.

**For creators**
- How do I join? — Sign up for free. Add sample videos, your social accounts, your categories and your price. We review your profile before it appears in the directory.
- Do I post on my own page? — Yes. People hire you for your page and your audience.
- Can I turn down an order? — Yes. You can decline any order you don't want to take.
- When do I get paid? — Automatically, on a schedule shown in each order. You don't have to chase anyone for your money.
- How do I withdraw my earnings? — Add your bKash, Nagad or Rocket number to your profile and request a withdrawal.

**Payments and support**
- How does payment work? — You pay through JORA when you place the order. The creator is paid once their post is up.
- What if something goes wrong? — Report it in the order and our team looks into it. If a post comes down before it should, you don't pay for the time it wasn't up.
- Is real money moving yet? — Not yet. We're in test mode, then `SIMULATED_PAYMENT_NOTE` from `lib/orderStatus.ts` (import it; don't retype it).

## Copy (waiting branch, FQ.2)

Same sections and answers as main, with these changes only:

- Intro, above the first section: "JORA isn't open yet. This is how it will work when we open. Join the waitlist to hear first."
- "I don't have a business. Can I still hire?": the last line reads "Join the waitlist now. When we open, sign up as someone who wants to hire and use your own name."
- "How do I join?": starts "Join the waitlist. When we open, sign up for free." and the rest stays.
- Replace "Is real money moving yet?" with "When can I use JORA?" — "We're not open yet. Nothing can be bought, sold or paid for on the site today. Join the waitlist and we'll tell you when we open."
- "Join the waitlist" in the intro and in that last answer is a link to the same address as the waiting site's hero button.

## FQ.1 FAQ page

**Goal:** `/faq` shows the FAQ, and the footer and sitemap link to it.

**Reads:** this file's rules and "Copy (main)"; `docs/v2/brand.md` sections "Voice" and "Payments are simulated"; `app/terms/page.tsx` as the model for metadata.

**Build:**
- `components/landing/faqContent.tsx`: `FAQ_INTRO` (`ReactNode | null`, `null` on main) and `FAQ_SECTIONS: { title: string; items: { question: string; answer: ReactNode }[] }[]` holding "Copy (main)" exactly.
- `components/landing/LegalPage.tsx`: make `updated` optional; hide the "Last updated" line when it is missing. Terms and privacy look the same as before.
- `app/faq/page.tsx`: `LegalPage` titled "Frequently asked questions", with no `updated`. Metadata: title "FAQ", a one-line description, canonical `/faq`. Show `FAQ_INTRO` if it is set, then each section as an `h2` and each item as a native `<details>`/`<summary>`, closed by default. The summary row is at least 44px tall, shows the question, and has a chevron that turns when the item opens (no turn under `prefers-reduced-motion`) and the navy focus ring.
- `components/landing/Footer.tsx`: add `{ label: "FAQ", href: "/faq" }` to the Product column, after "How it works".
- `app/sitemap.ts`: add `/faq`, `changeFrequency` "monthly", priority 0.5.

**Files:** `components/landing/faqContent.tsx`, `components/landing/LegalPage.tsx`, `app/faq/page.tsx`, `components/landing/Footer.tsx`, `app/sitemap.ts`, `docs/v2/STATUS.md`

**Data:** none. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** commit the open work on `Footer.tsx`, `sitemap.ts`, `LegalPage.tsx`, `app/terms` and `app/privacy` before this task.

**Stop and ask if:** those files still have uncommitted changes, or the copy seems to break a brand.md rule.

**Acceptance:**
- `/faq` shows the 4 sections and 18 questions in the order above, all closed. Each opens and closes with a click and with Enter or Space.
- The last answer shows the exact `SIMULATED_PAYMENT_NOTE` text.
- The footer's Product column links to `/faq`; `/sitemap.xml` lists `/faq`.
- `/terms` and `/privacy` still show "Last updated".
- Usable at 360px with no horizontal scroll; every question row is at least 44px tall.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `FQ.1 FAQ page — /faq with 18 questions in faqContent, footer link, sitemap entry`

**Out of scope:** FAQ JSON-LD, search or filters, Bangla copy, any question not listed above.

## FQ.2 Waitlist wording for the FAQ

**Goal:** on jora.bd (the `waiting` branch), the FAQ reads true for a site that only takes waitlist sign-ups.

**Reads:** this file's rules and "Copy (waiting branch, FQ.2)"; the waiting branch's hero, for the waitlist link address only.

**Build:**
- `components/landing/faqContent.tsx` on `waiting`: set `FAQ_INTRO` and make the changes listed in "Copy (waiting branch, FQ.2)". Leave the page and the other answers unchanged.
- Check that the footer's FAQ link and the `/faq` sitemap entry came through the merge.

**Files:** `components/landing/faqContent.tsx`, `docs/v2/STATUS.md` (and `Footer.tsx` or `app/sitemap.ts` only if the merge dropped the FAQ entry)

**Data:** none. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** the owner merges `main` into `waiting` after FQ.1 and tells the agent to work on `waiting`. A waiting-only difference: when main is merged into waiting again, keep waiting's `faqContent.tsx` until launch.

**Stop and ask if:** FQ.1 is not on `waiting` yet, or the waitlist link address is unclear.

**Acceptance:**
- On `waiting`, `/faq` shows the intro, and both waitlist links go to the hero button's address.
- No answer on `waiting` says "sign up" without "when we open", and none says payments happen today.
- Usable at 360px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `FQ.2 Waitlist wording for the FAQ — waiting-only intro, waitlist links, not-open-yet answer`

**Out of scope:** changes to `main`, the waitlist form, deploying.

## FQ.3 Hiring wording on the role choice

**Goal:** the role choice says "I want to hire", so individuals see that they can hire too.

**Reads:** this file's rules; `docs/v2/brand.md` section "Voice".

**Build:**
- `components/auth/RoleChoice.tsx`: the `brand` choice's label becomes "I want to hire" and its description becomes "Brands, shops and individuals. Find the right creator." The creator choice, the `role` values and the behaviour don't change.
- `docs/v2/brand.md`, "Voice": the role-choice exception reads ("I'm a creator", "I want to hire").

**Files:** `components/auth/RoleChoice.tsx`, `docs/v2/brand.md`, `docs/v2/STATUS.md`

**Data:** none. **Config:** none. **Allowed new dependencies:** none. **Manual steps:** none.

**Stop and ask if:** "I'm a brand" appears anywhere else a user sees it during sign-up.

**Acceptance:**
- `/onboarding` shows "I'm a creator" and "I want to hire". Choosing "I want to hire" still sets the `brand` role and opens `/brand` (not verified without sign-in).
- Usable at 360px with both buttons at least 44px tall; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `FQ.3 Hiring wording on the role choice — "I want to hire" for the brand role, brand.md updated`

**Out of scope:** renaming the `brand` role, routes or other "brand" wording; the "Business name" label on the brand profile (the owner kept it, 2026-12-19); the revision limit.
