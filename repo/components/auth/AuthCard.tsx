"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Icon } from "@/components/auth/AuthCardFields";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { SignInFace } from "@/components/auth/SignInFace";
import { SignUpFace } from "@/components/auth/SignUpFace";

type CardFaceProps = {
  hidden: boolean;
  className?: string;
  children: ReactNode;
};

function CardFace({ hidden, className = "", children }: CardFaceProps) {
  return (
    <div
      className={`border-line bg-card flex min-h-100 flex-col justify-center rounded-(--radius-card) border px-6 py-10 shadow-(--shadow-card) [grid-area:1/1] backface-hidden transform-3d sm:px-9 ${className}`}
      inert={hidden}
    >
      <div className="translate-z-9 backface-hidden">
        <GoogleButton />
        <div className="text-ink-soft my-5 flex items-center gap-3 text-sm">
          <span className="bg-line h-px flex-1" />
          or
          <span className="bg-line h-px flex-1" />
        </div>
        {children}
      </div>
    </div>
  );
}

/** One card for /signin and /signup: the switch flips it and updates the URL. */
export function AuthCard() {
  const isSignUp = usePathname() === "/signup";
  function flip() {
    window.history.replaceState(null, "", isSignUp ? "/signin" : "/signup");
  }

  return (
    <div className="w-full max-w-110 text-center">
      <p
        aria-hidden="true"
        className="flex justify-center gap-10 font-bold uppercase"
      >
        <span>Log In</span>
        <span>Sign Up</span>
      </p>
      <button
        aria-checked={isSignUp}
        aria-label="Sign up"
        className="mx-auto mt-2 flex h-11 w-20 items-center justify-center rounded-full"
        onClick={flip}
        role="switch"
        type="button"
      >
        <span className="bg-accent relative block h-4 w-15 rounded-full">
          <span
            className={`bg-ink text-canvas absolute -top-2.5 -left-2.5 flex size-9 items-center justify-center rounded-full transition-all duration-500 motion-reduce:transition-none ${isSignUp ? "translate-x-11 -rotate-360" : "-rotate-90"}`}
          >
            {/* Drawn pointing up-right; rotation aims it at the active label. */}
            <Icon className="size-5" name="arrow" />
          </span>
        </span>
      </button>

      <div className="mt-6 perspective-[800px]">
        <div
          className={`grid transition-transform duration-600 ease-out transform-3d motion-reduce:transition-none ${isSignUp ? "rotate-y-180" : ""}`}
        >
          <CardFace hidden={isSignUp}>
            <SignInFace />
          </CardFace>
          <CardFace className="rotate-y-180" hidden={!isSignUp}>
            <SignUpFace />
          </CardFace>
        </div>
      </div>
      {isSignUp ? (
        <p className="text-ink-soft mt-6 text-sm font-medium">
          Your content deserves opportunities.
        </p>
      ) : null}
    </div>
  );
}
