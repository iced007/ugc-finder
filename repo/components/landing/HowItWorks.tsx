import { Card } from "@/components/ui/Card";

const brandSteps = [
  "Write a brief for your product and the content you need.",
  "Pick a creator and send them the brief.",
  "Review the video and approve it.",
];

const creatorSteps = [
  "Accept the brief and agree on the details.",
  "Make the video and send it for review.",
  "Get paid once the brand approves.",
];

const columns = [
  { title: "For brands", steps: brandSteps },
  { title: "For creators", steps: creatorSteps },
];

export function HowItWorks() {
  return (
    <section className="border-y border-line bg-sand" id="how-it-works">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="max-w-xl text-3xl font-extrabold sm:text-5xl">Good collaborations start here.</h2>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {columns.map((column) => (
            <Card className="p-6 sm:p-8" key={column.title}>
              <h3 className="text-xl font-bold">{column.title}</h3>
              <ol className="mt-6 flex flex-col gap-5">
                {column.steps.map((step, index) => (
                  <li className="flex gap-4" key={step}>
                    <span className="font-display text-2xl leading-none font-extrabold text-accent">{index + 1}</span>
                    <p className="leading-7">{step}</p>
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
        <p className="mt-10 text-lg font-semibold">Clear expectations. Fair collaboration. Transparent payments.</p>
      </div>
    </section>
  );
}
