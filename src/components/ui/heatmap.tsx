import { cn } from "@/lib/utils";
import { ThaiText } from "@/components/ui/thai-text";

/** Four filled steps plus the empty slot, as primary-to-paper mixes. */
const STEPS = [37, 58, 79, 100];
const EMPTY = 8;

const tint = (percent: number) => `color-mix(in srgb, var(--primary) ${percent}%, var(--card))`;

/**
 * Hour by day heat grid, Monday to Sunday. Empty slots stay as bare paper, so a
 * reader can tell "no record" from "no players". One hue, four steps plus the
 * floor. The hovered slot is reported to the caller, which prints it elsewhere.
 */
export function Heatmap({
  values,
  rows,
  peak,
  hint,
  lessLabel,
  moreLabel,
  hovered,
  onHover,
  className,
}: {
  /** Row 0 is Monday; each row holds 24 hour values. */
  values: (number | null)[][];
  rows: string[];
  peak: number;
  hint: string;
  lessLabel: string;
  moreLabel: string;
  /** The cell the caller prints in its own readout, outlined here. */
  hovered?: { row: number; hour: number } | null;
  onHover?: (cell: { row: number; hour: number; value: number | null } | null) => void;
  className?: string;
}) {
  const max = Math.max(peak, 1);

  return (
    <div
      className={cn("heat-map flex min-h-0 flex-1 flex-col gap-2", className)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className="grid grid-cols-[30px_1fr] gap-x-2">
        <div aria-hidden />
        <div
          aria-hidden
          className="tabular grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px] text-[9.5px] tracking-[0.1em] text-muted-foreground/80 uppercase"
        >
          {Array.from({ length: 24 }, (_, hour) => (
            <span key={hour} className="text-center">
              {hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}
            </span>
          ))}
        </div>
      </div>

      <div className="heat-rows flex min-h-0 flex-1 flex-col gap-[3px]">
        {values.map((row, r) => (
          <div key={rows[r] ?? r} className="grid min-h-0 flex-1 grid-cols-[30px_1fr] items-stretch gap-x-2">
            <span className="tabular self-center whitespace-nowrap text-[9.5px] tracking-[0.08em] text-muted-foreground uppercase">
              {rows[r]}
            </span>
            <div className="grid h-full grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]">
              {row.map((value, h) => (
                <span
                  key={h}
                  onMouseEnter={() => onHover?.({ row: r, hour: h, value })}
                  className={cn(
                    "heat-cell block h-full min-h-[22px] rounded-[3px] transition-[transform,box-shadow] duration-150",
                    value === null ? "bg-foreground/[0.045]" : "border border-foreground/[0.04]",
                    hovered?.row === r &&
                      hovered?.hour === h &&
                      "relative z-10 scale-[1.18] outline outline-1 outline-offset-1 outline-foreground/50 shadow-[0_4px_12px_-2px_rgba(0,0,0,0.35)]",
                  )}
                  style={
                    value === null
                      ? undefined
                      : { backgroundColor: tint(STEPS[Math.max(0, Math.ceil((value / max) * 4) - 1)]) }
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <ThaiText as="div" className="flex shrink-0 items-center gap-2 text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
          <span>{lessLabel}</span>
          <span aria-hidden className="flex">
            {[EMPTY, ...STEPS].map((percent) => (
              <span
                key={percent}
                className="size-3 rounded-[2px] border border-foreground/[0.04]"
                style={{ backgroundColor: tint(percent) }}
              />
            ))}
          </span>
          <span>{moreLabel}</span>
        </ThaiText>
        <span className="truncate text-[10.5px] text-muted-foreground">{hint}</span>
      </div>
    </div>
  );
}
