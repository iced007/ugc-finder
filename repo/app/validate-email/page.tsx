import { Suspense } from "react";

import { ValidateEmail } from "@/components/auth/ValidateEmail";
import { APP_NAME } from "@/lib/config";

export default function ValidateEmailPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <p className="mb-8 text-center text-lg font-bold tracking-tight text-ink">
          {APP_NAME}
        </p>
        {/* useSearchParams reads the link's code, which is only known per request. */}
        <Suspense>
          <ValidateEmail />
        </Suspense>
      </section>
    </main>
  );
}
