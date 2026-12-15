import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { placeholderCreators } from "@/lib/placeholder-creators";

export function CreatorCards() {
  return (
    <section id="creators">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="max-w-xl text-3xl font-extrabold sm:text-5xl">Find a creator for your next story.</h2>
          <p className="max-w-sm text-ink-soft">Browse styles and starting rates from creators across Bangladesh.</p>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-6">
          {placeholderCreators.map((creator) => (
            <li key={creator.name}>
              <Card className="flex h-full flex-col gap-3 p-4">
                <span
                  aria-hidden="true"
                  className="flex aspect-[9/16] items-center justify-center rounded-lg bg-primary-soft font-display text-5xl font-extrabold text-primary"
                >
                  {creator.name.charAt(0)}
                </span>
                <div>
                  <p className="font-bold">{creator.name}</p>
                  <p className="text-sm text-ink-soft">{creator.category}</p>
                </div>
                <p className="mt-auto text-sm text-ink-soft">
                  From <Money amount={creator.price} className="font-semibold text-ink" />
                </p>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
