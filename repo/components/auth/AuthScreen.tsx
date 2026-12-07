import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/ui/Logo";

/** The full page behind /signin and /signup. */
export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <main className="bg-canvas text-ink flex flex-1 flex-col items-center justify-center gap-8 overflow-x-hidden px-4 py-16">
      <Link className="inline-flex min-h-11 items-center" href="/">
        <Logo className="h-10 w-auto" />
      </Link>
      {children}
    </main>
  );
}
