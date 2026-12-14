// Public origin for canonical links, the sitemap and share images (S.1).
// The cPanel build passes only listed env vars, so production falls back to
// the live domain rather than localhost.
const fallback =
  process.env.NODE_ENV === "production"
    ? "https://jora.bd"
    : "http://localhost:3000";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? fallback).replace(
  /\/+$/,
  "",
);
