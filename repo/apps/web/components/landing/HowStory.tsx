"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { HOW_PICTURES } from "@/components/landing/HowPictures";

export type HowStep = { title: string; line: string; note?: string };

const RING = 2 * Math.PI * 12;

/**
 * A step's numbered circle. `fill` (0 to 1) draws the magenta ring round; at 1
 * it turns solid night with a tick. Scroll sets `fill` directly, so nothing
 * runs on a timer.
 */
export function StepCircle({ fill = 0, number }: { fill?: number; number: number }) {
  const done = fill >= 0.98;
  return (
    <span aria-hidden="true" className="relative inline-flex size-7 shrink-0 items-center justify-center">
      <svg className="absolute inset-0 size-7 -rotate-90" viewBox="0 0 28 28">
        <circle className="stroke-line" cx="14" cy="14" fill="none" r="12" strokeWidth="2.5" />
        <circle
          className={`transition-[fill,stroke] duration-200 ${done ? "fill-night stroke-night" : "fill-transparent stroke-live"}`}
          cx="14"
          cy="14"
          r="12"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - fill)}
          strokeLinecap="round"
          strokeWidth="2.5"
        />
      </svg>
      <span
        className={`absolute text-sm leading-none font-bold transition-opacity duration-200 ${done ? "opacity-0" : "opacity-100"} ${fill > 0 ? "text-live" : "text-ink"}`}
      >
        {number}
      </span>
      <svg
        className={`relative size-3.5 text-white transition-[opacity,transform] duration-200 ease-[cubic-bezier(.25,1,.5,1)] ${done ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
        viewBox="0 0 24 24"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/**
 * A card's circle on phones: the ring draws round as the circle rises from 80%
 * to 40% of the screen, then ticks. Scroll sets it directly; under
 * prefers-reduced-motion it stays empty.
 */
export function ScrollStepCircle({ number }: { number: number }) {
  const holder = useRef<HTMLSpanElement>(null);
  const [fill, setFill] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const update = () => {
      const box = holder.current?.getBoundingClientRect();
      if (!box || box.height === 0) return;
      const height = window.innerHeight;
      setFill(Math.min(1, Math.max(0, (height * 0.8 - box.top) / (height * 0.4))));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <span className="inline-flex" ref={holder}>
      <StepCircle fill={fill} number={number} />
    </span>
  );
}

/**
 * The large-screen "How it works". The frame stays put while the reader scrolls
 * the tall wrapper, and how far they are picks the step.
 */
export function HowStory({ heading, steps, closing }: { heading: ReactNode; steps: HowStep[]; closing: string }) {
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
    <div className="h-[340svh]" ref={wrapper}>
      <div className="sticky top-0 mx-auto grid h-svh w-full max-w-6xl grid-cols-2 items-center gap-12 px-8 pb-8 xl:gap-20">
        <div>
          <h2 className="text-[30px] font-extrabold sm:text-[40px]">{heading}</h2>
          <p className="mt-4 text-xl leading-8 font-semibold text-ink">{closing}</p>
          <div className="mt-8">
            <ol className="-mx-5 flex flex-col gap-2">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <button
                    aria-current={index === active ? "step" : undefined}
                    className={`flex w-full cursor-pointer gap-5 rounded-(--radius-card) px-5 py-4 text-left transition-colors hover:bg-canvas/60 focus-visible:outline-2 focus-visible:outline-accent-ink ${index === active ? "bg-canvas hover:bg-canvas" : ""}`}
                    onClick={() => goTo(index)}
                    type="button"
                  >
                    <StepCircle fill={Math.min(1, Math.max(0, progress * steps.length - index))} number={index + 1} />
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
        <div aria-hidden="true" className="relative h-[480px] rounded-(--radius-card) bg-canvas">
          {HOW_PICTURES.map((Picture, index) => (
            <div
              className={`absolute inset-x-10 top-10 transition-opacity duration-300 ${index === active ? "opacity-100" : "opacity-0"}`}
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
