import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const protectedPaths = ["/dashboard", "/onboarding", "/brand", "/creator", "/admin"];
const authPaths = ["/signin", "/signup"];

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export default clerkMiddleware(async (auth, request) => {
  const { isAuthenticated } = await auth();
  const pathname = request.nextUrl.pathname;

  if (!isAuthenticated && protectedPaths.some((path) => matchesPath(pathname, path))) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  const isExpired = request.nextUrl.searchParams.has("expired");

  if (isAuthenticated && !isExpired && authPaths.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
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
