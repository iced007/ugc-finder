import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="bg-night text-canvas flex flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
      <Link className="mb-8 inline-flex min-h-11 items-center px-1" href="/">
        <Logo className="h-10 w-auto" tone="dark" />
      </Link>
      <div className="border-canvas/22 bg-canvas/6 w-full max-w-md rounded-(--radius-card) border p-6 sm:p-8">
        <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
        <p className="mt-3">
          The link may be old or mistyped. Start again from the home page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button href="/" size="lg" variant="marigold">
            Go to the home page
          </Button>
          <Button href="/creators" size="lg" variant="night-outline">
            Find creators
          </Button>
        </div>
      </div>
    </main>
  );
}
