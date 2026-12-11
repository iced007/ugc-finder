import type { FunctionReturnType } from "convex/server";

import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import type { api } from "@/convex/_generated/api";
import { dueText } from "@/lib/dueText";
import { STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";

/** One order row from `dashboard.brandHome` or `dashboard.creatorHome`. */
export type HomeItem = NonNullable<
  FunctionReturnType<typeof api.dashboard.brandHome>
>["needsYou"][number];

type NeedsYouListProps = {
  items: HomeItem[];
  /** Order page path, such as "/brand/orders". */
  orderPath: string;
  now: number;
};

/** The other side of an order: the creator's handle, or the name when there is none. */
export function otherParty(item: HomeItem) {
  return item.handle ? `@${item.handle}` : item.otherName;
}

/** Orders that need the viewer, least time first. Only the first action is primary. */
export function NeedsYouList({ items, orderPath, now }: NeedsYouListProps) {
  return (
    <ul
      aria-label="Orders that need you"
      className="rise-list border-line bg-card divide-line divide-y rounded-(--radius-card) border"
    >
      {items.map((item, index) => {
        const due = dueText(item.deadline, now);
        const href = `${orderPath}/${item.orderId}`;

        return (
          <li className="flex flex-wrap items-center gap-x-5 gap-y-4 p-4 sm:px-6 sm:py-5" key={item.orderId}>
            <div className="min-w-0 flex-[1_1_240px]">
              {due ? <p className="text-pending text-sm font-semibold">{due}</p> : null}
              <Link
                className="font-display text-ink hover:bg-canvas rounded-(--radius-control) -mx-2 flex min-h-11 w-fit max-w-full items-center px-2 text-lg leading-snug font-bold break-words"
                href={href}
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{item.title}</span>
              </Link>
              <p className="text-ink-soft text-[15px] break-words">
                {otherParty(item)} · <Money amount={item.price} />
              </p>
              <span className="mt-2 flex flex-wrap gap-2">
                {item.isCampaign ? <StatusChip tone="neutral">Campaign</StatusChip> : null}
                <StatusChip tone={STATUS_TONES[item.status]}>
                  {STATUS_LABELS[item.status]}
                </StatusChip>
              </span>
            </div>
            <Button
              className="w-full sm:w-44"
              href={href}
              size="lg"
              variant={index === 0 ? "primary" : "secondary"}
            >
              {item.label}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
