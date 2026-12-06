import type { ReactNode } from "react";
import type { Tone } from "@/lib/orderStatus";

// Tone grounds and text from docs/v2/tasks/brand-jora.md, "Status tones".
const TONES: Record<Tone, string> = {
  neutral: "bg-neutral-soft text-ink-soft",
  progress: "bg-info-soft text-info",
  done: "bg-success-soft text-success",
  attention: "bg-pending-soft text-pending",
  stopped: "bg-danger-soft text-danger",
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
      {children}
    </span>
  );
}
