import * as React from "react";
import { cn } from "@/lib/utils";

/** The one alert in the app: a destructive row with a retry action. */
function Alert({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(
        "relative flex w-full items-start gap-3 border border-destructive/40 bg-destructive/[0.06] px-3.5 py-2.5 text-[12px] text-destructive",
        className,
      )}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("min-h-4 flex-1 truncate font-medium tracking-[0.01em]", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("text-[11.5px] leading-relaxed text-foreground/60", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
