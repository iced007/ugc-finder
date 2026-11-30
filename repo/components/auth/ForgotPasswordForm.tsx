"use client";

import { useStartPasswordRecovery } from "@convex-dev/auth/methods/email-password/react";
import { useState } from "react";

import { errorMessage, Field, FormShell } from "@/components/auth/AuthForm";
import { api } from "@/convex/_generated/api";
import { emailSchema } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const { startPasswordRecovery, pending } = useStartPasswordRecovery(api.auth);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit() {
    setError(null);
    const parsed = emailSchema.safeParse(email);

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    const result = await startPasswordRecovery({ email: parsed.data });

    // An unknown address looks like a sent one, so the page does not reveal
    // who has an account. Real failures are still shown.
    if (result.success || result.userError.error === "EMAIL_NOT_FOUND") {
      setSent(true);
      return;
    }

    setError(errorMessage(result.userError));
  }

  return (
    <div className="space-y-5">
      {sent ? (
        <p className="text-base leading-7 text-ink" role="status">
          If an account uses that email, we sent a reset link. It works for 10
          minutes, in this browser.
        </p>
      ) : (
        <FormShell
          description="Enter your email to get a reset link."
          error={error}
          onSubmit={submit}
          pending={pending}
          pendingLabel="Sending…"
          submitLabel="Send reset link"
          title="Forgot password"
        >
          <Field
            autoComplete="username"
            disabled={pending}
            id="email"
            label="Email"
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            value={email}
          />
        </FormShell>
      )}
      <p className="text-center text-sm leading-6 text-ink-soft">
        Old username account with no email? Contact support.
      </p>
    </div>
  );
}
