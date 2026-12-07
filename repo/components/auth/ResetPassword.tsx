"use client";

import { useSignIn } from "@clerk/nextjs";
import { useState } from "react";

import { CardField, CardForm } from "@/components/auth/AuthCardFields";
import {
  type ClerkFailure,
  CodeStep,
  failureText,
  linkClass,
  useGoToDashboard,
} from "@/components/auth/CodeStep";
import { emailSchema } from "@/lib/validation/auth";

type ResetPasswordProps = {
  initialEmail: string;
  onBack: () => void;
  /** The account also needs a second step after the new password. */
  onSecondStep: () => Promise<void>;
};

/** Forgot password: email, then the emailed code, then a new password. */
export function ResetPassword(props: ResetPasswordProps) {
  const { signIn, fetchStatus } = useSignIn();
  const goToDashboard = useGoToDashboard();
  const [email, setEmail] = useState(props.initialEmail);
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = fetchStatus === "fetching";

  function failed(failure: ClerkFailure | null) {
    setError(failure ? failureText(failure) : null);
    return failure !== null;
  }

  async function sendCode() {
    const result = await signIn.resetPasswordEmailCode.sendCode();

    if (!failed(result.error)) {
      setSent(true);
    }
  }

  async function submitEmail() {
    const parsed = emailSchema.safeParse(email);

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    const result = await signIn.create({ identifier: parsed.data });

    if (!failed(result.error)) {
      await sendCode();
    }
  }

  async function verify(code: string) {
    failed((await signIn.resetPasswordEmailCode.verifyCode({ code })).error);
  }

  async function submitPassword() {
    if (password === "") {
      setError("Enter a new password.");
      return;
    }

    const result = await signIn.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    });

    if (failed(result.error)) {
      return;
    }

    if (signIn.status === "complete") {
      failed((await signIn.finalize({ navigate: goToDashboard })).error);
    } else {
      await props.onSecondStep();
    }
  }

  async function back() {
    await signIn.reset();
    props.onBack();
  }

  if (signIn.status === "needs_new_password") {
    return (
      <>
        <CardForm
          error={error}
          onSubmit={submitPassword}
          pending={pending}
          pendingLabel="Saving…"
          submitLabel="Save password"
          title="New password"
        >
          <CardField
            autoComplete="new-password"
            disabled={pending}
            icon="lock"
            id="reset-password"
            label="New password"
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
          />
        </CardForm>
        <button className={linkClass} onClick={() => void back()} type="button">
          Back to sign in
        </button>
      </>
    );
  }

  if (sent) {
    return (
      <CodeStep
        description={`We sent a code to ${email}.`}
        error={error}
        onResend={sendCode}
        onRestart={back}
        onSubmit={verify}
        pending={pending}
        title="Check your email"
      />
    );
  }

  return (
    <>
      <CardForm
        description="We will email you a code."
        error={error}
        onSubmit={submitEmail}
        pending={pending}
        pendingLabel="Sending…"
        submitLabel="Send code"
        title="Reset password"
      >
        <CardField
          autoComplete="email"
          disabled={pending}
          icon="at"
          id="reset-email"
          label="Email"
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          value={email}
        />
      </CardForm>
      <button className={linkClass} onClick={() => void back()} type="button">
        Back to sign in
      </button>
    </>
  );
}
