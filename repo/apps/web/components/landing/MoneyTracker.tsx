"use client";

import { useEffect, useRef, useState } from "react";
import { StatusChip } from "@/components/ui/StatusChip";

const CHECKS = [
  "Nothing is released before the post is live.",
  "If the post comes down early, you get back what is still held.",
  "Something wrong? Report it and both payments stop until we have looked.",
];

const STEPS = [
  { title: "Hired", line: "You pay JORA, and JORA holds it." },
  { title: "Posted", line: "The creator posts it and shares the link.", live: true },
  { title: "First part paid", line: "Post is up, no problem reported", paid: true },
  { title: "The rest paid", line: "When the live period ends", paid: true },
];

/** An example order: its dots fill as each one passes 60% of the viewport. */
export function MoneyTracker() {
  const list = useRef<HTMLOListElement>(null);
  const [filled, setFilled] = useState(0);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const dots = Array.from(list.current?.querySelectorAll("[data-dot]") ?? []);
      // A page that cannot scroll would leave the dots empty for good.
      const all = still.matches || document.documentElement.scrollHeight <= window.innerHeight + 4;
      const line = window.innerHeight * 0.6;
      setFilled(all ? dots.length : dots.filter((dot) => dot.getBoundingClientRect().top < line).length);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    still.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      still.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section className="mx-auto grid w-full max-w-6xl items-start gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-2">
      <div>
        <h2 className="text-[30px] font-extrabold sm:text-[40px]">Your money waits for the post</h2>
        <p className="mt-3 text-lg text-ink-soft">
          When you hire a creator, you pay JORA, not the creator. We hold it and pay the creator in two parts: the first
          part once the post is up and no problem is reported, the rest when the live period ends.
        </p>
        <ul className="mt-6 flex flex-col gap-3.5">
          {CHECKS.map((check) => (
            <li className="flex gap-3" key={check}>
              <svg
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-primary"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path d="M5 13l4 4L19 7" />
              </svg>
              {check}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-(--radius-card) border border-line bg-card px-4 pt-5 pb-2 sm:px-6">
        <p className="mb-4 text-right text-xs font-semibold text-ink-soft">Example order</p>
        <ol ref={list}>
          {STEPS.map((step, index) => (
            <li className="relative min-h-18 pl-9" key={step.title}>
              {index < STEPS.length - 1 ? (
                <span aria-hidden="true" className="absolute top-[18px] -bottom-0.5 left-[7px] w-0.5 bg-line" />
              ) : null}
              <span
                aria-hidden="true"
                className={`absolute top-0.5 left-0 size-4 rounded-full border-2 transition-colors duration-350 motion-reduce:transition-none ${
                  index >= filled
                    ? "border-muted bg-card"
                    : step.paid
                      ? "border-success bg-success"
                      : "border-thread bg-thread"
                }`}
                data-dot
              />
              <p className="flex items-center gap-2 leading-tight font-semibold">
                {step.title}
                {step.live ? <StatusChip tone="live">Live</StatusChip> : null}
              </p>
              <p className="mt-0.5 text-sm text-ink-soft">{step.line}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
