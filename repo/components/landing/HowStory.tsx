"use client";

import { useEffect, useRef, useState } from "react";
import { HOW_PICTURES } from "@/components/landing/HowPictures";

export type HowStep = { title: string; line: string; note?: string };

/**
 * The large-screen "How it works". The frame stays put while the reader scrolls
 * the tall wrapper, and how far they are picks the step.
 */
export function HowStory({ heading, steps, closing }: { heading: string; steps: HowStep[]; closing: string }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const update = () => {
      const box = wrapper.current?.getBoundingClientRect();
      // No height means the still cards are showing instead.
      if (!box || box.height === 0) return;
      const progress = -box.top / (box.height - window.innerHeight);
      const step = Math.floor(progress * steps.length);
      setActive(Math.min(steps.length - 1, Math.max(0, step)));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [steps.length]);

  return (
    <div className="h-[340vh]" ref={wrapper}>
      <div className="sticky top-0 mx-auto grid h-screen w-full max-w-6xl grid-cols-2 items-center gap-12 px-8 pb-8 xl:gap-20">
        <div>
          <h2 className="text-5xl font-extrabold">{heading}</h2>
          <ol className="mt-8 flex flex-col gap-2">
            {steps.map((step, index) => (
              <li
                className={`flex gap-5 rounded-(--radius-card) px-5 py-4 ${index === active ? "bg-card" : ""}`}
                key={step.title}
              >
                <span
                  aria-hidden="true"
                  className={`w-6 shrink-0 font-display text-3xl leading-none font-extrabold ${index === active ? "text-accent-ink" : "text-ink-soft"}`}
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-xl font-bold">{step.title}</h3>
                  <p className="mt-1 text-ink-soft">{step.line}</p>
                  {step.note ? <p className="mt-1 text-sm text-ink-soft">{step.note}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div aria-hidden="true" className="relative h-[560px] rounded-(--radius-card) bg-canvas">
          {HOW_PICTURES.map((Picture, index) => (
            <div
              className={`absolute inset-x-10 top-20 transition-opacity duration-300 ${index === active ? "opacity-100" : "opacity-0"}`}
              key={steps[index].title}
            >
              <Picture />
            </div>
          ))}
        </div>
        <p className="absolute bottom-4 left-8 text-lg leading-8 font-semibold">{closing}</p>
        <p
          aria-hidden="true"
          className="absolute right-8 bottom-4 flex items-center gap-2 text-sm font-medium text-ink-soft"
        >
          Keep scrolling
          <span className="flex size-8 items-center justify-center rounded-full border border-line bg-card text-ink">
            <svg
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </span>
        </p>
      </div>
    </div>
  );
}
