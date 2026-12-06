import {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
} from "@/lib/convexAuth";

const protectedPaths = ["/dashboard", "/onboarding", "/brand", "/creator", "/admin"];
// Sign-up is closed: these pages send everyone to the waitlist instead.
const closedAuthPaths = ["/signin", "/signup", "/forgot-password", "/reset-password", "/validate-email"];

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export default convexAuthNextjsProxy(async (request, ctx) => {
  const pathname = request.nextUrl.pathname;

  if (closedAuthPaths.some((path) => matchesPath(pathname, path))) {
    return nextjsProxyRedirect(request, "/waitlist");
  }

  const isAuthenticated = await ctx.isAuthenticated();

  if (!isAuthenticated && protectedPaths.some((path) => matchesPath(pathname, path))) {
    return nextjsProxyRedirect(request, "/waitlist");
  }
});

export const config = {
  matcher: ["/((?!auth(?:/|$)|_next/static|_next/image|favicon.ico).*)"],
};
