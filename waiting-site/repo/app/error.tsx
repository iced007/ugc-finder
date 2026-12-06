"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { LogoLink } from "@/components/ui/LogoLink";
import { ErrorState } from "@/components/ui/States";

/** Shown when a page crashes. Logs the error; never shows its message. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center sm:px-8">
      <LogoLink />
      <h1 className="mb-6 text-2xl font-bold">Something went wrong</h1>
      <div className="w-full max-w-md">
        <ErrorState text="We couldn't load this page. Try again, or go back to the home page." onRetry={reset} />
      </div>
      <Button href="/" variant="ghost" className="mt-4">
        Go to the home page
      </Button>
    </main>
  );
}
