export function CtaBand() {
  return (
    <section className="bg-ink text-canvas">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-16 sm:px-8 sm:py-24 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold sm:text-5xl">Ready to make something people remember?</h2>
          <p className="mt-5 text-lg leading-8 text-canvas/80">Bring your next product story to life with the right creator.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <a className="flex min-h-12 items-center justify-center rounded-full bg-accent px-7 py-3 text-[1.1875rem] font-bold text-white transition-colors hover:bg-accent-ink" href="/signup">
            I&apos;m a brand
          </a>
          <a className="flex min-h-12 items-center justify-center rounded-full border border-canvas/40 px-7 py-3 font-semibold text-canvas transition-colors hover:border-canvas" href="/signup">
            I&apos;m a creator
          </a>
        </div>
      </div>
    </section>
  );
}
