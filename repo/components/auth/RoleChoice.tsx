"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/convex/_generated/api";
import { APP_NAME } from "@/lib/config";

const choices = [
  {
    role: "creator" as const,
    label: "I'm a creator",
    description: "Your content deserves opportunities.",
  },
  {
    role: "brand" as const,
    label: "I'm a brand",
    description: "Find the right creators for your next campaign.",
  },
];

export function RoleChoice() {
  const role = useQuery(api.users.me)?.role;
  const setRole = useMutation(api.users.setRole);
  const [pendingRole, setPendingRole] = useState<"creator" | "brand" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  // A full page load: the client router can still hold the earlier redirect
  // from /dashboard to this page. This also covers a role that was already set.
  useEffect(() => {
    if (role) {
      window.location.replace(`/${role}`);
    }
  }, [role]);

  async function chooseRole(role: "creator" | "brand") {
    setError(null);
    setPendingRole(role);

    try {
      await setRole({ role });
    } catch (error) {
      console.error(error);
      setError("We couldn't save your role. Please try again.");
      setPendingRole(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-ink text-2xl font-bold tracking-tight">
          How will you use {APP_NAME}?
        </h1>
        <p className="text-ink-soft mt-2 text-sm leading-6">
          Choose the role that fits you. This can&apos;t be changed later.
        </p>
      </div>

      <div className="grid gap-3">
        {choices.map((choice) => (
          <button
            className={`hover:border-ink min-h-28 w-full rounded-(--radius-card) border px-5 py-4 text-left transition-colors disabled:cursor-not-allowed ${(pendingRole ?? role) === choice.role ? "border-primary bg-primary-soft" : "border-line bg-card"}`}
            disabled={pendingRole !== null || role !== undefined}
            key={choice.role}
            onClick={() => chooseRole(choice.role)}
            type="button"
          >
            <span className="text-ink block text-lg font-semibold">
              {pendingRole === choice.role ? "Saving…" : choice.label}
            </span>
            <span className="text-ink-soft mt-1 block text-sm leading-6">
              {choice.description}
            </span>
          </button>
        ))}
      </div>

      {role ? (
        <p className="text-accent-ink text-sm font-medium" role="status">
          Role saved.{" "}
          <Link className="underline underline-offset-4" href={`/${role}`}>
            Continue to your dashboard
          </Link>
        </p>
      ) : null}

      {error ? (
        <p className="text-danger text-sm font-medium" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
