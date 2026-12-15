import path from "node:path";
import type { NextConfig } from "next";

// The repo/ folder: Next builds files from packages/backend too.
const repoRoot = path.join(__dirname, "../..");

const nextConfig: NextConfig = {
  /* config options here */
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
