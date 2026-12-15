"use client";

import { useSignUp } from "@clerk/nextjs";
import { useState } from "react";

import { CardField, CardForm } from "@/components/auth/AuthCardFields";
import {
  type ClerkFailure,
  CodeStep,
  failureText,
  useGoToDashboard,
} from "@/components/auth/CodeStep";
import { signInSchema } from "@/lib/validation/auth";

const UNFINISHED = "We couldn't finish creating your account. Please start again.";

/** The sign-up side of the card: email and password, then the emailed code. */
export function SignUpFace() {
  const { signUp, fetchStatus } = useSignUp();
  const goToDashboard = useGoToDashboard();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pending = fetchStatus === "fetching";

  const awaitingCode =
    signUp.status === "missing_requirements" &&
    signUp.unverifiedFields.includes("email_address") &&
    signUp.missingFields.length === 0;

  /** Shows Clerk's message and says whether the call failed. */
  function failed(failure: ClerkFailure | null) {
    setError(failure ? failureText(failure) : null);
    return failure !== null;
  }

  async function sendCode() {
    failed((await signUp.verifications.sendEmailCode()).error);
  }

  async function submit() {
    setError(null);
    const form = signInSchema.safeParse({ email, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
      return;
    }

    const result = await signUp.password({
      emailAddress: form.data.email,
      password: form.data.password,
    });

    if (failed(result.error)) {
      return;
    }

    // Anything else missing means the Clerk settings ask for more than we do.
    if (signUp.missingFields.length > 0) {
      setError(UNFINISHED);
      return;
    }

    await sendCode();
  }

  async function verify(code: string) {
    const result = await signUp.verifications.verifyEmailCode({ code });

    if (failed(result.error)) {
      return;
    }

    if (signUp.status !== "complete") {
      setError(UNFINISHED);
      return;
    }

    const done = await signUp.finalize({ navigate: goToDashboard });
    failed(done.error);
  }

  async function restart() {
    setError(null);
    await signUp.reset();
  }

  if (awaitingCode) {
    return (
      <CodeStep
        description={`We sent a code to ${signUp.emailAddress ?? "your email"}.`}
        error={error}
        onResend={sendCode}
        onRestart={restart}
        onSubmit={verify}
        pending={pending}
        title="Check your email"
      />
    );
  }

  return (
    <CardForm
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Creating account…"
      submitLabel="Create account"
      title="Sign Up"
    >
      <CardField
        autoComplete="email"
        disabled={pending}
        icon="at"
        id="sign-up-email"
        label="Email"
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />
      <CardField
        autoComplete="new-password"
        disabled={pending}
        icon="lock"
        id="sign-up-password"
        label="Password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      />
      {/* Clerk draws its bot check here when the app uses that mode. */}
      <div id="clerk-captcha" />
    </CardForm>
  );
}
