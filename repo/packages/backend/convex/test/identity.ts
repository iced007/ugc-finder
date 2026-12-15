import type { TestConvex } from "convex-test";

import type { Id } from "../_generated/dataModel";
import type schema from "../schema";

/** A convex-test client signed in as `userId`, the way Clerk would sign it in. */
export async function asUser<T extends TestConvex<typeof schema>>(
  t: T,
  userId: Id<"users">,
): Promise<ReturnType<T["withIdentity"]>> {
  const clerkId = `test_${userId}`;
  await t.run((ctx) => ctx.db.patch("users", userId, { clerkId }));
  return t.withIdentity({ subject: clerkId }) as ReturnType<T["withIdentity"]>;
}
