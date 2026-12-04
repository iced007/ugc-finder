"use client";

import { useStartChangeEmail } from "@convex-dev/auth/methods/email-password/react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";

import { errorMessage, Field, FormShell } from "@/components/auth/AuthForm";
import { api } from "@/convex/_generated/api";
import { signInSchema } from "@/lib/validation/auth";

/** Shown only once we know the signed-in account has no email. */
export function EmailWarning({ href }: { href: string }) {
  const account = useQuery(api.users.myEmail);

  // A Google account cannot set an email here, so there is nothing to ask.
  if (account?.email !== null || account.managedByGoogle) {
    return null;
  }

  return (
    <p
      className="border-danger bg-paper text-danger mx-auto mb-6 flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 rounded-2xl border px-4 py-1 text-sm font-semibold"
      role="status"
    >
      Set an email for protection
      <Link
        className="inline-flex min-h-11 items-center underline underline-offset-4"
        href={href}
      >
        Add email
      </Link>
    </p>
  );
}

/** Adds or changes the account's email. It applies once the link is opened. */
export function EmailSettings() {
  const account = useQuery(api.users.myEmail);
  const { startChangeEmail, pending } = useStartChangeEmail(api.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setSentTo(null);
    // The same two rules as sign-in: a valid address and a non-empty password.
    const form = signInSchema.safeParse({ email, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
      return;
    }

    const result = await startChangeEmail({
      newEmail: form.data.email,
      currentPassword: form.data.password,
    });

    if (result.success) {
      setSentTo(form.data.email);
      setPassword("");
      return;
    }

    setError(
      result.userError.error === "EMAIL_TAKEN"
        ? "That email is already used by an account."
        : errorMessage(result.userError, "Wrong password."),
    );
  }

  if (!account) {
    return null;
  }

  // Signed up with Google: no password to confirm with, so the email is locked.
  if (account.managedByGoogle) {
    return (
      <section
        className="border-line bg-card mt-6 rounded-(--radius-card) border p-6 break-words sm:p-8"
        id="account-email"
      >
        <h2 className="text-ink text-2xl font-bold tracking-tight">Email</h2>
        <p className="text-ink-soft mt-2 text-sm leading-6">
          {account.email ? (
            <>
              Your email is <strong className="text-ink">{account.email}</strong>.{" "}
            </>
          ) : null}
          Your email is managed by your Google account.
        </p>
      </section>
    );
  }

  return (
    <section
      className="border-line bg-card mt-6 space-y-4 rounded-(--radius-card) border p-6 break-words sm:p-8"
      id="account-email"
    >
      <FormShell
        description={
          account.email
            ? `Your email is ${account.email}. We use it to reset your password.`
            : "Add an email so you can reset your password."
        }
        error={error}
        heading="h2"
        onSubmit={submit}
        pending={pending}
        pendingLabel="Sending…"
        submitLabel="Send confirmation link"
        title={account.email ? "Change email" : "Add email"}
      >
        <Field
          autoComplete="email"
          disabled={pending}
          id="new-email"
          label="New email"
          onChange={(event) => setEmail(event.target.value)}
          type="email"
          value={email}
        />
        <Field
          autoComplete="current-password"
          disabled={pending}
          id="current-password"
          label="Current password"
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          value={password}
        />
      </FormShell>
      {sentTo !== null ? (
        <p className="text-ink text-sm leading-6" role="status">
          We sent a link to <strong>{sentTo}</strong>. Open it in this browser
          to confirm.
        </p>
      ) : null}
    </section>
  );
}
