import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { APP_NAME } from "@/lib/config";

export default function ResetPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <p className="mb-8 text-center text-lg font-bold tracking-tight text-ink">
          {APP_NAME}
        </p>
        {/* useSearchParams reads the link's code, which is only known per request. */}
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </section>
    </main>
  );
}
