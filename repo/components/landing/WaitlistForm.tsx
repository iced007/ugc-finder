"use client";

import { useWaitlist } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { userMessage } from "@/lib/userError";

const ROLES = [
  { value: "brand", label: "I'm a brand", line: "I want creators to post for me." },
  { value: "creator", label: "I'm a creator", line: "I want to get paid to post." },
] as const;

type Role = (typeof ROLES)[number]["value"];

const emailSchema = z.email("Enter a valid email address.");

const FAILED = "Something went wrong. Please try again.";

/** `initialRole` comes from the link that opened the page (`?role=`). */
export function WaitlistForm({ initialRole }: { initialRole?: Role }) {
  const { waitlist } = useWaitlist();
  const saveRole = useMutation(api.waitlist.join);
  const [role, setRole] = useState<Role | undefined>(initialRole);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ role?: string; email?: string }>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email.trim());
    const next = {
      role: role ? undefined : "Choose brand or creator.",
      email: parsed.success ? undefined : parsed.error.issues[0]?.message,
    };
    setErrors(next);
    if (!role || !parsed.success) return;

    setPending(true);
    try {
      // Clerk first: it is the real waitlist. Both calls are safe to repeat.
      const { error } = await waitlist.join({ emailAddress: parsed.data });
      if (error) {
        setErrors({ email: error.longMessage ?? FAILED });
        return;
      }
      await saveRole({ email: parsed.data, role });
      setDone(true);
    } catch (caught) {
      setErrors({ email: userMessage(caught, FAILED) });
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <h2 className="text-2xl font-extrabold">You&apos;re on the list</h2>
        <p className="mt-2 text-ink-soft">We&apos;ll email you when your spot is ready.</p>
      </div>
    );
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={onSubmit}>
      <fieldset aria-describedby={errors.role ? "waitlist-role-error" : undefined}>
        <legend className="mb-1.5 text-sm font-medium">Who are you?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map((option) => (
            <label
              className="flex min-h-11 cursor-pointer flex-col rounded-(--radius-control) border border-field p-3 transition-colors has-checked:border-primary has-checked:bg-primary-soft has-checked:ring-1 has-checked:ring-primary has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary"
              key={option.value}
            >
              <input
                checked={role === option.value}
                className="sr-only"
                name="role"
                onChange={() => {
                  setRole(option.value);
                  setErrors((current) => ({ ...current, role: undefined }));
                }}
                type="radio"
                value={option.value}
              />
              <span className="font-semibold">{option.label}</span>
              <span className="text-sm text-ink-soft">{option.line}</span>
            </label>
          ))}
        </div>
        {errors.role ? (
          <p className="mt-1.5 text-sm text-danger" id="waitlist-role-error">
            {errors.role}
          </p>
        ) : null}
      </fieldset>
      <Field error={errors.email} label="Email">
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
      <Button loading={pending} size="lg" type="submit" variant="marigold" className="focus-visible:outline-primary!">
        Join the waitlist
      </Button>
      <p className="-mt-2 text-xs leading-relaxed text-ink-soft">
        By joining, you agree that JORA may email you about your waitlist spot, early access and
        product updates. We won&apos;t share your email with anyone else. To stop hearing from us,
        email{" "}
        <a className="font-medium underline underline-offset-2 hover:text-ink" href="mailto:hello@jora.bd">
          hello@jora.bd
        </a>
        .
      </p>
    </form>
  );
}
