// Creator ranks from completed orders. Plain TypeScript, no Convex imports, so
// the client can use it. See docs/v2/tech-stack.md section 4, RANK_THRESHOLDS.

import { RANK_THRESHOLDS } from "./config";

export function rankFor(completed: number): {
  rank: number;
  label: string;
  nextAt?: number;
} {
  const rank = RANK_THRESHOLDS.filter((at) => completed >= at).length;
  const nextAt = RANK_THRESHOLDS[rank];

  return {
    rank,
    label: rank === 0 ? "New" : `Rank ${rank}`,
    ...(nextAt !== undefined && { nextAt }),
  };
}
