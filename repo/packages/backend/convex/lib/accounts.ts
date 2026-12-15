import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** Removes a user's sign-in: their Clerk user is deleted. */
export async function deleteSignIn(ctx: MutationCtx, userId: Id<"users">) {
  const clerkId = (await ctx.db.get("users", userId))?.clerkId;

  if (clerkId !== undefined) {
    await ctx.scheduler.runAfter(0, internal.clerkApi.deleteUser, { clerkId });
  }
}

/** What to show in place of the name of a user who has no profile. */
export async function missingName(ctx: QueryCtx, userId: Id<"users">) {
  return (await ctx.db.get("users", userId)) === null ? "Deleted account" : "";
}
