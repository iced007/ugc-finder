import { components } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/**
 * Signs a user out everywhere and frees their email, username and Google
 * account. The password component has no delete, so its hash stays, but nothing
 * can reach it once the email and username are gone.
 */
export async function deleteSignIn(ctx: MutationCtx, userId: Id<"users">) {
  const sessions = await ctx.runQuery(components.auth.public.listSessions, {
    userId,
  });
  await ctx.runMutation(components.auth.public.revokeSessions, {
    sessionIds: sessions.map(({ sessionId }) => sessionId),
  });
  await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, {
    userId,
  });
  await ctx.runMutation(components.authUsername.public.deleteUsername, {
    userId,
  });
  await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
}

/** What to show in place of the name of a user who has no profile. */
export async function missingName(ctx: QueryCtx, userId: Id<"users">) {
  return (await ctx.db.get("users", userId)) === null ? "Deleted account" : "";
}
