import type { ReactNode } from "react";

// The four "How it works" pictures. They follow one made-up order and are
// decoration: the step text beside each one carries the meaning.

function Frame({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="flex h-[400px] w-full items-center justify-center">
      {children}
    </div>
  );
}

function Avatar({ letter, className }: { letter: string; className: string }) {
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full font-semibold text-canvas ${className}`}>
      {letter}
    </span>
  );
}

function DonePill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`shrink-0 rounded-full bg-success-soft px-2.5 py-1.5 text-xs leading-none font-semibold text-success ${className}`}>
      {children}
    </span>
  );
}

function Bubble({ from, side, children }: { from: string; side: "brand" | "creator"; children: ReactNode }) {
  const look =
    side === "brand"
      ? "self-start rounded-bl-sm border border-line bg-card"
      : "self-end rounded-br-sm bg-accent-soft";
  return (
    <div className={`flex max-w-[260px] flex-col gap-1 rounded-(--radius-card) px-4 py-3 ${look}`}>
      <span className="text-xs font-semibold">{from}</span>
      <span className="text-[15px] leading-snug">{children}</span>
    </div>
  );
}

const BRIEF = [
  ["Video", "30 second reel"],
  ["Post on", "Creator's Instagram"],
  ["Must show", "The first bite"],
];

function BriefPicture() {
  return (
    <Frame>
      <div className="flex w-full max-w-[340px] flex-col gap-4 rounded-(--radius-card) border border-line bg-card p-5">
        <div className="flex items-center gap-3">
          <Avatar className="bg-primary" letter="F" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold">Fuchka Lab</span>
            <span className="text-xs font-medium text-ink-soft">Mirpur, Dhaka</span>
          </div>
          <span className="rounded-md bg-primary-soft px-2 py-1.5 text-xs leading-none font-semibold text-primary">Brief</span>
        </div>
        <p>new fuchka flavour just dropped. need a 30 sec reel, who&apos;s up for it?</p>
        <div className="flex flex-col gap-2.5 border-t border-line pt-4 text-sm">
          {BRIEF.map(([label, value]) => (
            <div className="flex justify-between gap-3" key={label}>
              <span className="text-ink-soft">{label}</span>
              <span className="font-medium">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

function MatchPicture() {
  return (
    <Frame>
      <div className="flex w-full max-w-[340px] flex-col gap-4">
        <Bubble from="Fuchka Lab" side="brand">
          loved your page. wanna make this one?
        </Bubble>
        <Bubble from="@tasnimeats" side="creator">
          say less, i&apos;m in
        </Bubble>
        <div className="flex items-center gap-3 rounded-(--radius-card) border border-line bg-card p-4">
          <div className="flex shrink-0">
            <Avatar className="bg-primary" letter="F" />
            <Avatar className="-ml-2.5 border-[3px] border-card bg-ink" letter="T" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-semibold">New order</span>
            <span className="text-xs font-medium text-ink-soft">30 second reel</span>
          </div>
          <DonePill>Accepted</DonePill>
        </div>
      </div>
    </Frame>
  );
}

function MakePicture() {
  return (
    <Frame>
      <div className="relative h-[360px] w-full max-w-[296px]">
        <div className="absolute left-1/2 flex h-full w-[202px] -translate-x-1/2 flex-col items-center gap-3 rounded-[32px] border-12 border-ink bg-canvas p-4">
          <span className="h-2 w-11 shrink-0 rounded-full bg-ink" />
          {/* The draft: a 9:16 reel of a fuchka plate */}
          <div className="relative flex aspect-[9/16] w-[132px] flex-col items-center justify-center overflow-hidden rounded-xl bg-live">
            <DonePill className="absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap">Draft approved</DonePill>
            <svg className="w-[92px]" viewBox="0 0 92 60">
              <ellipse cx="46" cy="40" fill="#faf8f5" rx="44" ry="18" />
              <ellipse cx="46" cy="37" fill="#f3efea" rx="34" ry="12" />
              <circle cx="32" cy="32" fill="#f2b705" r="9" />
              <circle cx="48" cy="29" fill="#f2b705" r="9" />
              <circle cx="62" cy="33" fill="#f2b705" r="9" />
              <circle cx="40" cy="38" fill="#e0a400" r="8" />
              <circle cx="56" cy="39" fill="#e0a400" r="8" />
            </svg>
            <span className="mt-3 flex size-10 items-center justify-center rounded-full bg-canvas/90 motion-safe:animate-[live-pulse_2s_ease-out_infinite]">
              <svg className="ml-0.5 size-4 text-live" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7 4.5v15l13-7.5z" />
              </svg>
            </span>
            <span className="absolute right-2 bottom-2 rounded bg-ink/60 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-canvas">
              0:30
            </span>
          </div>
        </div>
        <div className="absolute bottom-7 left-0 flex">
          <Bubble from="Fuchka Lab" side="brand">
            this ate. approved
          </Bubble>
        </div>
      </div>
    </Frame>
  );
}

const PAYMENTS = [
  ["First part", "Post is up, no problem reported"],
  ["The rest", "Live period ended"],
];

function PaidPicture() {
  return (
    <Frame>
      <div className="flex w-full max-w-[340px] flex-col gap-4">
        <Bubble from="@tasnimeats" side="creator">
          it&apos;s up on my page, go look
        </Bubble>
        <div className="flex flex-col gap-4 rounded-(--radius-card) border border-line bg-card p-5">
          <div className="flex items-start gap-3">
            <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-live">
              <svg
                className="size-4 text-canvas"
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
            <div className="flex min-w-0 flex-col">
              <span className="font-display text-[32px] leading-tight font-extrabold">৳8,000</span>
              <span className="text-[15px] font-semibold">released to @tasnimeats</span>
              <span className="mt-1 text-[13px] text-ink-soft">Example. Held by JORA since 12 Dec.</span>
            </div>
          </div>
          {PAYMENTS.map(([label, reason]) => (
            <div className="flex items-center justify-between gap-3 border-t border-line pt-4" key={label}>
              <div className="flex flex-col">
                <span className="text-sm font-medium">{label}</span>
                <span className="text-xs font-medium text-ink-soft">{reason}</span>
              </div>
              <DonePill>Paid</DonePill>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

export const HOW_PICTURES = [BriefPicture, MatchPicture, MakePicture, PaidPicture];
