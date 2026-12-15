"use client";

import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";

type FieldProps = ComponentProps<"input"> & { id: string; label: string };

export function Field({ children, label, ...input }: FieldProps) {
  return (
    <div>
      <label className="text-ink block text-sm font-medium" htmlFor={input.id}>
        {label}
        <input
          className={`mt-1.5 ${inputClass}`}
          name={input.id}
          required
          {...input}
        />
      </label>
      {children}
    </div>
  );
}

type FormShellProps = {
  title: string;
  /** Use "h2" when the page already has its own heading. */
  heading?: "h1" | "h2";
  description: string;
  children: ReactNode;
  error: string | null;
  pending: boolean;
  submitLabel: string;
  pendingLabel: string;
  onSubmit: () => Promise<void>;
};

export function FormShell(props: FormShellProps) {
  const { children, error, heading: Heading = "h1", pending } = props;

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void props.onSubmit();
      }}
    >
      <div>
        <Heading className="text-ink text-2xl font-bold tracking-tight">
          {props.title}
        </Heading>
        <p className="text-ink-soft mt-2 text-sm leading-6">
          {props.description}
        </p>
      </div>

      <div className="space-y-4">{children}</div>

      {error ? (
        <p className="text-danger text-sm font-medium" role="alert">
          {error}
        </p>
      ) : null}

      <Button className="w-full" disabled={pending} type="submit">
        {pending ? props.pendingLabel : props.submitLabel}
      </Button>
    </form>
  );
}
