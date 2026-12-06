"use client";

import { useMutation, useQuery } from "convex/react";
import { type ReactNode, useState } from "react";

import { Field, FormShell } from "@/components/auth/AuthForm";
import { api } from "@/convex/_generated/api";
import { usernameSchema } from "@/lib/validation/auth";

function UsernameForm() {
  const setUsername = useMutation(api.users.setUsername);
  const [username, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = usernameSchema.safeParse(username);
  const available = useQuery(
    api.users.isUsernameAvailable,
    check.success ? { username } : "skip",
  );

  let status = "";
  if (username !== "") {
    if (!check.success) {
      status = check.error.issues[0].message;
    } else if (available === undefined) {
      status = "Checking…";
    } else {
      status = available ? "Username available" : "Username taken";
    }
  }

  async function submit() {
    setError(null);

    if (!check.success) {
      setError(check.error.issues[0].message);
      return;
    }

    if (!available) {
      setError(
        available === false
          ? "That username is already taken."
          : "Still checking the username. Try again.",
      );
      return;
    }

    setPending(true);

    try {
      await setUsername({ username });
    } catch (error) {
      console.error(error);
      setError("We couldn't save your username. Please try again.");
      setPending(false);
    }
  }

  return (
    <FormShell
      description="Your username is your public handle."
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Saving…"
      submitLabel="Continue"
      title="Pick a username"
    >
      <Field
        autoCapitalize="none"
        autoComplete="off"
        disabled={pending}
        id="onboarding-username"
        label="Username"
        onChange={(event) => setValue(event.target.value)}
        spellCheck={false}
        value={username}
      >
        <p
          aria-live="polite"
          className={`text-sm ${status ? "mt-1.5" : ""} ${check.success && available !== false ? "text-ink-soft" : "text-danger"}`}
        >
          {status}
        </p>
      </Field>
    </FormShell>
  );
}

/** Asks for a username first when the account has none. */
export function UsernameStep({ children }: { children: ReactNode }) {
  const me = useQuery(api.users.me);

  if (me === undefined) {
    return (
      <p className="text-sm text-ink-soft" role="status">
        Loading…
      </p>
    );
  }

  return me !== null && me.username === undefined ? <UsernameForm /> : children;
}
