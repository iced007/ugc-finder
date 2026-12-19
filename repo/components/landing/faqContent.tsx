import Link from "next/link";
import type { ReactNode } from "react";
import { WAITLIST_FREE_ORDERS } from "@/convex/lib/config";

// FAQ copy (docs/v2/tasks/faq-01.md). Says what happens, never how it works:
// no payment split, timings, revision count, fee or payout details.
// Waiting-site wording (FQ.2): JORA is not open yet. `main` has the open-site
// wording; keep this version on `waiting` until launch.

export type FaqItem = { question: string; answer: ReactNode };
export type FaqSection = { title: string; items: FaqItem[] };

export const FAQ_INTRO: ReactNode | null = (
  <>
    JORA isn&apos;t open yet. This is how it will work when we open. <Link href="/waitlist">Join the waitlist</Link>{" "}
    to hear first.
  </>
);

export const FAQ_SECTIONS: FaqSection[] = [
  {
    title: "The idea",
    items: [
      {
        question: "What does \u201canyone can hire anyone\u201d mean?",
        answer: (
          <p>
            Anyone can hire a creator on JORA: a big brand, a small shop, a freelancer, or someone planning an event.
            You don&apos;t need a business, an agency or a big budget. You need a brief. And anyone who makes good
            videos can join as a creator.
          </p>
        ),
      },
      {
        question: "I don\u2019t have a business. Can I still hire?",
        answer: (
          <>
            <p>Yes. People use JORA to:</p>
            <ul>
              <li>promote themselves as a freelancer, tutor or coach</li>
              <li>get the word out about an event, such as a launch, a wedding or a show</li>
              <li>sell a side hustle they run from home</li>
            </ul>
            <p>Join the waitlist now. When we open, sign up as someone who wants to hire and use your own name.</p>
          </>
        ),
      },
      {
        question: "Do I need a lot of followers to join as a creator?",
        answer: (
          <p>
            No. There is no follower minimum. We review every creator before they&apos;re listed. We turn away profiles
            with poor sample videos or fake (bot) followers, so you can trust that every creator on JORA is real.
          </p>
        ),
      },
      {
        question: "Can I hire and create from the same account?",
        answer: (
          <p>
            Not yet. Each account either hires or creates. If you want to do both, use a separate account for each.
          </p>
        ),
      },
      {
        question: "Why use JORA instead of messaging a creator directly?",
        answer: (
          <p>
            You get a clear brief, a record of what was agreed, and payment through JORA. Neither side has to chase the
            other.
          </p>
        ),
      },
    ],
  },
  {
    title: "For people hiring",
    items: [
      {
        question: "How do I hire a creator?",
        answer: (
          <p>
            Complete your profile, browse creators by category and price, and watch their samples. Then send a brief to
            the creator you like.
          </p>
        ),
      },
      {
        question: "What can I order?",
        answer: <p>A post on the creator&apos;s own page, the video itself, or both.</p>,
      },
      {
        question: "Can creators come to me instead?",
        answer: <p>Yes. Post a campaign and let creators apply, or invite the ones you like.</p>,
      },
      {
        question: "Do I need to send the product?",
        answer: (
          <p>If your brief needs it, send it by courier. The creator confirms in the app when it arrives.</p>
        ),
      },
      {
        question: "What if the draft isn\u2019t quite right?",
        answer: <p>You can ask for changes before anything is posted.</p>,
      },
    ],
  },
  {
    title: "For creators",
    items: [
      {
        question: "How do I join?",
        answer: (
          <p>
            Join the waitlist. When we open, sign up for free. Add sample videos, your social accounts, your categories and your price. We review your
            profile before it appears in the directory.
          </p>
        ),
      },
      {
        question: "Do I post on my own page?",
        answer: <p>Yes. People hire you for your page and your audience.</p>,
      },
      {
        question: "Can I turn down an order?",
        answer: <p>Yes. You can decline any order you don&apos;t want to take.</p>,
      },
      {
        question: "When do I get paid?",
        answer: (
          <p>Automatically, on a schedule shown in each order. You don&apos;t have to chase anyone for your money.</p>
        ),
      },
      {
        question: "How do I withdraw my earnings?",
        answer: <p>Add your bKash, Nagad or Rocket number to your profile and request a withdrawal.</p>,
      },
    ],
  },
  {
    title: "Payments and support",
    items: [
      {
        question: "How does payment work?",
        answer: (
          <p>You pay through JORA when you place the order. The creator is paid once their post is up.</p>
        ),
      },
      {
        question: "What if something goes wrong?",
        answer: (
          <p>
            Report it in the order and our team looks into it. If a post comes down before it should, you don&apos;t
            pay for the time it wasn&apos;t up.
          </p>
        ),
      },
      {
        question: "When can I use JORA?",
        answer: (
          <p>
            We&apos;re not open yet. Nothing can be bought, sold or paid for on the site today.{" "}
            <Link href="/waitlist">Join the waitlist</Link> and we&apos;ll tell you when we open.
          </p>
        ),
      },
      {
        // Waitlist perks (owner decision, 2026-12-19): names the fee, never its size.
        question: "Why join the waitlist?",
        answer: (
          <>
            <p>You&apos;ll get a few perks for signing up before JORA opens.</p>
            <p>Creators:</p>
            <ul>
              <li>No JORA fee on your first {WAITLIST_FREE_ORDERS} orders.</li>
              <li>Get your handle before we open to everyone.</li>
              <li>Be among the first creators people see on JORA.</li>
            </ul>
            <p>People hiring:</p>
            <ul>
              <li>No JORA fee on your first {WAITLIST_FREE_ORDERS} orders.</li>
              <li>We&apos;ll help with your first order, from the brief to the post.</li>
            </ul>
            <p>We&apos;ll email you from hello@jora.bd before we open.</p>
          </>
        ),
      },
    ],
  },
];
