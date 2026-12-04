import { HOW_PICTURES } from "@/components/landing/HowPictures";
import { HowStory, type HowStep } from "@/components/landing/HowStory";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

const HEADING = "Good collaborations start here.";

const CLOSING = "Clear expectations. Fair collaboration. Transparent payments.";

const STEPS: HowStep[] = [
  { title: "Write a brief", line: "The brand says what to make and where to post it." },
  { title: "Find your match", line: "The brand picks a creator. The creator accepts." },
  { title: "Make and approve", line: "The creator sends a draft. The brand reviews it." },
  {
    title: "Post and get paid",
    line: "Part is paid once the post is up and no problem is reported, the rest when the live period ends.",
    note: SIMULATED_PAYMENT_NOTE,
  },
];

export function HowItWorks() {
  return (
    <section className="border-y border-line bg-sand" id="how-it-works">
      {/* Only one of these two shows, so a screen reader reads each step once.
          A short window gets the cards because the story would not fit. */}
      <div className="hidden lg:motion-safe:[@media(min-height:720px)]:block">
        <HowStory closing={CLOSING} heading={HEADING} steps={STEPS} />
      </div>
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24 lg:motion-safe:[@media(min-height:720px)]:hidden">
        <h2 className="max-w-xl text-3xl font-extrabold sm:text-5xl">{HEADING}</h2>
        <ol className="mt-12 grid gap-4 md:grid-cols-2 md:gap-6">
          {STEPS.map((step, index) => {
            const Picture = HOW_PICTURES[index];
            return (
              <li className="flex flex-col rounded-(--radius-card) bg-canvas p-5 sm:p-6" key={step.title}>
                <div className="flex items-baseline gap-3">
                  <span aria-hidden="true" className="font-display text-3xl leading-none font-extrabold text-accent-ink">
                    {index + 1}
                  </span>
                  <h3 className="text-xl font-bold">{step.title}</h3>
                </div>
                <p className="mt-2 text-ink-soft">{step.line}</p>
                <Picture />
                {step.note ? <p className="mt-2 text-sm text-ink-soft">{step.note}</p> : null}
              </li>
            );
          })}
        </ol>
        <p className="mt-10 text-lg font-semibold">{CLOSING}</p>
      </div>
    </section>
  );
}
