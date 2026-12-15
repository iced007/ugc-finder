import type { FunctionReturnType } from "convex/server";

import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import type { api } from "@/convex/_generated/api";
import { formatDate } from "@/lib/formatDate";

type Earnings = NonNullable<FunctionReturnType<typeof api.earnings.getMine>>;

const REASONS = {
  upfront: "after the report window",
  final: "when your post’s live period ends",
};

/** The creator home's earnings card: paid, still to come, the next payment and a link. */
export function HomeEarnings({ paid, pending, orders }: Earnings) {
  const next = orders
    .flatMap(({ next, businessName }) => (next ? [{ ...next, businessName }] : []))
    .sort((a, b) => a.at - b.at)[0];

  return (
    <section className="border-line bg-card rounded-(--radius-card) border p-4 sm:px-6 sm:py-5">
      <h2 className="text-xl font-bold">Your earnings</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-ink-soft text-sm">Paid to you</dt>
          <dd className="font-display text-success text-2xl font-extrabold break-words">
            <Money amount={paid} pop />
          </dd>
        </div>
        <div>
          <dt className="text-ink-soft text-sm">Still to come</dt>
          <dd className="font-display text-2xl font-extrabold break-words">
            <Money amount={pending} pop />
          </dd>
        </div>
      </dl>
      {next ? (
        <p className="text-ink-soft mt-3 text-sm break-words">
          Next payment: <Money amount={next.amount} /> from {next.businessName} on{" "}
          {formatDate(next.at)}, {REASONS[next.part]}.
        </p>
      ) : null}
      <Button className="mt-4 w-full" href="/creator/earnings" size="lg" variant="secondary">
        See earnings
      </Button>
    </section>
  );
}
