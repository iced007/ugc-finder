import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

/** Shown while data loads. The spinner rests under reduced motion; the label always shows. */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center text-sm text-ink-soft">
      <span
        aria-hidden="true"
        className="size-6 rounded-full border-2 border-line border-t-primary motion-safe:animate-spin"
      />
      {label}
    </div>
  );
}

/**
 * Still placeholder rows while a list loads (motion-02.md M.6). No shimmer:
 * the Live pill is the only repeating motion in the app.
 */
export function SkeletonList({ rows = 3, label = "Loading…" }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="space-y-3.5">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="border-line bg-card rounded-(--radius-card) border p-4">
          <div className="bg-line/60 h-4 w-2/3 rounded-full" />
          <div className="bg-line/60 mt-2 h-3 w-1/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}

type EmptyStateProps = {
  title: string;
  text?: string;
  /** The clear next step, usually a `Button`. */
  action?: ReactNode;
};

/** Shown when a list or section has nothing in it yet. */
export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-(--radius-card) border border-dashed border-line bg-card px-4 py-10 text-center sm:px-6">
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {text && <p className="max-w-prose text-sm text-ink-soft">{text}</p>}
      {action && <div className="mt-3 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

type ErrorStateProps = {
  text: string;
  /** Shows a "Try again" button that calls this. */
  onRetry?: () => void;
};

/** A readable failure message. Never pass a raw error message as `text`. */
export function ErrorState({ text, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-(--radius-card) border border-danger-soft bg-card px-4 py-6 text-center sm:px-6"
    >
      <p className="max-w-prose text-sm text-danger">{text}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
