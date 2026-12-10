import { Button } from "@/components/ui/Button";

const CARD =
  "flex flex-col items-start gap-3 rounded-(--radius-card) border border-canvas/22 bg-canvas/6 p-4 sm:p-6";

export function CtaBand() {
  return (
    <section className="bg-night text-canvas" id="start">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 className="text-center text-[30px] font-extrabold sm:text-[40px]">
          Be one of the first on <span className="text-pink-light">JORA</span>
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-center text-lg">JORA is new. Start now and help shape how it works.</p>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className={CARD}>
            <h3 className="text-xl font-bold">For brands</h3>
            <p className="mb-3">Post a brief in a few minutes. Creators who fit it can reply, and you choose who to hire.</p>
            <Button className="mt-auto" href="/signup" size="lg" variant="marigold">
              Post your first brief
            </Button>
          </div>
          <div className={CARD}>
            <h3 className="text-xl font-bold">For creators</h3>
            <p className="mb-3">Get paid to post about brands you like, on your own page.</p>
            <Button className="mt-auto" href="/signup" size="lg" variant="night-outline">
              Join as a creator
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
