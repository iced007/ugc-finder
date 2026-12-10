import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// This is the waiting-list site: sign-in, the dashboards and the creator
// directory are closed to everyone, signed in or not.
const closedPaths = [
  "/signin",
  "/signup",
  "/sso-callback",
  "/dashboard",
  "/onboarding",
  "/brand",
  "/creator",
  "/creators",
  "/admin",
];

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export default clerkMiddleware((auth, request) => {
  const pathname = request.nextUrl.pathname;

  if (closedPaths.some((path) => matchesPath(pathname, path))) {
    return NextResponse.redirect(new URL("/waitlist", request.url));
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Always run for Clerk-specific frontend API routes
    "/__clerk/(.*)",
  ],
};
