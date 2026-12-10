import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getAuthUserId } from "./auth";

export const ROLES = ["creator", "brand", "admin"] as const;

export type Role = (typeof ROLES)[number];

type AuthContext = QueryCtx | MutationCtx;

export async function requireUser(ctx: AuthContext) {
  const userId = await getAuthUserId(ctx);

  if (userId === null) {
    throw new ConvexError("You must be signed in to do that.");
  }

  const user = await ctx.db.get("users", userId);

  if (user === null) {
    throw new Error("Signed-in user was not found.");
  }

  return user;
}

export async function requireRole(ctx: AuthContext, allowed: readonly Role[]) {
  const user = await requireUser(ctx);

  if (user.role === undefined) {
    throw new ConvexError("Choose a role before doing that.");
  }

  if (!allowed.includes(user.role)) {
    throw new ConvexError("You do not have permission to do that.");
  }

  return user;
}
