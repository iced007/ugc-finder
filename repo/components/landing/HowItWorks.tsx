const steps = [
  "Write a brief for your product and the content you need.",
  "Pick a creator whose style feels right for your brand.",
  "Pay securely while the platform holds the money.",
  "Approve the video and the creator is paid.",
];

export function HowItWorks() {
  return (
    <section className="border-y border-line bg-paper" id="how-it-works">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="max-w-xl text-3xl font-extrabold sm:text-5xl">A clear path from brief to approved video.</h2>
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li className="border-t-2 border-ink pt-4" key={step}>
              <span className="font-display text-5xl leading-none font-extrabold text-accent [font-stretch:125%]">
                {index + 1}
              </span>
              <p className="mt-4 max-w-[28ch] leading-7">{step}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
