import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export function Header() {
  return (
    <header className="border-b border-line bg-canvas">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 sm:px-8">
        <Link className="mr-auto inline-flex min-h-11 items-center gap-2 px-2 font-display text-xl font-extrabold [font-stretch:120%]" href="/">
          <span aria-hidden="true" className="size-3 rounded-full bg-accent" />
          {APP_NAME}
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-5 text-sm font-medium text-ink-soft">
          <Link className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-ink" href="/#how-it-works">
            How it works
          </Link>
          <Link className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-ink" href="/#creators">
            Creators
          </Link>
        </nav>
        <a
          className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4"
          href="/signin"
        >
          Sign in
        </a>
      </div>
    </header>
  );
}
