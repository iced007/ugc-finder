import { rankFor } from "@/convex/lib/ranks";

/** A creator's rank and completed orders. "New" is neutral, never a warning. */
export function RankBadge({ completedOrders }: { completedOrders: number }) {
  const { rank, label } = rankFor(completedOrders);

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span
        className={`rounded-full px-3 py-0.5 font-semibold ${
          rank === 0
            ? "bg-neutral-soft text-ink-soft"
            : "bg-primary-soft text-primary"
        }`}
      >
        {label}
      </span>
      <span className="text-ink-soft">
        {completedOrders.toLocaleString("en-US")} completed{" "}
        {completedOrders === 1 ? "order" : "orders"}
      </span>
    </p>
  );
}
