import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-(--radius-control) px-4 text-base font-semibold transition-colors";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary/90",
  secondary: "border border-line bg-card text-ink hover:border-ink",
  ghost: "text-ink hover:bg-primary-soft",
};

const SIZES: Record<Size, string> = {
  md: "min-h-11",
  lg: "min-h-12 px-5",
};

const DISABLED = "cursor-not-allowed border-transparent bg-neutral-soft text-muted hover:bg-neutral-soft";

type CommonProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
};

type LinkButtonProps = CommonProps &
  Omit<ComponentProps<typeof Link>, "className" | "children"> & { href: ComponentProps<typeof Link>["href"] };

type NativeButtonProps = CommonProps &
  Omit<ComponentProps<"button">, "className" | "children"> & { href?: undefined };

export type ButtonProps = LinkButtonProps | NativeButtonProps;

export function buttonClass({
  variant = "primary",
  size = "md",
  disabled = false,
  className,
}: { variant?: Variant; size?: Size; disabled?: boolean; className?: string } = {}) {
  return [BASE, SIZES[size], disabled ? DISABLED : VARIANTS[variant], className].filter(Boolean).join(" ");
}

export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant, size, className, children, ...rest } = props;
    return (
      <Link {...rest} className={buttonClass({ variant, size, className })}>
        {children}
      </Link>
    );
  }
  const { variant, size, className, children, type = "button", disabled, ...rest } = props;
  return (
    <button {...rest} type={type} disabled={disabled} className={buttonClass({ variant, size, disabled, className })}>
      {children}
    </button>
  );
}
