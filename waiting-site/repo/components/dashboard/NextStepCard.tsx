import { buttonClass } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import type { HomeItem } from "@/components/dashboard/NeedsYouList";
import { dueText } from "@/lib/dueText";
import Link from "next/link";

export const STAGE_LABELS = ["Start", "Product", "Video", "Post", "Done"] as const;

// What the next step is, by button label.
const HEADS: Record<string, (name: string) => string> = {
  "Pay now": (name) => `Pay for your order with ${name}`,
  "Add tracking": (name) => `${name} accepted your order`,
  "Review draft": (name) => `${name} sent you a draft`,
  "Check post": (name) => `${name} posted the video`,
  "Accept or decline": (name) => `${name} wants to hire you`,
  "See offer": (name) => `${name} sent you a campaign offer`,
  "Confirm parcel": (name) => `Your parcel from ${name} is on its way`,
  "Upload draft": (name) => `Make your video for ${name}`,
  "See changes": (name) => `${name} asked for changes`,
  "Add post link": (name) => `${name} approved your draft`,
};

type NextStepCardProps = {
  item: HomeItem;
  orderPath: string;
  now: number;
};

/** The most urgent order as a large green card, below 1024px only. */
export function NextStepCard({ item, orderPath, now }: NextStepCardProps) {
  const due = dueText(item.deadline, now);
  const head = item.label ? HEADS[item.label]?.(item.otherName) : undefined;

  return (
    <section
      aria-label="Your next step"
      className="bg-primary rounded-(--radius-card) px-5 pt-6 pb-5 text-white lg:hidden"
    >
      {item.isCampaign ? (
        <span className="bg-highlight text-ink mb-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold">
          Campaign
        </span>
      ) : null}
      {due ? <p className="text-highlight font-semibold">{due}</p> : null}
      <h2 className="mt-1.5 text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] text-balance break-words">
        {head ?? item.title}
      </h2>
      <p className="mt-2 mb-5 text-sm">
        {item.title}, <Money amount={item.price} />
      </p>
      <ol
        aria-label={`Step ${item.stage + 1} of 5`}
        className="mb-6 grid grid-cols-5 gap-1"
      >
        {STAGE_LABELS.map((label, index) => (
          <li
            className={`border-t-4 pt-1.5 text-xs ${index < item.stage ? "border-white" : index === item.stage ? "border-highlight font-bold" : "border-white/35"}`}
            key={label}
          >
            {label}
          </li>
        ))}
      </ol>
      <Link
        className={buttonClass({
          size: "lg",
          variant: "secondary",
          className: "text-primary w-full border-0 bg-white",
        })}
        href={`${orderPath}/${item.orderId}`}
      >
        {item.label}
      </Link>
    </section>
  );
}
