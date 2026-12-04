import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Self-contained build for cPanel: GitHub Actions builds it, cPanel only runs it.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Dev only. The validation worker cannot load Convex Auth's dynamically
    // imported client provider (vercel/next.js#98393). Remove once fixed.
    devValidationWorker: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
