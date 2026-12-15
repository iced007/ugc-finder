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
import { ResetPassword } from "@/components/auth/ResetPassword";
import { signInSchema } from "@/lib/validation/auth";

const UNSUPPORTED =
  "This account needs a sign-in step we can't show here. Reset your password or contact support.";

/** The sign-in side of the card: password, any second step, or a reset. */
export function SignInFace() {
  const { signIn, fetchStatus } = useSignIn();
  const goToDashboard = useGoToDashboard();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [useBackup, setUseBackup] = useState(false);
  const pending = fetchStatus === "fetching";

  const secondStep =
    signIn.status === "needs_client_trust" ||
    signIn.status === "needs_second_factor";

  const has = (strategy: string) =>
    signIn.supportedSecondFactors.some((f) => f.strategy === strategy);

  /** The factor asked for first: authenticator, then email, then SMS. */
  function method() {
    if (useBackup) return "backup_code";
    if (has("totp")) return "totp";
    if (has("email_code")) return "email_code";
    if (has("phone_code")) return "phone_code";
    return has("backup_code") ? "backup_code" : null;
  }

  function failed(failure: ClerkFailure | null) {
    setError(failure ? failureText(failure) : null);
    return failure !== null;
  }

  async function sendCode() {
    if (method() === "email_code") {
      failed((await signIn.mfa.sendEmailCode()).error);
    } else if (method() === "phone_code") {
      failed((await signIn.mfa.sendPhoneCode()).error);
    }
  }

  async function finish() {
    failed((await signIn.finalize({ navigate: goToDashboard })).error);
  }

  async function startSecondStep() {
    setResetting(false);

    if (method() === null) {
      setError(UNSUPPORTED);
      return;
    }

    await sendCode();
  }

  async function submit() {
    setError(null);
    const form = signInSchema.safeParse({ email, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
      return;
    }

    const result = await signIn.password({
      emailAddress: form.data.email,
      password: form.data.password,
    });

    if (failed(result.error)) {
      return;
    }

    // `signIn` is updated in place, so read the new status from it.
    const status: string = signIn.status;

    if (status === "complete") {
      await finish();
    } else if (
      status === "needs_client_trust" ||
      status === "needs_second_factor"
    ) {
      await startSecondStep();
    } else if (status === "needs_new_password") {
      setResetting(true);
    } else {
      setError(UNSUPPORTED);
    }
  }

  async function verify(code: string) {
    const current = method();
    const result =
      current === "totp"
        ? await signIn.mfa.verifyTOTP({ code })
        : current === "phone_code"
          ? await signIn.mfa.verifyPhoneCode({ code })
          : current === "backup_code"
            ? await signIn.mfa.verifyBackupCode({ code })
            : await signIn.mfa.verifyEmailCode({ code });

    if (failed(result.error)) {
      return;
    }

    if (signIn.status === "complete") {
      await finish();
    } else {
      setError(UNSUPPORTED);
    }
  }

  async function restart() {
    setError(null);
    setPassword("");
    setUseBackup(false);
    await signIn.reset();
  }

  if (secondStep && method() !== null) {
    const current = method();
    const sendable = current === "email_code" || current === "phone_code";

    return (
      <>
        <CodeStep
          description={
            current === "totp"
              ? "Enter the code from your authenticator app."
              : current === "backup_code"
                ? "Enter one of your backup codes."
                : "Enter the code we sent you."
          }
          error={error}
          key={current}
          letters={current === "backup_code"}
          onResend={sendable ? sendCode : undefined}
          onRestart={restart}
          onSubmit={verify}
          pending={pending}
          title="One more step"
        />
        {has("backup_code") && !useBackup ? (
          <button
            className={linkClass}
            onClick={() => setUseBackup(true)}
            type="button"
          >
            Use a backup code
          </button>
        ) : null}
      </>
    );
  }

  if (resetting) {
    return (
      <ResetPassword
        initialEmail={email}
        onBack={() => setResetting(false)}
        onSecondStep={startSecondStep}
      />
    );
  }

  return (
    <CardForm
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Signing in…"
      submitLabel="Sign in"
      title="Log In"
    >
      <CardField
        autoComplete="username"
        disabled={pending}
        icon="at"
        id="sign-in-email"
        label="Email"
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />
      <CardField
        autoComplete="current-password"
        disabled={pending}
        icon="lock"
        id="sign-in-password"
        label="Password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      >
        <div className="text-center">
          <button
            className="hover:text-accent-ink min-h-11 text-sm font-medium transition-colors"
            onClick={() => {
              setError(null);
              setResetting(true);
            }}
            type="button"
          >
            Forgot your password?
          </button>
        </div>
      </CardField>
    </CardForm>
  );
}
