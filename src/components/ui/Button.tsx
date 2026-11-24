import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/utils";
import { Spinner } from "./Spinner";
import { Tooltip } from "./Tooltip";

type Variant = "primary" | "secondary" | "danger" | "danger-outline" | "ghost";
type Size = "sm" | "md" | "icon";

const variantClasses: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "border bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
  danger: "bg-destructive text-white hover:bg-destructive/90",
  "danger-outline":
    "border border-destructive/40 bg-transparent text-destructive hover:border-destructive/60 hover:bg-destructive/10",
  ghost: "text-foreground hover:bg-accent hover:text-accent-foreground",
};

const sizeClasses: Record<Size, string> = {
  icon: "h-8 w-8 shrink-0 p-0",
  sm: "px-2.5 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
};

/** Class của nút, dùng được cho cả thẻ <a> / <Link> cần trông giống nút. */
export function buttonClassName({
  variant = "primary",
  size = "md",
}: { variant?: Variant; size?: Size } = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variantClasses[variant],
    sizeClasses[size],
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  title,
  ...props
}: ButtonProps) {
  const button = (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonClassName({ variant, size }), className)}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
  return title ? <Tooltip content={title}>{button}</Tooltip> : button;
}
