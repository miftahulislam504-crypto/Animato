import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-gradient-to-r from-brand to-[#8257f5] text-white hover:brightness-110",
  secondary: "border border-black bg-white text-black hover:bg-black hover:text-white disabled:hover:bg-white disabled:hover:text-black",
  ghost: "text-neutral-600 hover:text-black",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-6 text-base",
  sm: "h-9 px-4 text-sm",
};

/** Class names for anything that should look like a button, such as a Link. */
export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string): string {
  return cn(
    "inline-flex items-center justify-center rounded-xl font-medium transition-colors duration-200",
    "active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
    variants[variant],
    sizes[size],
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
