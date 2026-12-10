import type { ReactNode } from "react";
import type { Tone } from "@/lib/orderStatus";

// Tone grounds and text from docs/v2/tasks/brand-jora.md, "Status tones".
const TONES: Record<Tone, string> = {
  neutral: "bg-neutral-soft text-ink-soft",
  progress: "bg-info-soft text-info",
  done: "bg-success-soft text-success",
  attention: "bg-pending-soft text-pending",
  stopped: "bg-danger-soft text-danger",
  live: "bg-live-soft text-live gap-1.5",
};

type StatusChipProps = {
  tone: Tone;
  className?: string;
  children: ReactNode;
};

export function StatusChip({ tone, className, children }: StatusChipProps) {
  return (
    <span
      className={["inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", TONES[tone], className]
        .filter(Boolean)
        .join(" ")}
    >
      {tone === "live" && (
        <span
          aria-hidden="true"
          className="bg-live size-2 shrink-0 rounded-full motion-safe:animate-[live-pulse_2s_ease-out_infinite]"
        />
      )}
      {children}
    </span>
  );
}
