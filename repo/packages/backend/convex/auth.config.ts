import type { AuthConfig } from "convex/server";

export default {
  providers: [
    // Clerk sessions: the only sign-in Convex trusts.
    { domain: process.env.CLERK_JWT_ISSUER_DOMAIN!, applicationID: "convex" },
  ],
} satisfies AuthConfig;
