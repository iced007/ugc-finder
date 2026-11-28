type StatCardProps = {
  label: string;
  value: string;
  badge?: { text: string; tone: "done" | "pending" | "empty" };
};

const BADGE_TONES = {
  done: "bg-success-soft text-ink",
  pending: "bg-pending-soft text-pending",
  empty: "bg-line/40 text-ink-soft",
} as const;

export function StatCard({ label, value, badge }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-ink-soft">{label}</p>
        {badge && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONES[badge.tone]}`}>{badge.text}</span>}
      </div>
      <p className="mt-2 break-words font-display text-2xl font-bold text-ink [font-stretch:110%]">{value}</p>
    </div>
  );
}
