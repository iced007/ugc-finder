import { placeholderCreators, type PlaceholderCreator } from "@/lib/placeholder-creators";

const taka = new Intl.NumberFormat("en-BD");

type VideoFrameProps = {
  creator: PlaceholderCreator;
  className?: string;
  stickerDelay?: number;
};

export function VideoFrame({ creator, className = "", stickerDelay = 0 }: VideoFrameProps) {
  return (
    <div
      className={`relative aspect-[9/16] overflow-hidden rounded-[28px] border border-ink/15 bg-[linear-gradient(170deg,#4a5010_0%,#313607_70%)] text-canvas ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-[30%] text-center font-display text-[5.5rem] leading-none font-extrabold text-canvas/15 [font-stretch:125%]"
      >
        {creator.name.charAt(0)}
      </span>
      <span
        className="absolute top-4 right-3 rotate-6 animate-sticker rounded-lg bg-accent px-2.5 py-1 font-display text-[1.1875rem] leading-tight font-bold text-white [font-stretch:110%]"
        style={{ animationDelay: `${stickerDelay}ms` }}
      >
        ৳{taka.format(creator.price)}
      </span>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink to-transparent px-4 pt-10 pb-4">
        <p className="font-display text-lg leading-tight font-bold [font-stretch:105%]">{creator.name}</p>
        <p className="text-sm text-canvas/75">{creator.category}</p>
      </div>
    </div>
  );
}

export function CreatorCards() {
  return (
    <section id="creators">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="max-w-xl text-3xl font-extrabold sm:text-5xl">Find a creator for your next story.</h2>
          <p className="max-w-sm text-ink-soft">Browse styles and starting rates from creators across Bangladesh.</p>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-6">
          {placeholderCreators.map((creator) => (
            <li key={creator.name}>
              <VideoFrame creator={creator} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
