"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { LogoLink } from "@/components/ui/LogoLink";
import { ErrorState } from "@/components/ui/States";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

/** Replaces the root layout when it crashes, so it brings its own html and body. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <title>{`Something went wrong | ${APP_NAME}`}</title>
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
      </body>
    </html>
  );
}
