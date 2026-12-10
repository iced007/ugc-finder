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
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const box = wrapper.current?.getBoundingClientRect();
      // No height means the still cards are showing instead.
      if (!box || box.height === 0) return;
      const scrolled = Math.min(1, Math.max(0, -box.top / (box.height - window.innerHeight)));
      setProgress(scrolled);
      const step = Math.floor(scrolled * steps.length);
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

  // Scroll to the middle of the step's share of the wrapper.
  const goTo = (index: number) => {
    const element = wrapper.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    const room = element.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((index + 0.5) / steps.length) * room, behavior: "smooth" });
  };

  return (
    <div className="h-[340vh]" ref={wrapper}>
      <div className="sticky top-0 mx-auto grid h-screen w-full max-w-6xl grid-cols-2 items-center gap-12 px-8 pb-8 xl:gap-20">
        <div>
          <h2 className="text-[30px] font-extrabold sm:text-[40px]">{heading}</h2>
          <p className="mt-4 text-xl leading-8 font-semibold text-ink">{closing}</p>
          <div className="mt-8 flex gap-4">
            <div aria-hidden="true" className="flex w-8 shrink-0 flex-col items-center justify-end py-4">
              <span
                className={`flex size-8 items-center justify-center rounded-full border border-line bg-card text-ink transition-opacity duration-300 ${progress < 0.98 ? "animate-bounce opacity-100" : "opacity-0"}`}
              >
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
            </div>
            <ol className="flex flex-1 flex-col gap-2">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <button
                    aria-current={index === active ? "step" : undefined}
                    className={`flex w-full cursor-pointer gap-5 rounded-(--radius-card) px-5 py-4 text-left transition-colors hover:bg-canvas/60 focus-visible:outline-2 focus-visible:outline-accent-ink ${index === active ? "bg-canvas hover:bg-canvas" : ""}`}
                    onClick={() => goTo(index)}
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className={`w-6 shrink-0 font-display text-3xl leading-none font-extrabold ${index === active ? "text-primary" : "text-ink-soft"}`}
                    >
                      {index + 1}
                    </span>
                    <span className="block">
                      <span className="block text-xl font-bold">{step.title}</span>
                      <span className="mt-1 block text-ink-soft">{step.line}</span>
                      {step.note ? <span className="mt-1 block text-sm text-ink-soft">{step.note}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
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
      </div>
    </div>
  );
}
