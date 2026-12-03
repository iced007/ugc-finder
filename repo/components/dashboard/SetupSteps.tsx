import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";

export type SetupStep = {
  title: string;
  text: string;
  done: boolean;
  action: string;
  href: string;
};

/**
 * Account setup for a viewer with no orders. The first step not done is the
 * next one: a green card below 1024px, and the only primary button.
 */
export function SetupSteps({ steps }: { steps: SetupStep[] }) {
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
          Set up your account
        </h1>
        <p className="text-ink-soft mt-2">
          {doneCount} of {steps.length} steps done.
        </p>
      </div>

      {next ? (
        <section
          aria-label="Your next step"
          className="bg-primary rounded-(--radius-card) px-5 pt-6 pb-5 text-white lg:hidden"
        >
          <h2 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] text-balance">
            {next.title}
          </h2>
          <p className="mt-2 mb-6">{next.text}</p>
          <Button
            className="text-primary w-full border-0 bg-white hover:bg-white/90"
            href={next.href}
            size="lg"
            variant="secondary"
          >
            {next.action}
          </Button>
        </section>
      ) : null}

      <ol className="border-line bg-card divide-line max-w-3xl divide-y rounded-(--radius-card) border">
        {steps.map((step) => {
          const isNext = step === next;

          return (
            <li
              className={`flex-wrap items-center gap-4 p-4 sm:p-6 ${isNext ? "hidden lg:flex" : "flex"}`}
              key={step.title}
            >
              <div className="min-w-0 flex-[1_1_240px]">
                <h2 className="text-xl font-bold">{step.title}</h2>
                <p className="text-ink-soft mt-1 text-sm">{step.text}</p>
              </div>
              {isNext ? (
                <Button className="min-w-42" href={step.href} size="lg">
                  {step.action}
                </Button>
              ) : (
                <StatusChip tone={step.done ? "done" : "neutral"}>
                  {step.done ? "Done" : "Not started"}
                </StatusChip>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-ink-soft text-sm">
        When you have orders, this page shows what needs you first.
      </p>
    </div>
  );
}
