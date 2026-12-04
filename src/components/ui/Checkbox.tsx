"use client";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/utils";
export function Checkbox({
  checked,
  onCheckedChange,
  className,
  id,
  disabled,
  variant = "default",
  "aria-label": ariaLabel,
}: {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  className?: string;
  id?: string;
  disabled?: boolean;
  variant?: "default" | "setting";
  "aria-label"?: string;
}) {
  return (
    <CheckboxPrimitive.Root
      id={id}
      disabled={disabled}
      aria-label={ariaLabel}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange?.(value === true)}
      className={cn(
        "peer shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "setting"
          ? "size-[18px] rounded border border-zinc-400 bg-white text-zinc-950 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:border-zinc-300"
          : "h-4 w-4 rounded-sm border border-input bg-background focus-visible:ring-ring data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        className,
      )}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        <Check className="h-3.5 w-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
