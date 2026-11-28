import { placeholderCreators } from "@/lib/placeholder-creators";

import { VideoFrame } from "./CreatorCards";

export function Hero() {
  const [first, second, third] = placeholderCreators;

  return (
    <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.15fr_1fr] lg:py-28">
      <div>
        <h1 className="text-[2.75rem] font-extrabold sm:text-6xl lg:text-[4.25rem] [font-stretch:120%]">
          Get a UGC video for your product, from ৳5,000.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-ink-soft sm:text-xl">
          Brands pay safely for creator-made content, and creators get paid for work they are proud to make.
        </p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <a className="flex min-h-12 items-center justify-center rounded-full bg-ink px-7 py-3 font-semibold text-canvas transition-colors hover:bg-ink/85" href="/signup">
            I&apos;m a brand
          </a>
          <a className="flex min-h-12 items-center justify-center rounded-full border border-ink/30 px-7 py-3 font-semibold text-ink transition-colors hover:border-ink" href="/signup">
            I&apos;m a creator
          </a>
        </div>
      </div>
      <div aria-hidden="true" className="relative mx-auto flex w-full max-w-xs items-start sm:max-w-md justify-center gap-3 sm:gap-4">
        <VideoFrame className="mt-10 w-1/2 sm:w-1/3" creator={first} stickerDelay={300} />
        <VideoFrame className="w-1/2 sm:w-1/3" creator={second} stickerDelay={450} />
        <VideoFrame className="mt-20 hidden w-1/3 sm:block" creator={third} stickerDelay={600} />
      </div>
    </section>
  );
}
