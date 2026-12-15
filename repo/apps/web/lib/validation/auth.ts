import { z } from "zod";

import { USERNAME_MAX_CHARS, USERNAME_MIN_CHARS } from "@/convex/lib/config";

export const usernameSchema = z
  .string()
  .min(USERNAME_MIN_CHARS, `Use at least ${USERNAME_MIN_CHARS} characters.`)
  .max(USERNAME_MAX_CHARS, `Use ${USERNAME_MAX_CHARS} characters or fewer.`)
  .regex(/^[A-Za-z0-9_]*$/, "Use only letters, digits or _.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

const passwordSchema = z.string().min(1, "Enter your password.");

export const signUpSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

// Old username-only accounts: no charset rule here, so none are locked out.
export const usernameSignInSchema = z.object({
  username: z.string().min(1, "Enter your username."),
  password: passwordSchema,
});

/** The unconfirmed sign-up kept in this browser. */
export const pendingSignUpSchema = z.object({
  username: usernameSchema,
  email: z.string(),
});

export type PendingSignUp = z.infer<typeof pendingSignUpSchema>;

/** An emailed or authenticator code. Clerk checks the value itself. */
export const codeSchema = z.string().trim().min(1, "Enter the code.");
