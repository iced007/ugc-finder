import { ConvexError } from "convex/values";

/**
 * The message a user should read: the text of a `ConvexError` thrown with a
 * string, otherwise the form's own fallback. Plain errors reach the browser as
 * "Server Error" in production, so they always show the fallback.
 */
export function userMessage(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? String(error.data)
    : fallback;
}
