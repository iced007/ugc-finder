"use client";

import { useSignIn } from "@clerk/nextjs";
import { useEffect, useState } from "react";

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 48 48">
      <path
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        fill="#EA4335"
      />
      <path
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        fill="#4285F4"
      />
      <path
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        fill="#FBBC05"
      />
      <path
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        fill="#34A853"
      />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24">
      <path
        d="M24 12a12 12 0 1 0-13.9 11.85v-8.38H7.08V12h3.02V9.36c0-2.98 1.78-4.63 4.5-4.63 1.3 0 2.67.23 2.67.23v2.93h-1.5c-1.49 0-1.95.92-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12Z"
        fill="#1877F2"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24">
      <path
        d="M17.05 12.54c-.02-2.4 1.96-3.55 2.05-3.6-1.12-1.64-2.86-1.86-3.47-1.89-1.48-.15-2.89.87-3.64.87s-1.91-.85-3.14-.83c-1.61.02-3.1.94-3.93 2.38-1.68 2.91-.43 7.21 1.2 9.57.8 1.15 1.75 2.45 3 2.4 1.2-.05 1.66-.78 3.11-.78s1.86.78 3.13.75c1.3-.02 2.11-1.17 2.9-2.33.92-1.33 1.29-2.63 1.31-2.7-.03-.01-2.5-.96-2.52-3.84ZM14.66 5.49c.66-.8 1.11-1.92.99-3.03-.95.04-2.11.64-2.8 1.44-.61.71-1.15 1.84-1 2.93 1.06.08 2.14-.54 2.81-1.34Z"
        fill="currentColor"
      />
    </svg>
  );
}

const PROVIDERS = [
  { name: "Google", strategy: "oauth_google", Mark: GoogleMark },
  { name: "Facebook", strategy: "oauth_facebook", Mark: FacebookMark },
  { name: "Apple", strategy: "oauth_apple", Mark: AppleMark },
] as const;

/** The Google, Facebook and Apple buttons. Clerk signs in or signs up. */
export function GoogleButton() {
  const { signIn } = useSignIn();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  // Going back from the provider can restore this page with buttons disabled.
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function start(provider: (typeof PROVIDERS)[number]) {
    setFailed(null);
    setPending(true);
    const { error } = await signIn.sso({
      strategy: provider.strategy,
      redirectCallbackUrl: "/sso-callback",
      redirectUrl: "/dashboard",
    });

    if (error) {
      setFailed(provider.name);
      setPending(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {PROVIDERS.map((provider) => (
          <button
            aria-label={`Continue with ${provider.name}`}
            className="border-line bg-paper text-ink hover:border-accent disabled:bg-line/40 flex min-h-11 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed"
            disabled={pending}
            key={provider.strategy}
            onClick={() => void start(provider)}
            type="button"
          >
            <provider.Mark />
          </button>
        ))}
      </div>
      {failed ? (
        <p className="text-danger mt-2 text-sm font-medium" role="alert">
          {failed} sign-in didn&apos;t work. Try again.
        </p>
      ) : null}
    </div>
  );
}
