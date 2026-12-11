import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "ghost" | "danger" | "quiet";
type Size = "md" | "sm";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-sea text-ink hover:bg-sea-hover",
  ghost: "bg-panel text-ink hover:bg-soft shadow-card",
  danger: "bg-raspberry-ink text-white hover:bg-raspberry",
  quiet: "bg-transparent text-ink-muted hover:bg-soft hover:text-ink",
};

const SIZES: Record<Size, string> = {
  md: "h-[42px] px-[18px] text-[14px] gap-2",
  sm: "h-9 px-4 text-[13px] gap-1.5",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon, className = "", children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "default" | "danger" }>(
  function IconButton({ label, tone = "default", className = "", children, type = "button", ...rest }, ref) {
    const toneClass = tone === "danger" ? "hover:bg-raspberry-tint hover:text-raspberry-ink" : "hover:bg-soft hover:text-ink";
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={`inline-grid h-8 w-8 place-items-center rounded-full text-ink-muted transition-colors ${toneClass} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  },
);
