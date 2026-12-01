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
    description: "Show your work and get hired by brands.",
  },
  {
    role: "brand" as const,
    label: "I'm a brand",
    description: "Find creators for your next campaign.",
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
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          How will you use {APP_NAME}?
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          Choose the role that fits you. This can&apos;t be changed later.
        </p>
      </div>

      <div className="grid gap-3">
        {choices.map((choice) => (
          <button
            className="min-h-28 rounded-xl border border-line bg-paper px-5 py-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/50 disabled:cursor-not-allowed disabled:bg-line/40"
            disabled={pendingRole !== null || role !== undefined}
            key={choice.role}
            onClick={() => chooseRole(choice.role)}
            type="button"
          >
            <span className="block text-lg font-semibold text-ink">
              {pendingRole === choice.role ? "Saving…" : choice.label}
            </span>
            <span className="mt-1 block text-sm leading-6 text-ink-soft">
              {choice.description}
            </span>
          </button>
        ))}
      </div>

      {role ? (
        <p className="text-sm font-medium text-accent-ink" role="status">
          Role saved.{" "}
          <Link className="underline underline-offset-4" href={`/${role}`}>
            Continue to your dashboard
          </Link>
        </p>
      ) : null}

      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
