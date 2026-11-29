"use client";

import { useCompleteSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { useConvexAuth, useMutation } from "convex/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  readPendingSignUp,
  storePendingSignUp,
} from "@/components/auth/AuthForm";
import { api } from "@/convex/_generated/api";

/** Landing content for the emailed sign-up link, `/validate-email?code=…`. */
export function ValidateEmail() {
  const emailCode = useSearchParams().get("code");

  return emailCode === null ? (
    <ValidationFailed />
  ) : (
    <ValidateCode emailCode={emailCode} />
  );
}

function ValidateCode({ emailCode }: { emailCode: string }) {
  const router = useRouter();
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode });
  const { isAuthenticated } = useConvexAuth();
  const setUsername = useMutation(api.users.setUsername);
  const finishing = useRef(false);
  const complete = state.status === "complete";

  useEffect(() => {
    // The mutation needs the Convex client to hold the new session first.
    if (!complete || !isAuthenticated || finishing.current) {
      return;
    }

    finishing.current = true;

    async function finish() {
      const pending = readPendingSignUp();

      if (pending !== null) {
        try {
          await setUsername({ username: pending.username });
        } catch (error) {
          // The account is signed in, so a failed save must not strand it.
          console.error("Saving the username failed:", error);
        }
        storePendingSignUp(null);
      }

      router.replace("/dashboard");
    }

    void finish();
  }, [complete, isAuthenticated, router, setUsername]);

  if (state.status === "error") {
    return <ValidationFailed />;
  }

  return (
    <p className="text-center text-base text-ink-soft" role="status">
      Confirming your email…
    </p>
  );
}

function ValidationFailed() {
  return (
    <div className="space-y-3 text-center">
      <p className="text-base leading-7 text-ink" role="alert">
        This link has expired or was opened in a different browser. Sign up
        again from this browser.
      </p>
      <Link
        className="inline-flex min-h-11 items-center font-semibold text-accent-ink underline underline-offset-4"
        href="/signup"
      >
        Sign up again
      </Link>
    </div>
  );
}
