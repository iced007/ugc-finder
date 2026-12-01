"use client";

import { useCompleteChangeEmail } from "@convex-dev/auth/methods/email-password/react";
import { useConvexAuth, useMutation } from "convex/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { api } from "@/convex/_generated/api";

const FAILED = "This link has expired or was opened in a different browser.";

type OutcomeProps = { message: string; href?: string; linkLabel?: string };

function Outcome({
  message,
  href = "/dashboard",
  linkLabel = "Go to dashboard",
}: OutcomeProps) {
  return (
    <div className="space-y-3 text-center">
      <p className="text-ink text-base leading-7" role="status">
        {message}
      </p>
      <Link
        className="text-accent-ink inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        href={href}
      >
        {linkLabel}
      </Link>
    </div>
  );
}

function Checking() {
  return (
    <p className="text-ink-soft text-center text-base" role="status">
      Checking the link…
    </p>
  );
}

function ConfirmWithCode({ emailCode }: { emailCode: string }) {
  const state = useCompleteChangeEmail(api.auth, { emailCode });
  const syncMyEmail = useMutation(api.users.syncMyEmail);
  const complete = state.status === "complete";

  useEffect(() => {
    if (complete) {
      void syncMyEmail();
    }
  }, [complete, syncMyEmail]);

  if (state.status === "loading") {
    return <Checking />;
  }

  if (state.status === "complete") {
    return <Outcome message="Your email is saved." />;
  }

  switch (state.userError.error) {
    case "WRONG_USER":
      return (
        <Outcome message="This link is for another account. Sign in to that account, then open the link again." />
      );
    case "EMAIL_TAKEN":
      return <Outcome message="That email is already used by an account." />;
    default:
      return <Outcome message={FAILED} />;
  }
}

/** Landing page for the link sent when a user adds or changes their email. */
export function ConfirmEmailChange() {
  const emailCode = useSearchParams().get("code");
  const { isAuthenticated, isLoading } = useConvexAuth();

  if (emailCode === null) {
    return <Outcome message={FAILED} />;
  }

  if (isLoading) {
    return <Checking />;
  }

  // Confirming needs the session that asked for the change.
  if (!isAuthenticated) {
    return (
      <Outcome
        href="/signin"
        linkLabel="Sign in"
        message="Sign in first, then open the link from your email again."
      />
    );
  }

  return <ConfirmWithCode emailCode={emailCode} />;
}
