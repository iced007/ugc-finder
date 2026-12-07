"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { CardField, CardForm } from "@/components/auth/AuthCardFields";
import { codeSchema } from "@/lib/validation/auth";

export type ClerkFailure = { message: string; longMessage?: string };

export function failureText(failure: ClerkFailure) {
  return failure.longMessage ?? failure.message;
}

/** Clerk's `finalize` callback: on to the dashboard once the session exists. */
export function useGoToDashboard() {
  const router = useRouter();

  return ({ decorateUrl }: { decorateUrl: (url: string) => string }) => {
    const url = decorateUrl("/dashboard");

    if (url.startsWith("http")) {
      window.location.href = url;
    } else {
      router.push(url);
    }
  };
}

type CodeStepProps = {
  title: string;
  description: string;
  /** A failure from Clerk; `null` when there is none. */
  error: string | null;
  pending: boolean;
  onSubmit: (code: string) => Promise<void>;
  /** Left out when there is nothing to send again, as with an authenticator. */
  onResend?: () => Promise<void>;
  onRestart: () => Promise<void>;
  /** Backup codes hold letters, so they need the full keyboard. */
  letters?: boolean;
};

export const linkClass =
  "text-accent-ink hover:text-ink min-h-11 w-full text-sm font-medium underline underline-offset-4 transition-colors disabled:opacity-60";

/** The code entry shared by sign-up and sign-in. */
export function CodeStep(props: CodeStepProps) {
  const [code, setCode] = useState("");
  const id = useId();
  const [invalid, setInvalid] = useState<string | null>(null);

  async function submit() {
    const parsed = codeSchema.safeParse(code);
    setInvalid(parsed.success ? null : parsed.error.issues[0].message);

    if (parsed.success) {
      await props.onSubmit(parsed.data);
    }
  }

  return (
    <>
      <CardForm
        description={props.description}
        error={invalid ?? props.error}
        onSubmit={submit}
        pending={props.pending}
        pendingLabel="Checking…"
        submitLabel="Continue"
        title={props.title}
      >
        <CardField
          autoComplete="one-time-code"
          disabled={props.pending}
          icon="lock"
          id={id}
          inputMode={props.letters ? "text" : "numeric"}
          label="Code"
          onChange={(event) => setCode(event.target.value)}
          value={code}
        />
      </CardForm>
      <div className="mt-2">
        {props.onResend ? (
          <button
            className={linkClass}
            disabled={props.pending}
            onClick={() => void props.onResend?.()}
            type="button"
          >
            Send a new code
          </button>
        ) : null}
        <button
          className={linkClass}
          disabled={props.pending}
          onClick={() => void props.onRestart()}
          type="button"
        >
          Start again
        </button>
      </div>
    </>
  );
}
