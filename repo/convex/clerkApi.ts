import { v } from "convex/values";

import { internalAction } from "./_generated/server";

/** Deletes a user at Clerk after their JORA account is deleted. */
export const deleteUser = internalAction({
  args: { clerkId: v.string() },
  returns: v.null(),
  handler: async (_ctx, { clerkId }) => {
    const secret = process.env.CLERK_SECRET_KEY;
    if (!secret) {
      throw new Error("CLERK_SECRET_KEY is not set.");
    }

    const response = await fetch(
      `https://api.clerk.com/v1/users/${encodeURIComponent(clerkId)}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${secret}` } },
    );
    // 404: already gone, which is what we wanted.
    if (!response.ok && response.status !== 404) {
      throw new Error(`Clerk user delete failed with ${response.status}.`);
    }
    return null;
  },
});
