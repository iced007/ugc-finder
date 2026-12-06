"use client";

import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { userMessage } from "@/lib/userError";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  role: z.enum(["creator", "brand"]),
});

type Role = z.infer<typeof schema>["role"];

const ROLES: { value: Role; label: string }[] = [
  { value: "creator", label: "I'm a creator" },
  { value: "brand", label: "I'm a brand" },
];

export function WaitlistForm() {
  const join = useMutation(api.waitlist.join);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("creator");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<"joined" | "already">();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = schema.safeParse({ email: email.trim(), role });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setPending(true);
    try {
      const result = await join(parsed.data);
      setDone(result.alreadyJoined ? "already" : "joined");
    } catch (caught) {
      setError(userMessage(caught, "Something went wrong. Please try again."));
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <p className="rounded-(--radius-control) border border-line bg-card p-4 text-base text-ink" role="status">
        {done === "joined"
          ? "You're on the list. We'll email you when JORA opens."
          : "You're already on the list. We'll email you when JORA opens."}
      </p>
    );
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={onSubmit}>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium text-ink">Who are you?</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((option) => (
            <label
              key={option.value}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-(--radius-control) border px-3 text-sm font-semibold transition-colors ${
                role === option.value ? "border-primary bg-primary-soft text-ink" : "border-line bg-card text-ink-soft"
              }`}
            >
              <input
                checked={role === option.value}
                className="sr-only"
                name="role"
                onChange={() => setRole(option.value)}
                type="radio"
                value={option.value}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field error={error} label="Email">
        <input
          autoComplete="email"
          className={inputClass}
          inputMode="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          type="email"
          value={email}
        />
      </Field>
      <Button disabled={pending} size="lg" type="submit">
        {pending ? "Joining…" : "Join the waitlist"}
      </Button>
    </form>
  );
}
