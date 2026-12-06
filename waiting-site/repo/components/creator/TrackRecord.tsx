import { StatusChip } from "@/components/ui/StatusChip";

export type PublicTrackRecord = {
  finished: number;
  ratingCount: number;
  averageRating: number | null;
  onTimePercent: number | null;
  revisionPercent: number | null;
};

const plural = (count: number, word: string) =>
  `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;

/**
 * A creator's public record. Missing numbers are left out; a creator with no
 * finished orders reads "New creator". `compact` is for directory cards.
 */
export function TrackRecord({
  record,
  compact = false,
}: {
  record: PublicTrackRecord;
  compact?: boolean;
}) {
  const items: string[] = [];

  if (record.averageRating !== null) {
    items.push(
      `${record.averageRating.toFixed(1)} from ${plural(record.ratingCount, "rating")}`,
    );
  }
  if (record.onTimePercent !== null) {
    items.push(`On time ${record.onTimePercent}%`);
  }
  if (record.revisionPercent !== null) {
    items.push(`Revisions on ${record.revisionPercent}% of orders`);
  }
  if (record.finished > 0) {
    items.push(`${plural(record.finished, "order")} finished`);
  }

  return (
    <div
      className={`flex flex-wrap items-center ${compact ? "mt-2 gap-x-3 gap-y-1" : "gap-x-4 gap-y-2"}`}
    >
      {record.finished === 0 && (
        <StatusChip tone="neutral">New creator</StatusChip>
      )}
      {items.length > 0 && (
        <ul
          aria-label="Track record"
          className={`text-ink-soft flex flex-wrap gap-x-3 gap-y-1 ${compact ? "text-sm" : "text-base"}`}
        >
          {items.map((item, index) => (
            <li className="flex items-center gap-1" key={item}>
              {index === 0 && record.averageRating !== null && (
                <span aria-hidden="true" className="text-accent">
                  ★
                </span>
              )}
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
