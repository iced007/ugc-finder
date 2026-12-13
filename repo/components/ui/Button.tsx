import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Tick } from "@/components/ui/SuccessMessage";
import { SwapText } from "@/components/ui/SwapText";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "marigold" | "night-outline";
type Size = "md" | "lg";

// Motion rules: docs/v2/brand.md (Shape, spacing and depth). `hover:` only
// applies on devices that can hover, and `motion-safe:` keeps everything still
// under reduced motion.
const BASE =
  "group/btn relative inline-flex items-center justify-center gap-2 rounded-(--radius-control) px-4 text-base font-semibold transition-[color,background-color,border-color,box-shadow,translate,scale] duration-(--duration-base) ease-soft";

const LIFT =
  "hover:shadow-lift motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98] active:shadow-none active:duration-[80ms]";

const VARIANTS: Record<Variant, string> = {
  primary: `bg-primary text-white hover:bg-primary/90 ${LIFT}`,
  secondary: `border border-ink-soft bg-card text-ink hover:border-ink ${LIFT}`,
  ghost: "text-ink hover:bg-primary-soft",
  danger: `bg-danger text-white hover:bg-danger/90 ${LIFT}`,
  // For `night` grounds only.
  marigold: `bg-marigold text-ink hover:bg-marigold/90 focus-visible:outline-marigold ${LIFT}`,
  "night-outline": `border border-canvas text-canvas hover:bg-canvas/10 focus-visible:outline-marigold ${LIFT}`,
};

// The two variants that act as a call to action, so may carry the arrow.
const ARROW_VARIANTS: Variant[] = ["primary", "marigold"];

const SIZES: Record<Size, string> = {
  md: "min-h-11",
  lg: "min-h-12 px-5",
};

const DISABLED = "cursor-not-allowed border-transparent bg-neutral-soft text-muted hover:bg-neutral-soft";

type CommonProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  /** Primary calls to action that go somewhere new; never a form submit. */
  arrow?: boolean;
  children: ReactNode;
};

type LinkButtonProps = CommonProps &
  Omit<ComponentProps<typeof Link>, "className" | "children"> & { href: ComponentProps<typeof Link>["href"] };

type NativeButtonProps = CommonProps &
  Omit<ComponentProps<"button">, "className" | "children"> & {
    href?: undefined;
    /** Shows a spinner, keeps the width and blocks a second press. */
    loading?: boolean;
    /** After a save: a green "Saved" layer covers the button for 1.5s, then fades. */
    saved?: boolean;
  };

export type ButtonProps = LinkButtonProps | NativeButtonProps;

export function buttonClass({
  variant = "primary",
  size = "md",
  disabled = false,
  className,
}: { variant?: Variant; size?: Size; disabled?: boolean; className?: string } = {}) {
  return [BASE, SIZES[size], disabled ? DISABLED : VARIANTS[variant], className].filter(Boolean).join(" ");
}

// Arrow swap in three beats, timed so the label and arrows keep their 8px gap
// on every frame: the old arrow slips away (quick), the label glides 24px
// (glide, 70ms in), the new arrow follows (glide, 110ms in). The transition on
// each state is the one that plays when entering it.
const SWAP_LABEL =
  "inline-flex items-center gap-2 transition-[translate] duration-(--duration-glide) ease-soft delay-70 motion-safe:group-hover/btn:translate-x-6 motion-safe:group-focus-visible/btn:translate-x-6";
const ARROW = "absolute top-1/2 w-4 -translate-y-1/2 text-center leading-none transition-[translate,opacity]";
const ARROW_OUT =
  "right-0 duration-(--duration-glide) ease-soft delay-110 motion-safe:group-hover/btn:translate-x-4 motion-safe:group-hover/btn:opacity-0 motion-safe:group-hover/btn:duration-(--duration-quick) motion-safe:group-hover/btn:ease-quick motion-safe:group-hover/btn:delay-0 motion-safe:group-focus-visible/btn:translate-x-4 motion-safe:group-focus-visible/btn:opacity-0 motion-safe:group-focus-visible/btn:duration-(--duration-quick) motion-safe:group-focus-visible/btn:ease-quick motion-safe:group-focus-visible/btn:delay-0";
const ARROW_IN =
  "left-0 -translate-x-4 opacity-0 duration-(--duration-quick) ease-quick motion-safe:group-hover/btn:translate-x-0 motion-safe:group-hover/btn:opacity-100 motion-safe:group-hover/btn:duration-(--duration-glide) motion-safe:group-hover/btn:ease-soft motion-safe:group-hover/btn:delay-110 motion-safe:group-focus-visible/btn:translate-x-0 motion-safe:group-focus-visible/btn:opacity-100 motion-safe:group-focus-visible/btn:duration-(--duration-glide) motion-safe:group-focus-visible/btn:ease-soft motion-safe:group-focus-visible/btn:delay-110";

function Label({ arrow, loading, children: label }: { arrow: boolean; loading: boolean; children: ReactNode }) {
  // A plain text label rises into place when it changes (motion-02.md M.9).
  const children = typeof label === "string" ? <SwapText text={label} /> : label;
  if (!arrow && !loading) return children;
  return (
    <>
      <span className={loading ? "invisible inline-flex items-center gap-2" : "relative inline-flex items-center pr-6"}>
        {arrow && !loading ? (
          <>
            <span aria-hidden="true" className={`${ARROW} ${ARROW_IN}`}>
              →
            </span>
            <span className={SWAP_LABEL}>{children}</span>
            <span aria-hidden="true" className={`${ARROW} ${ARROW_OUT}`}>
              →
            </span>
          </>
        ) : (
          children
        )}
      </span>
      {loading && (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
          <span className="size-[18px] animate-spin rounded-full border-2 border-current border-r-transparent" />
        </span>
      )}
    </>
  );
}

export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant, size, className, arrow = false, children, ...rest } = props;
    const withArrow = arrow && ARROW_VARIANTS.includes(variant ?? "primary");
    return (
      <Link {...rest} className={buttonClass({ variant, size, className: [withArrow && "overflow-hidden", className].filter(Boolean).join(" ") })}>
        <Label arrow={withArrow} loading={false}>
          {children}
        </Label>
      </Link>
    );
  }
  const {
    variant,
    size,
    className,
    arrow = false,
    loading = false,
    saved = false,
    children,
    type = "button",
    disabled,
    ...rest
  } = props;
  const withArrow = arrow && !loading && ARROW_VARIANTS.includes(variant ?? "primary");
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({
        variant,
        size,
        disabled: disabled && !loading,
        className: [withArrow && "overflow-hidden", loading && "pointer-events-none", className].filter(Boolean).join(" "),
      })}
    >
      <Label arrow={withArrow} loading={loading}>
        {children}
      </Label>
      {saved && (
        <span
          aria-hidden="true"
          className="bg-success pointer-events-none absolute inset-0 flex animate-[saved-flash_1500ms_ease-out_both] items-center justify-center gap-1.5 rounded-[inherit] text-white"
        >
          <Tick className="size-[18px]" />
          Saved
        </span>
      )}
    </button>
  );
}
