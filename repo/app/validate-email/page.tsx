import { Suspense } from "react";

import { ValidateEmail } from "@/components/auth/ValidateEmail";
import { LogoLink } from "@/components/ui/LogoLink";

export default function ValidateEmailPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <LogoLink />
        {/* useSearchParams reads the link's code, which is only known per request. */}
        <Suspense>
          <ValidateEmail />
        </Suspense>
      </section>
    </main>
  );
}
