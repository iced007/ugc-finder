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
        <div className="absolute left-1/2 flex h-full w-[202px] -translate-x-1/2 flex-col items-center rounded-[32px] border-12 border-ink bg-canvas p-4">
          <span className="h-2 w-11 rounded-full bg-ink" />
          <span className="mt-[92px] size-[72px] rounded-full bg-live motion-safe:animate-[live-pulse_2s_ease-out_infinite]" />
        </div>
        <div className="absolute bottom-7 left-0 flex">
          <Bubble from="Fuchka Lab" side="brand">
            this ate. approved
          </Bubble>
        </div>
        <DonePill className="absolute top-[52px] right-0">Draft approved</DonePill>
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
          <span className="text-[15px] font-semibold">Creator payment</span>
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
