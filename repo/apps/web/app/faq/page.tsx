import type { Metadata } from "next";
import { FAQ_INTRO, FAQ_SECTIONS } from "@/components/landing/faqContent";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about hiring creators and getting hired on JORA, where anyone can hire anyone.",
  alternates: { canonical: "/faq" },
};

const sectionId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export default function FaqPage() {
  return (
    <div className="flex min-h-svh flex-col bg-canvas text-ink">
      <Header />

      <main className="flex-1">
        {/* Rickshaw: the page's one loud moment. */}
        <section className="bg-night text-canvas [&_:focus-visible]:outline-marigold">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-14 pb-12 sm:px-8 sm:pt-20 sm:pb-16 md:grid-cols-12 md:items-end md:gap-12">
            <div className="md:col-span-7">
              <h1 className="text-[2.25rem] leading-none font-extrabold tracking-[-0.03em] sm:text-[3.5rem]">
                Anyone can hire <span className="text-pink-light">anyone.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-canvas/78">
                A shop, a tutor, a wedding planner or a global brand. Here is how hiring a creator, and getting hired,
                works on JORA.
              </p>
            </div>
            <nav aria-label="FAQ sections" className="md:col-span-5">
              <ul className="border-b border-canvas/16">
                {FAQ_SECTIONS.map((section) => (
                  <li key={section.title} className="border-t border-canvas/16">
                    <a
                      className="flex min-h-12 items-center gap-3 px-1 font-medium transition-colors duration-(--duration-base) ease-(--ease-soft) [@media(hover:hover)]:hover:bg-canvas/8"
                      href={`#${sectionId(section.title)}`}
                    >
                      <span className="flex-1">{section.title}</span>
                      <span className="text-sm text-canvas/60 tabular-nums">
                        {section.items.length} <span className="sr-only">questions</span>
                      </span>
                      <svg
                        aria-hidden="true"
                        className="size-4 text-canvas/60"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 5v14m-6-6 6 6 6-6" />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>

        {/* Kantha: calm reading. */}
        <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
          {FAQ_INTRO ? (
            <div className="mb-10 rounded-(--radius-card) border border-line bg-card p-5 text-lg leading-relaxed">
              {FAQ_INTRO}
            </div>
          ) : null}

          <div className="space-y-14 sm:space-y-20">
            {FAQ_SECTIONS.map((section) => (
              <section
                key={section.title}
                aria-labelledby={`${sectionId(section.title)}-title`}
                className="grid scroll-mt-6 gap-5 md:grid-cols-12 md:gap-10"
                id={sectionId(section.title)}
              >
                <div className="md:col-span-4">
                  <div className="md:sticky md:top-8">
                    <h2 className="text-2xl leading-tight font-bold sm:text-[1.875rem]" id={`${sectionId(section.title)}-title`}>
                      {section.title}
                    </h2>
                    <p className="mt-2 text-sm font-medium text-ink-soft">{section.items.length} questions</p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-(--radius-card) border border-line bg-card md:col-span-8">
                  {section.items.map((item) => (
                    <details key={item.question} className="group border-b border-line last:border-b-0">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 px-4 py-4 transition-colors duration-(--duration-base) ease-(--ease-soft) sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden [@media(hover:hover)]:hover:bg-canvas">
                        <span className="flex-1 font-semibold leading-snug group-open:text-primary">
                          {item.question}
                        </span>
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary group-open:bg-primary group-open:text-white motion-safe:transition-colors motion-safe:duration-(--duration-base)"
                        >
                          <svg
                            className="size-4 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-soft)"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2.25"
                            viewBox="0 0 24 24"
                          >
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </span>
                      </summary>
                      <div className="space-y-3 px-4 pb-5 leading-relaxed text-ink-soft sm:px-6 sm:pb-6 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
                        {item.answer}
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        {/* Closing band, as on the landing page. */}
        <section className="bg-sand">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 px-5 py-14 sm:px-8 sm:py-20">
            <div>
              <h2 className="text-[1.875rem] leading-tight font-extrabold sm:text-[2.5rem]">Hire someone, or get hired.</h2>
              <p className="mt-3 max-w-lg text-lg text-ink-soft">It starts with a profile. It takes a few minutes.</p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button arrow href="/signup" size="lg" variant="primary">
                Post a brief
              </Button>
              <Button href="/signup" size="lg" variant="secondary">
                Join as a creator
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
