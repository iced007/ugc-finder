import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const STEPS = [
  { title: "Find a creator", line: "Browse creators by platform, audience and price." },
  { title: "Agree the brief", line: "Share what you need and agree the price and timeline." },
  { title: "Get your content", line: "Review the draft, ask for changes and see it go live." },
];

// Desktop places 1 and 3 on the left and 2 on the right; phones keep DOM order 1, 2, 3.
const STEP_PLACEMENT = ["lg:col-start-1 lg:row-start-1", "lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:self-center", "lg:col-start-1 lg:row-start-2"];

export function Hero() {
  return (
    <section className="bg-canvas">
      <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-14 sm:grid-cols-3 sm:px-8 sm:py-20 lg:grid-cols-[1fr_minmax(0,34rem)_1fr] lg:gap-x-10 lg:gap-y-6 lg:py-28">
        <div className="mb-8 text-center sm:col-span-3 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mb-0 lg:self-center">
          <p className="text-sm font-medium text-accent-ink">Where brands meet creators.</p>
          <h1 className="mt-4 font-display text-4xl font-extrabold sm:text-5xl lg:text-6xl">Great brands deserve great creators.</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-ink-soft">
            Discover creators, collaborate on content and grow your brand. JORA makes every collaboration simpler.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button href="/creators" size="lg">
              Find creators
            </Button>
            <Button href="/signup" size="lg" variant="secondary">
              Join as a creator
            </Button>
          </div>
        </div>

        {STEPS.map((step, index) => (
          <Card key={step.title} className={`p-5 ${STEP_PLACEMENT[index]}`} raised>
            <p aria-hidden="true" className="font-display text-3xl font-extrabold text-accent">
              {index + 1}
            </p>
            <h2 className="mt-2 font-display text-lg font-bold">
              <span className="sr-only">Step {index + 1}: </span>
              {step.title}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">{step.line}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}
