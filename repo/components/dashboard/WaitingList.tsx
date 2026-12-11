import { otherParty, type HomeItem } from "@/components/dashboard/NeedsYouList";
import { Money } from "@/components/ui/Money";
import { RowLink } from "@/components/ui/RowLink";
import { StatusChip } from "@/components/ui/StatusChip";
import { dueText } from "@/lib/dueText";
import { STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";

type WaitingListProps = {
  title: string;
  items: HomeItem[];
  orderPath: string;
  now: number;
};

/** When the rest is paid for a live direct-hire post; otherwise the time left. */
function timeText(item: HomeItem, now: number) {
  const due = dueText(item.deadline, now);

  if (item.status !== "live_period" || item.isCampaign) {
    return due;
  }
  if (item.reportWaiting || due === null || due === "Time is up") {
    return null;
  }
  return due === "Due today" ? "Rest paid today" : `Rest paid in ${due.replace(" left", "")}`;
}

/** Open orders waiting on the other side, newest first. */
export function WaitingList({ title, items, orderPath, now }: WaitingListProps) {
  return (
    <section className="border-line bg-card rounded-(--radius-card) border p-4 sm:px-6 sm:py-5">
      <h2 className="text-xl font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-ink-soft pt-3 text-sm">Nothing is waiting right now.</p>
      ) : (
        <ul className="rise-list divide-line -mx-3 mt-2 divide-y">
          {items.map((item) => (
            <li key={item.orderId}>
              <RowLink
                href={`${orderPath}/${item.orderId}`}
                status={
                  <>
                    {item.isCampaign ? <StatusChip tone="neutral">Campaign</StatusChip> : null}
                    <StatusChip tone={STATUS_TONES[item.status]}>
                      {STATUS_LABELS[item.status]}
                    </StatusChip>
                    {timeText(item, now)}
                  </>
                }
                sub={
                  <>
                    {otherParty(item)} · <Money amount={item.price} />
                  </>
                }
                title={item.title}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
