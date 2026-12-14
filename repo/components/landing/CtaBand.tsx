import { Button } from "@/components/ui/Button";

const CARD =
  "flex flex-col items-start gap-3 rounded-(--radius-card) border border-canvas/22 bg-canvas/6 p-4 sm:p-6";

export function CtaBand() {
  return (
    <section className="bg-night text-canvas" id="start">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="text-[30px] font-extrabold sm:text-center sm:text-[40px]">Be one of the first on JORA</h2>
        <p className="mt-3 max-w-lg text-lg sm:mx-auto sm:text-center">JORA is new. Start now and help shape how it works.</p>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className={CARD}>
            <h3 className="text-xl font-bold">For brands</h3>
            <p className="mb-3">Be first in line when briefs open. We&apos;ll email you the day it goes live.</p>
            <Button className="mt-auto" href="/waitlist?role=brand" size="lg" variant="marigold">
              Get early access as a brand
            </Button>
          </div>
          <div className={CARD}>
            <h3 className="text-xl font-bold">For creators</h3>
            <p className="mb-3">Get paid to post about brands you like, on your own page.</p>
            <Button className="mt-auto" href="/waitlist?role=creator" size="lg" variant="night-outline">
              Get early access as a creator
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
