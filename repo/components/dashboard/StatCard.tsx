import type { ReactNode } from "react";

import { Card } from "@/components/ui/Card";

type StatCardProps = {
  label: string;
  value: ReactNode;
  badge?: { text: string; tone: "done" | "pending" | "empty" };
};

const BADGE_TONES = {
  done: "bg-success-soft text-ink",
  pending: "bg-pending-soft text-pending",
  empty: "bg-line/40 text-ink-soft",
} as const;

export function StatCard({ label, value, badge }: StatCardProps) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-ink-soft text-sm">{label}</p>
        {badge && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONES[badge.tone]}`}
          >
            {badge.text}
          </span>
        )}
      </div>
      <p className="font-display text-ink mt-2 text-2xl font-bold break-words tabular-nums">
        {value}
      </p>
    </Card>
  );
}
