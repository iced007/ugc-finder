import path from "node:path";
import type { NextConfig } from "next";

// The repo/ folder: Next builds files from packages/backend too.
const repoRoot = path.join(__dirname, "../..");

// Hosts the pages load from (SH.1). Add a host here, in one place.
const CLERK =
  process.env.NODE_ENV === "production"
    ? "https://clerk.jora.bd"
    : "https://*.clerk.accounts.dev";
const convexHost = process.env.NEXT_PUBLIC_CONVEX_URL
  ? new URL(process.env.NEXT_PUBLIC_CONVEX_URL).host
  : "*.convex.cloud";
const CONVEX = [`https://${convexHost}`, `wss://${convexHost}`];
const R2 = "https://*.r2.cloudflarestorage.com";
const TURNSTILE = "https://challenges.cloudflare.com";
const CLERK_IMAGES = "https://img.clerk.com";
// Cloudflare Web Analytics (CF.1): the beacon script, and where it reports.
const CF_BEACON = "https://static.cloudflareinsights.com";
const CF_INSIGHTS = "https://cloudflareinsights.com";

function policy(directives: Record<string, string[]>) {
  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");
}

// Enforced: these cannot break a page.
const enforcedPolicy = policy({
  "frame-ancestors": ["'none'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
});

// Report-only until signed-in use shows no warnings (SH.1).
const reportOnlyPolicy = policy({
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'", CLERK, TURNSTILE, CF_BEACON],
  "connect-src": ["'self'", CLERK, ...CONVEX, R2, CF_INSIGHTS],
  "img-src": ["'self'", "data:", "blob:", CLERK_IMAGES, R2],
  "media-src": ["'self'", "blob:", R2],
  "frame-src": [TURNSTILE],
  "worker-src": ["'self'", "blob:"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "font-src": ["'self'"],
  "form-action": ["'self'"],
});

const securityHeaders = [
  // No includeSubDomains or preload until the Clerk subdomains are checked.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "Content-Security-Policy", value: enforcedPolicy },
  { key: "Content-Security-Policy-Report-Only", value: reportOnlyPolicy },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Self-contained build for cPanel: GitHub Actions builds it, cPanel only runs it.
  output: "standalone",
  outputFileTracingRoot: repoRoot,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Dev only. The validation worker cannot load Convex Auth's dynamically
    // imported client provider (vercel/next.js#98393). Remove once fixed.
    devValidationWorker: false,
  },
  turbopack: {
    root: repoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
