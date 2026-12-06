import { Button } from "@/components/ui/Button";

export function CtaBand() {
  return (
    <section className="bg-primary text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-16 sm:px-8 sm:py-24 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold sm:text-5xl">Create together. Grow together.</h2>
          <p className="mt-5 text-lg leading-8 text-white/80">Bring your next product story to life with the right creator.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <Button href="/waitlist" size="lg" variant="secondary">
            Join the waitlist
          </Button>
        </div>
      </div>
    </section>
  );
}
