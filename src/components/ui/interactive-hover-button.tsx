import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { hasThaiNode } from "@/lib/text";

/**
 * Magic UI interactive hover button, restyled for the VW launcher.
 * Idle: solid primary. Hover: the dark fill wipes in from the left and the
 * label turns primary. Only transform/colour animate.
 */
export function InteractiveHoverButton({
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-[2px] border border-primary bg-primary px-6 text-primary-foreground",
        "transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-ring",
        "disabled:pointer-events-none disabled:border-foreground/12 disabled:bg-foreground/8 disabled:text-foreground/35",
        hasThaiNode(children) && "th-tight",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="absolute inset-0 origin-left scale-x-0 bg-foreground transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none"
      />
      <span className="relative flex items-center justify-center gap-3 transition-colors duration-300 group-hover:text-background motion-reduce:transition-none">
        {children}
      </span>
    </button>
  );
}
