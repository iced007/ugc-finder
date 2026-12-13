import { cloneElement, isValidElement, useId, type ReactElement } from "react";

export const inputClass =
  "block min-h-11 w-full rounded-(--radius-control) border border-field bg-card px-3 py-2 text-base text-ink placeholder:text-muted focus:border-accent-ink aria-invalid:border-danger disabled:cursor-not-allowed disabled:bg-neutral-soft disabled:text-muted";

type ControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  /** Set when the control already has an id; otherwise one is generated. */
  id?: string;
  className?: string;
  /** One input, select or textarea; it receives id and aria attributes. */
  children: ReactElement<ControlProps>;
};

export function Field({ label, hint, error, id, className, children }: FieldProps) {
  const generated = useId();
  const controlId = id ?? children.props.id ?? generated;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [children.props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id: controlId,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : children.props["aria-invalid"],
      })
    : children;

  return (
    <div className={className}>
      <label htmlFor={controlId} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {/* Shakes once when an error appears (motion-02.md M.7). Never keyed: a
          remount would drop focus and typed text. */}
      <div className={error ? "shake mt-1.5" : "mt-1.5"}>{control}</div>
      {error && (
        <p id={errorId} className="msg-in mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
