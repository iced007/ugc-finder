import type { FunctionReturnType } from "convex/server";
import Link from "next/link";

import { Money } from "@/components/ui/Money";
import type { api } from "@/convex/_generated/api";

type Campaign = NonNullable<
  FunctionReturnType<typeof api.applications.listOpen>
>["campaigns"][number];

const PAY_MODEL_LABELS = {
  fixed_bonus: "Fixed price",
  pay_per_view: "Pay per view",
} as const;

/** Up to three open campaigns and a link to all of them. Nothing when there are none. */
export function OpenCampaigns({ campaigns }: { campaigns: Campaign[] }) {
  if (campaigns.length === 0) {
    return null;
  }

  return (
    <section className="border-line bg-card rounded-(--radius-card) border px-4 pt-5 pb-4 sm:px-6">
      <h2 className="text-xl font-bold">Open campaigns</h2>
      <ul className="mt-3">
        {campaigns.slice(0, 3).map((campaign) => (
          <li className="border-line border-t py-3.5 text-sm" key={campaign._id}>
            <p className="font-semibold break-words">{campaign.title}</p>
            <p className="text-ink-soft break-words">{campaign.product}</p>
            <p>
              {PAY_MODEL_LABELS[campaign.defaultPayModel]}, up to{" "}
              <Money amount={campaign.maxEarning} />
            </p>
          </li>
        ))}
      </ul>
      <Link
        className="text-accent-ink inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline"
        href="/creator/campaigns"
      >
        See all campaigns
      </Link>
    </section>
  );
}
