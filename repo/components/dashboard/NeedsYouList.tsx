import type { FunctionReturnType } from "convex/server";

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

/**
 * Orders that need the viewer, least time first. Below 1024px the first one
 * is shown by NextStepCard instead, so it is hidden here.
 */
export function NeedsYouList({ items, orderPath, now }: NeedsYouListProps) {
  return (
    <ul className="rise-list border-line bg-card divide-line divide-y rounded-(--radius-card) border">
      {items.map((item, index) => {
        const due = dueText(item.deadline, now);

        return (
          <li
            className={`flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:p-6 ${index === 0 ? "hidden lg:flex" : "flex"}`}
            key={item.orderId}
          >
            <div className="min-w-0 flex-[1_1_240px]">
              {due ? <p className="text-pending text-sm font-semibold">{due}</p> : null}
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
                <span className="font-display text-lg font-bold break-words">{item.title}</span>
                <span className="text-ink-soft text-sm">
                  {item.otherName}, <Money amount={item.price} />
                </span>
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
              href={`${orderPath}/${item.orderId}`}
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
