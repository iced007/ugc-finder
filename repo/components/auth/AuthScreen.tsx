import Link from "next/link";

import { AuthForm } from "@/components/auth/AuthForm";
import { APP_NAME } from "@/lib/config";

/** The full page behind /signin and /signup. */
export function AuthScreen() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-x-hidden bg-canvas px-4 py-20 text-ink">
      <Link
        className="absolute top-4 right-4 inline-flex min-h-11 items-center text-lg font-bold text-ink sm:top-6 sm:right-8"
        href="/"
      >
        {APP_NAME}
      </Link>
      <AuthForm />
    </main>
  );
}
