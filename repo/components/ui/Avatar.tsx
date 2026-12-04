"use client";

import { useState } from "react";

const SIZES = {
  sm: "size-10 text-sm",
  lg: "size-24 text-3xl",
} as const;

/** Up to two initials from a name. */
function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/**
 * A round photo when `url` is given, otherwise the name's initials. Falls back
 * to the initials if the image fails, for example when a signed URL expires.
 */
export function Avatar({
  name,
  url,
  size = "sm",
}: {
  name: string;
  url?: string | null;
  size?: keyof typeof SIZES;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = url && url !== failedUrl;

  if (showImage) {
    return (
      // A short-lived signed URL, so next/image optimisation does not apply.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt={name}
        className={`${SIZES[size]} shrink-0 rounded-full object-cover`}
        onError={() => setFailedUrl(url)}
        src={url}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={`${SIZES[size]} bg-primary-soft text-primary flex shrink-0 items-center justify-center rounded-full font-bold`}
      role="img"
    >
      {initialsOf(name)}
    </span>
  );
}
