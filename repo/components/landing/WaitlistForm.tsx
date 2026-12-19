"use client";

import { useWaitlist } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { WAITLIST_FREE_ORDERS } from "@/convex/lib/config";
import { userMessage } from "@/lib/userError";

const ROLES = [
  { value: "brand", label: "I want to hire", line: "Brands, shops and individuals." },
  { value: "creator", label: "I'm a creator", line: "I want to get paid to post." },
] as const;

type Role = (typeof ROLES)[number]["value"];

// Waitlist perks by role (owner decision, 2026-12-19). Never show the fee's size.
const PERKS: Record<Role, string[]> = {
  creator: [
    `No JORA fee on your first ${WAITLIST_FREE_ORDERS} orders.`,
    "Get your handle before we open to everyone.",
    "Be among the first creators people see on JORA.",
  ],
  brand: [
    `No JORA fee on your first ${WAITLIST_FREE_ORDERS} orders.`,
    "We\u2019ll help you with your first order, from the brief to the post.",
  ],
};

const NEXT_STEP: Record<Role, string> = {
  creator: "We\u2019ll email you from hello@jora.bd before we open so you can claim your handle.",
  brand: "We\u2019ll email you from hello@jora.bd before we open to plan your first order.",
};

function Perks({ role }: { role: Role }) {
  return (
    <div className="text-sm motion-safe:animate-[rise-in_240ms_var(--ease-soft)_both]" key={role}>
      <p className="font-semibold">As a thank you for joining early:</p>
      <ul className="mt-1.5 grid list-disc gap-1 pl-5 text-ink-soft">
        {PERKS[role].map((perk) => (
          <li key={perk}>{perk}</li>
        ))}
      </ul>
    </div>
  );
}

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
  // Button-to-progress: the Join button fills in steps while the two calls run.
  const [progress, setProgress] = useState(0);
  // Pill glide: one highlight slides to the chosen role card.
  const groupRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; glide: boolean } | null>(null);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group || !role) return;
    const place = (glide: boolean) => {
      const card = group.querySelector<HTMLElement>(`[data-role="${role}"]`);
      if (!card) return;
      setPill((current) => ({
        x: card.offsetLeft,
        y: card.offsetTop,
        w: card.offsetWidth,
        h: card.offsetHeight,
        // No glide on the first show or on a resize: it just appears in place.
        glide: glide && current !== null,
      }));
    };
    place(true);
    const observer = new ResizeObserver(() => place(false));
    observer.observe(group);
    return () => observer.disconnect();
  }, [role]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email.trim());
    const next = {
      role: role ? undefined : "Choose one to continue.",
      email: parsed.success ? undefined : parsed.error.issues[0]?.message,
    };
    setErrors(next);
    if (!role || !parsed.success) return;

    setPending(true);
    setProgress(0.45);
    try {
      // Clerk first: it is the real waitlist. Both calls are safe to repeat.
      const { error } = await waitlist.join({ emailAddress: parsed.data });
      if (error) {
        setErrors({ email: error.longMessage ?? FAILED });
        setProgress(0);
        return;
      }
      setProgress(0.85);
      await saveRole({ email: parsed.data, role });
      setProgress(1);
      // Let the fill finish before the form gives way to the message.
      await new Promise((resolve) => setTimeout(resolve, 250));
      setDone(true);
    } catch (caught) {
      setErrors({ email: userMessage(caught, FAILED) });
      setProgress(0);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div className="motion-safe:animate-[rise-in_240ms_var(--ease-soft)_both]" role="status">
        <h2 className="text-2xl font-extrabold">You&apos;re on the list.</h2>
        {role ? (
          <>
            <div className="mt-4">
              <Perks role={role} />
            </div>
            <p className="mt-4 text-ink-soft">{NEXT_STEP[role]}</p>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <form className="grid gap-5" noValidate onSubmit={onSubmit}>
      <fieldset aria-describedby={errors.role ? "waitlist-role-error" : undefined}>
        <legend className="mb-1.5 text-sm font-medium">Who are you?</legend>
        <div className="relative grid gap-2 sm:grid-cols-2" ref={groupRef}>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 left-0 rounded-(--radius-control) bg-primary-soft ring-2 ring-primary ring-inset ${
              pill?.glide ? "transition-transform duration-[380ms] ease-soft motion-reduce:transition-none" : ""
            }`}
            style={
              pill && role
                ? { width: pill.w, height: pill.h, transform: `translate(${pill.x}px, ${pill.y}px)` }
                : { display: "none" }
            }
          />
          {ROLES.map((option) => (
            <label
              className="relative flex min-h-11 cursor-pointer flex-col rounded-(--radius-control) border border-field p-3 transition-colors has-checked:border-transparent has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary"
              data-role={option.value}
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
        {role ? (
          <div className="mt-4">
            <Perks role={role} />
          </div>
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
      <div className="relative grid">
        <Button loading={pending} size="lg" type="submit" variant="marigold" className="focus-visible:outline-primary!">
          Join the waitlist
        </Button>
        {/* Button-to-progress: a darker fill sweeps across the button. Hidden under reduced motion. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-(--radius-control) motion-reduce:hidden"
        >
          <span
            className={`absolute inset-0 origin-left bg-ink/15 ${progress > 0 ? "transition-transform duration-700 ease-soft" : ""}`}
            style={{ transform: `scaleX(${progress})` }}
          />
        </span>
      </div>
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
