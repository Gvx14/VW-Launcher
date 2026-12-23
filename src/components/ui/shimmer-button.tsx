import * as React from "react";
import { cn } from "@/lib/utils";

export interface ShimmerButtonProps extends React.ComponentPropsWithoutRef<"button"> {
  /** Colour of the shimmer ring. */
  shimmerColor?: string;
  /** Colour of the second shimmer that trails the rim as an outer glow. */
  glowColor?: string;
  /** Thickness of the ring around the face. */
  shimmerSize?: string;
  borderRadius?: string;
  shimmerDuration?: string;
  background?: string;
}

/**
 * Magic UI shimmer button: a conic highlight sweeps around the face.
 * A second shimmer follows the rim to cast a soft glow outside the button;
 * both layers share the same duration.
 */
export const ShimmerButton = React.forwardRef<HTMLButtonElement, ShimmerButtonProps>(
  (
    {
      shimmerColor = "#ffffff",
      glowColor = shimmerColor,
      shimmerSize = "0.05em",
      shimmerDuration = "3s",
      borderRadius = "var(--radius)",
      background = "rgba(0, 0, 0, 1)",
      className,
      children,
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      style={
        {
          "--spread": "90deg",
          "--shimmer-color": shimmerColor,
          "--glow-color": glowColor,
          "--radius": borderRadius,
          "--speed": shimmerDuration,
          "--cut": shimmerSize,
          "--bg": background,
        } as React.CSSProperties
      }
      className={cn(
        "group relative z-0 flex cursor-pointer items-center justify-center overflow-visible [border-radius:var(--radius)] border border-white/10 px-6 py-3 whitespace-nowrap text-white [background:var(--bg)]",
        "transform-gpu transition-transform duration-300 ease-in-out active:translate-y-px",
        className,
      )}
      {...props}
    >
      {/* Ring shimmer, clipped to the button face. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-30 overflow-hidden rounded-[var(--radius)]"
      >
        <div className="absolute inset-0 overflow-visible blur-[2px] [container-type:size]">
          <div className="absolute inset-0 h-[100cqh] w-[100cqw] [animation:shimmer-slide_var(--speed)_ease-in-out_infinite_alternate]">
            <div className="absolute -inset-full w-auto rotate-0 [animation:spin-around_calc(var(--speed)*2)_infinite_linear] [background:conic-gradient(from_calc(270deg_-_var(--spread)),var(--shimmer-color),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))] [translate:0_0]" />
          </div>
        </div>
      </div>
      {/* Outer glow: a second shimmer trails the rim outside the button. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[5px] -z-40 overflow-hidden rounded-[calc(var(--radius)+5px)] opacity-60 blur-md dark:-inset-[3px] dark:opacity-30 dark:blur-sm"
      >
        <div className="absolute inset-0 overflow-visible [container-type:size]">
          <div className="absolute inset-0 h-[100cqh] w-[100cqw] [animation:shimmer-slide_var(--speed)_ease-in-out_infinite_alternate]">
            <div className="absolute -inset-full w-auto rotate-0 [animation:spin-around_calc(var(--speed)*2)_infinite_linear] [background:conic-gradient(from_calc(270deg_-_var(--spread)),var(--glow-color),transparent_0,var(--glow-color)_var(--spread),transparent_var(--spread))] [translate:0_0]" />
          </div>
        </div>
      </div>
      {children}
      <div className="pointer-events-none absolute inset-0 size-full rounded-[var(--radius)] border border-white/10 shadow-[inset_0_-8px_10px_-1px_rgba(0,0,0,0.1),inset_0_-1px_1px_-1px_rgba(0,0,0,0.1)]" />
      <div className="pointer-events-none absolute inset-0 size-full rounded-[var(--radius)] bg-[radial-gradient(circle_at_50%_50%,transparent_35%,rgba(0,0,0,0.35)_60%)]" />
    </button>
  ),
);
ShimmerButton.displayName = "ShimmerButton";
