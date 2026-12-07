import Link from "next/link";

import type { HomeItem } from "@/components/dashboard/NeedsYouList";
import { STAGE_LABELS } from "@/components/dashboard/NextStepCard";
import { dueText } from "@/lib/dueText";
import { STATUS_LABELS } from "@/lib/orderStatus";

type WaitingListProps = {
  title: string;
  items: HomeItem[];
  orderPath: string;
  now: number;
};

/** Open orders waiting on the other side, newest first. */
export function WaitingList({ title, items, orderPath, now }: WaitingListProps) {
  return (
    <section className="border-line bg-card rounded-(--radius-card) border px-4 pt-5 pb-2 sm:px-6">
      <h2 className="text-xl font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-ink-soft py-4 text-sm">Nothing is waiting right now.</p>
      ) : (
        <ul className="rise-list mt-3">
          {items.map((item) => {
            const due = dueText(item.deadline, now);

            return (
              <li className="border-line border-t" key={item.orderId}>
                <Link
                  className="hover:bg-canvas block py-3.5 text-sm"
                  href={`${orderPath}/${item.orderId}`}
                >
                  <span className="block font-semibold break-words">
                    {item.title}, {item.otherName}
                  </span>
                  <span className="text-ink-soft block">{STATUS_LABELS[item.status]}</span>
                  {due ? <span className="block">{due}</span> : null}
                  <span aria-hidden="true" className="mt-2.5 mb-1.5 grid grid-cols-5 gap-1 lg:hidden">
                    {STAGE_LABELS.map((label, index) => (
                      <span
                        className={`h-1.5 ${index < item.stage ? "bg-primary" : index === item.stage ? "bg-accent" : "bg-line"}`}
                        key={label}
                      />
                    ))}
                  </span>
                  <span className="text-ink-soft block text-xs lg:hidden">
                    {STAGE_LABELS[item.stage]}, step {item.stage + 1} of 5
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
