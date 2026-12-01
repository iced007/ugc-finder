"use client";

import {
  useSignInWithEmailPassword,
  useSignUpWithEmailPassword,
} from "@convex-dev/auth/methods/email-password/react";
import { useSignInWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentProps, type ReactNode, useState } from "react";

import { CardField, CardForm, Icon } from "@/components/auth/AuthCardFields";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { GoogleCallback } from "@/components/auth/GoogleCallback";
import { api } from "@/convex/_generated/api";
import {
  type PendingSignUp,
  pendingSignUpSchema,
  signInSchema,
  signUpSchema,
  usernameSchema,
  usernameSignInSchema,
} from "@/lib/validation/auth";

// localStorage, not sessionStorage: the emailed link usually opens a new tab.
const PENDING_SIGN_UP_KEY = "pendingSignUp";

export function readPendingSignUp(): PendingSignUp | null {
  try {
    const stored = window.localStorage.getItem(PENDING_SIGN_UP_KEY);
    const parsed = pendingSignUpSchema.safeParse(JSON.parse(stored ?? "null"));
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

export function storePendingSignUp(pending: PendingSignUp | null) {
  try {
    if (pending === null) {
      window.localStorage.removeItem(PENDING_SIGN_UP_KEY);
    } else {
      window.localStorage.setItem(PENDING_SIGN_UP_KEY, JSON.stringify(pending));
    }
  } catch {
    // Storage is blocked: sign-up still works, without the saved username.
  }
}

type UserError = {
  error: string;
  minimumLength?: number;
  maximumLength?: number;
  retryAfterMs?: number;
};

export function errorMessage(userError: UserError, wrongCredentials?: string) {
  switch (userError.error) {
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "EMAIL_TAKEN":
      return "An account with that email already exists. Sign in instead.";
    case "USERNAME_TAKEN":
      return "That username is already taken.";
    case "USERNAME_TOO_SHORT":
      return userError.minimumLength
        ? `Username must be at least ${userError.minimumLength} characters.`
        : "Username is too short.";
    case "USERNAME_TOO_LONG":
      return userError.maximumLength
        ? `Username must be at most ${userError.maximumLength} characters.`
        : "Username is too long.";
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Username can't start or end with whitespace.";
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "Username contains characters that aren't allowed.";
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return wrongCredentials ?? "Something went wrong. Please try again.";
    case "PASSWORD_TOO_SHORT":
      return userError.minimumLength
        ? `Password must be at least ${userError.minimumLength} characters.`
        : "Password is too short.";
    case "PASSWORD_TOO_LONG":
      return userError.maximumLength
        ? `Password must be at most ${userError.maximumLength} characters.`
        : "Password is too long.";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Password can't start or end with whitespace.";
    case "PASSWORD_TOO_COMMON":
      return "Choose a less common password.";
    case "RATE_LIMITED":
      return userError.retryAfterMs
        ? `Too many attempts. Try again in ${Math.ceil(userError.retryAfterMs / 1000)} seconds.`
        : "Too many attempts. Please try again shortly.";
    default:
      return "Something went wrong. Please try again.";
  }
}

type FieldProps = ComponentProps<"input"> & { id: string; label: string };

export function Field({ children, label, ...input }: FieldProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-ink" htmlFor={input.id}>
        {label}
        <input
          className="mt-1.5 min-h-11 w-full rounded-lg border border-line bg-paper px-3 text-base text-ink transition outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:bg-line/40"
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
        <Heading className="text-2xl font-bold tracking-tight text-ink">
          {props.title}
        </Heading>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          {props.description}
        </p>
      </div>

      <div className="space-y-4">{children}</div>

      {error ? (
        <p className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <button
        className="min-h-11 w-full rounded-full bg-ink px-5 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-ink/85 disabled:cursor-not-allowed disabled:bg-ink/40"
        disabled={pending}
        type="submit"
      >
        {pending ? props.pendingLabel : props.submitLabel}
      </button>
    </form>
  );
}

function SignUpForm() {
  const { signUp, pending } = useSignUpWithEmailPassword(api.auth);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const usernameCheck = usernameSchema.safeParse(username);
  const available = useQuery(
    api.users.isUsernameAvailable,
    usernameCheck.success ? { username } : "skip",
  );

  let usernameStatus = "";
  if (username !== "") {
    if (!usernameCheck.success) {
      usernameStatus = usernameCheck.error.issues[0].message;
    } else if (available === undefined) {
      usernameStatus = "Checking…";
    } else {
      usernameStatus = available ? "Username available" : "Username taken";
    }
  }

  async function submit() {
    setError(null);
    const form = signUpSchema.safeParse({ username, email, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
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

    const result = await signUp({ email: form.data.email, password });

    if (result.success) {
      storePendingSignUp({ username, email: form.data.email });
      setSentTo(form.data.email);
      return;
    }

    setError(errorMessage(result.userError));
  }

  if (sentTo !== null) {
    return (
      <p className="text-base leading-7" role="status">
        Check your inbox: we sent a link to{" "}
        <strong className="break-all">{sentTo}</strong>. Open it in this
        browser.
      </p>
    );
  }

  return (
    <CardForm
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Creating account…"
      submitLabel="Create account"
      title="Sign Up"
    >
      <CardField
        autoCapitalize="none"
        autoComplete="off"
        disabled={pending}
        icon="user"
        id="sign-up-username"
        label="Username"
        onChange={(event) => setUsername(event.target.value)}
        spellCheck={false}
        value={username}
      >
        <p
          aria-live="polite"
          className={`text-sm ${usernameStatus ? "mt-1.5" : ""} ${usernameCheck.success && available !== false ? "text-ink-soft" : "text-danger"}`}
        >
          {usernameStatus}
        </p>
      </CardField>
      <CardField
        autoComplete="username"
        disabled={pending}
        icon="at"
        id="sign-up-email"
        label="Email"
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />
      <CardField
        autoComplete="new-password"
        disabled={pending}
        icon="lock"
        id="sign-up-password"
        label="Password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      />
    </CardForm>
  );
}

function ForgotPasswordLink() {
  return (
    <Link
      className="inline-flex min-h-11 items-center text-sm font-medium transition-colors hover:text-accent-ink"
      href="/forgot-password"
    >
      Forgot your password?
    </Link>
  );
}

function EmailSignInForm() {
  const router = useRouter();
  const { signIn, pending } = useSignInWithEmailPassword(api.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const form = signInSchema.safeParse({ email, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
      return;
    }

    const result = await signIn(form.data);

    if (result.status === "complete") {
      router.push("/dashboard");
      return;
    }

    // Sign-in reports an unconfirmed address the same way as an unknown one.
    const unconfirmed =
      result.userError.error === "USER_NOT_FOUND" &&
      readPendingSignUp()?.email === form.data.email;

    setError(
      unconfirmed
        ? "Confirm your email first: check your inbox."
        : errorMessage(result.userError, "Wrong email or password."),
    );
  }

  return (
    <CardForm
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Signing in…"
      submitLabel="Sign in"
      title="Log In"
    >
      <CardField
        autoComplete="username"
        disabled={pending}
        icon="at"
        id="sign-in-email"
        label="Email"
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />
      <CardField
        autoComplete="current-password"
        disabled={pending}
        icon="lock"
        id="sign-in-password"
        label="Password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      >
        <div className="text-center">
          <ForgotPasswordLink />
        </div>
      </CardField>
    </CardForm>
  );
}

/** For accounts created before email sign-up. */
function UsernameSignInForm() {
  const router = useRouter();
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const form = usernameSignInSchema.safeParse({ username, password });

    if (!form.success) {
      setError(form.error.issues[0].message);
      return;
    }

    const result = await signIn(form.data);

    if (result.status === "complete") {
      router.push("/dashboard");
      return;
    }

    setError(errorMessage(result.userError, "Wrong username or password."));
  }

  return (
    <CardForm
      description="Sign in with the username of your older account."
      error={error}
      onSubmit={submit}
      pending={pending}
      pendingLabel="Signing in…"
      submitLabel="Sign in"
      title="Log In"
    >
      <CardField
        autoCapitalize="none"
        autoComplete="username"
        disabled={pending}
        icon="user"
        id="sign-in-username"
        label="Username"
        onChange={(event) => setUsername(event.target.value)}
        spellCheck={false}
        value={username}
      />
      <CardField
        autoComplete="current-password"
        disabled={pending}
        icon="lock"
        id="sign-in-password"
        label="Password"
        onChange={(event) => setPassword(event.target.value)}
        type="password"
        value={password}
      >
        <div className="text-center">
          <ForgotPasswordLink />
        </div>
      </CardField>
    </CardForm>
  );
}

function SignInForm() {
  const [byUsername, setByUsername] = useState(false);

  return (
    <>
      {byUsername ? <UsernameSignInForm /> : <EmailSignInForm />}
      <button
        className="mt-2 min-h-11 w-full text-sm font-medium underline underline-offset-4 transition-colors hover:text-accent-ink"
        onClick={() => setByUsername(!byUsername)}
        type="button"
      >
        {byUsername ? "Sign in with email" : "Signed up with a username?"}
      </button>
    </>
  );
}

type CardFaceProps = {
  hidden: boolean;
  className?: string;
  children: ReactNode;
};

function CardFace({ hidden, className = "", children }: CardFaceProps) {
  return (
    <div
      className={`flex min-h-100 flex-col justify-center rounded-md border border-line bg-paper px-6 py-10 [grid-area:1/1] backface-hidden transform-3d sm:px-9 ${className}`}
      inert={hidden}
    >
      <div className="translate-z-9 backface-hidden">
        <GoogleButton />
        <div className="my-5 flex items-center gap-3 text-sm text-ink-soft">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
        {children}
      </div>
    </div>
  );
}

/** One card for /signin and /signup: the switch flips it and updates the URL. */
export function AuthForm() {
  const isSignUp = usePathname() === "/signup";
  // Flipping the card changes the URL; the callback must not remount with it.
  const [onSignInPage] = useState(!isSignUp);

  function flip() {
    window.history.replaceState(null, "", isSignUp ? "/signin" : "/signup");
  }

  return (
    <div className="w-full max-w-110 text-center">
      {onSignInPage ? <GoogleCallback /> : null}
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
        <span className="relative block h-4 w-15 rounded-full bg-accent">
          <span
            className={`absolute -top-2.5 -left-2.5 flex size-9 items-center justify-center rounded-full bg-ink text-canvas transition-all duration-500 ${isSignUp ? "translate-x-11 -rotate-360" : "-rotate-90"}`}
          >
            {/* Drawn pointing up-right; rotation aims it at the active label. */}
            <Icon className="size-5" name="arrow" />
          </span>
        </span>
      </button>

      <div className="mt-6 perspective-[800px]">
        <div
          className={`grid transition-transform duration-600 ease-out transform-3d ${isSignUp ? "rotate-y-180" : ""}`}
        >
          <CardFace hidden={isSignUp}>
            <SignInForm />
          </CardFace>
          <CardFace className="rotate-y-180" hidden={!isSignUp}>
            <SignUpForm />
          </CardFace>
        </div>
      </div>
    </div>
  );
}
