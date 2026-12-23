import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { hasThaiNode } from "@/lib/text";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[2px] text-[11px] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-150 outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-35 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_srgb,var(--primary)_88%,var(--foreground))] active:bg-[color-mix(in_srgb,var(--primary)_78%,var(--foreground))]",
        outline:
          "border border-foreground/14 bg-transparent text-foreground/75 hover:border-foreground/35 hover:text-foreground",
      },
      size: {
        sm: "h-7 px-2.5 text-[11px] tracking-[0.12em]",
        md: "h-9 px-3.5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

function Button({
  className,
  variant,
  size,
  children,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      className={cn(buttonVariants({ variant, size, className }), hasThaiNode(children) && "th-tight")}
      {...props}
    >
      {children}
    </button>
  );
}

export { Button };
