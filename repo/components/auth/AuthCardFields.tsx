import type { ComponentProps, ReactNode } from "react";

const ICON_PATHS = {
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20c1.5-3.5 4.5-5 8-5s6.500 1.500 8 5",
  at: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm0 0v1.500a2.500 2.500 0 0 0 5 0V12a9 9 0 1 0-4 7.500",
  lock: "M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Zm2 0V8a4 4 0 0 1 8 0v3m-4 3.500v2",
  arrow: "M7 17 17 7M9 7h8v8",
};

export function Icon(props: {
  name: keyof typeof ICON_PATHS;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      <path d={ICON_PATHS[props.name]} />
    </svg>
  );
}

type CardFieldProps = ComponentProps<"input"> & {
  id: string;
  /** Shown as the placeholder and read out by screen readers. */
  label: string;
  icon: "user" | "at" | "lock";
};

export function CardField({ children, icon, label, ...input }: CardFieldProps) {
  return (
    <div>
      <div className="relative">
        <input
          aria-label={label}
          className="h-12 w-full rounded border border-line bg-canvas pr-5 pl-14 text-base font-medium tracking-wide text-ink placeholder:text-ink-soft placeholder:transition-opacity focus:placeholder:opacity-0 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          placeholder={label}
          required
          {...input}
        />
        <Icon
          className="pointer-events-none absolute top-3 left-4.5 size-6 text-accent-ink"
          name={icon}
        />
      </div>
      {children}
    </div>
  );
}

type CardFormProps = {
  title: string;
  description?: string;
  children: ReactNode;
  error: string | null;
  pending: boolean;
  submitLabel: string;
  pendingLabel: string;
  onSubmit: () => Promise<void>;
};

export function CardForm(props: CardFormProps) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void props.onSubmit();
      }}
    >
      <h1 className="mb-8 text-2xl font-bold tracking-tight">{props.title}</h1>
      {props.description ? (
        <p className="-mt-5 mb-5 text-sm font-medium">{props.description}</p>
      ) : null}

      <div className="space-y-2 text-left">{props.children}</div>

      {props.error ? (
        <p className="mt-4 text-sm font-medium text-danger" role="alert">
          {props.error}
        </p>
      ) : null}

      <button
        className="mt-6 min-h-11 rounded bg-ink px-8 text-[13px] font-semibold tracking-widest text-canvas uppercase shadow-lg shadow-ink/20 transition-all duration-200 hover:bg-accent-ink hover:text-paper focus-visible:bg-accent-ink active:bg-accent-ink disabled:pointer-events-none disabled:opacity-60"
        disabled={props.pending}
        type="submit"
      >
        {props.pending ? props.pendingLabel : props.submitLabel}
      </button>
    </form>
  );
}
