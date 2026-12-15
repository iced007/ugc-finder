import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";

/** The Clerk token that server pages send to Convex; undefined when signed out. */
export async function convexAuthNextjsAccessToken() {
  // Marks the page as request-time, so `fetchQuery` (which uses Math.random)
  // never runs while Next is prerendering.
  await connection();
  const { getToken, sessionClaims } = await auth();
  // Clerk's Convex integration puts `aud: "convex"` on the session token itself;
  // without it the token comes from a JWT template named "convex".
  const token =
    sessionClaims?.aud === "convex"
      ? await getToken()
      : await getToken({ template: "convex" });
  return token ?? undefined;
}
