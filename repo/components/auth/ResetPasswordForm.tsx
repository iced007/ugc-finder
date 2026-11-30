"use client";

import { useCompletePasswordRecovery } from "@convex-dev/auth/methods/email-password/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { errorMessage, Field, FormShell } from "@/components/auth/AuthForm";
import { api } from "@/convex/_generated/api";
import { signInSchema } from "@/lib/validation/auth";

/** Landing content for the emailed reset link, `/reset-password?code=…`. */
export function ResetPasswordForm() {
  const emailCode = useSearchParams().get("code");

  return emailCode === null ? (
    <ResetFailed />
  ) : (
    <ResetWithCode emailCode={emailCode} />
  );
}

function ResetWithCode({ emailCode }: { emailCode: string }) {
  const router = useRouter();
  const state = useCompletePasswordRecovery(api.auth, { emailCode });
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const complete = state.status === "complete";

  useEffect(() => {
    if (complete) {
      router.replace("/dashboard");
    }
  }, [complete, router]);

  if (state.status === "error") {
    return <ResetFailed />;
  }

  if (state.status !== "ready") {
    return (
      <p className="text-center text-base text-ink-soft" role="status">
        {complete ? "Password changed. Signing you in…" : "Checking the link…"}
      </p>
    );
  }

  const { completePasswordRecovery, pending } = state;

  async function submit() {
    setError(null);
    const parsed = signInSchema.shape.password.safeParse(password);

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    const result = await completePasswordRecovery({ newPassword: parsed.data });

    // A dead link also moves `state` to "error", which replaces this form.
    if (result.status !== "complete") {
      setError(errorMessage(result.userError));
    }
  }

  return (
    <FormShell
      description="Choose a new password for your account."
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Saving…"
      submitLabel="Set new password"
      title="Reset password"
    >
      <Field
        autoComplete="new-password"
        disabled={pending}
        id="password"
        label="New password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      />
    </FormShell>
  );
}

function ResetFailed() {
  return (
    <div className="space-y-3 text-center">
      <p className="text-base leading-7 text-ink" role="alert">
        This link has expired or was opened in a different browser.
      </p>
      <Link
        className="inline-flex min-h-11 items-center font-semibold text-accent-ink underline underline-offset-4"
        href="/forgot-password"
      >
        Get a new link
      </Link>
    </div>
  );
}
