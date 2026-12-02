"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";

const CONFIRM_WORD = "DELETE";

/** Deletes the caller's account after they type the confirm word. */
export function DeleteProfile() {
  const deleteMine = useMutation(api.users.deleteMine);
  const { signOut } = useAuthActions();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setError(null);
    setPending(true);

    try {
      await deleteMine();
    } catch (error) {
      setError(
        error instanceof ConvexError
          ? String(error.data)
          : "We couldn't delete your profile. Please try again.",
      );
      setPending(false);
      return;
    }

    try {
      await signOut();
    } catch (error) {
      // The session is already gone on the server.
      console.error(error);
    }

    router.push("/");
    router.refresh();
  }

  return (
    <section className="border-line bg-card mt-6 space-y-4 rounded-(--radius-card) border p-6 break-words sm:p-8">
      <h2 className="text-ink text-xl font-semibold">Delete profile</h2>
      <p className="text-ink-soft text-sm leading-6">
        This permanently deletes your account, and you will not be able to sign
        in again. You can&apos;t delete it while a paid order is in progress.
      </p>
      <Button
        className="!text-danger w-full sm:w-auto"
        onClick={() => {
          setTyped("");
          setError(null);
          ref.current?.showModal();
        }}
        variant="secondary"
      >
        Delete profile
      </Button>

      <dialog
        aria-labelledby="delete-profile-title"
        className="border-line bg-card text-ink m-auto w-[calc(100%-2rem)] max-w-md rounded-(--radius-card) border backdrop:bg-black/50"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        ref={ref}
      >
        <form
          className="space-y-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (typed === CONFIRM_WORD && !pending) void confirmDelete();
          }}
        >
          <h3 className="text-lg font-semibold" id="delete-profile-title">
            Delete your profile?
          </h3>
          <p className="text-sm leading-6">
            Your profile, sample videos and unpaid orders will be deleted.
            Finished orders, with their messages and videos, stay as a record.
            This can&apos;t be undone.
          </p>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Type {CONFIRM_WORD} to confirm</span>
            <input
              autoCapitalize="characters"
              autoComplete="off"
              className="border-line bg-paper min-h-11 w-full rounded-(--radius-control) border px-3 text-base font-normal"
              disabled={pending}
              onChange={(event) => setTyped(event.target.value)}
              value={typed}
            />
          </label>
          {error ? (
            <p className="text-danger text-sm font-medium" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <Button
              className={typed === CONFIRM_WORD ? "!text-danger" : undefined}
              disabled={pending || typed !== CONFIRM_WORD}
              type="submit"
              variant="secondary"
            >
              {pending ? "Deleting…" : "Delete permanently"}
            </Button>
            <Button
              disabled={pending}
              onClick={() => ref.current?.close()}
              variant="ghost"
            >
              Cancel
            </Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
