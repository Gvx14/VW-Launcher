import type { ElementType, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { hasThaiNode } from "@/lib/text";

/**
 * Text element that adds `th-tight` only when its children hold Thai letters.
 * It is the single way the app asks for narrow Thai letter-spacing.
 */
export function ThaiText({
  as: Tag = "span",
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return (
    <Tag className={cn(className, hasThaiNode(children) && "th-tight")} {...props}>
      {children}
    </Tag>
  );
}
