import { Suspense } from "react";

import { ConfirmEmailChange } from "@/components/account/ConfirmEmailChange";
import { LogoLink } from "@/components/ui/LogoLink";

export default function ConfirmEmailChangePage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <LogoLink />
        {/* useSearchParams reads the link's code, which is only known per request. */}
        <Suspense>
          <ConfirmEmailChange />
        </Suspense>
      </section>
    </main>
  );
}
