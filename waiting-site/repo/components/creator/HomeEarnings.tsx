import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

type HomeEarningsProps = {
  paid: number;
  pending: number;
  /** One line about the creator's rank, such as "Rank 2. 3 more completed orders to Rank 3." */
  rankText: string;
};

/** The creator home's earnings card: paid, still to come and a link to the earnings page. */
export function HomeEarnings({ paid, pending, rankText }: HomeEarningsProps) {
  return (
    <section className="border-line bg-card rounded-(--radius-card) border p-4 sm:p-6">
      <h2 className="text-xl font-bold">Your earnings</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-ink-soft text-sm">Paid to you</dt>
          <dd className="text-2xl font-semibold">
            <Money amount={paid} />
          </dd>
        </div>
        <div>
          <dt className="text-ink-soft text-sm">Still to come</dt>
          <dd className="text-2xl font-semibold">
            <Money amount={pending} />
          </dd>
        </div>
      </dl>
      <p className="text-ink-soft mt-3 text-sm">{rankText}</p>
      <Button className="mt-4 w-full" href="/creator/earnings" size="lg" variant="secondary">
        See earnings
      </Button>
      <p className="text-ink-soft mt-3 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
    </section>
  );
}
