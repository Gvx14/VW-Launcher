import { useMemo, useState, type MouseEvent } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

/**
 * Four slices of the day, each a fixed contrasting hue so the chart reads in both themes:
 * night blue, morning yellow, afternoon deep sky, evening orange.
 * The launcher already samples players every 15 minutes.
 */
const BANDS = [
  { key: "night", from: 0, to: 6, color: "#4c6fff" },
  { key: "morning", from: 6, to: 12, color: "#eab93a" },
  { key: "afternoon", from: 12, to: 18, color: "#159fc4" },
  { key: "evening", from: 18, to: 24, color: "#f08a3c" },
] as const;

type BandKey = (typeof BANDS)[number]["key"];

/** Player-hours by part of the day, drawn as a donut with the total in the middle. */
export function PlayBands({
  values,
  labels,
}: {
  values: (number | null)[][];
  labels: Record<BandKey, string>;
}) {
  const { night, morning, afternoon, evening } = labels;
  const data = useMemo(() => {
    const text: Record<BandKey, string> = { night, morning, afternoon, evening };
    const sums = BANDS.map((band) => {
      let total = 0;
      for (const row of values) {
        for (let hour = band.from; hour < band.to; hour += 1) {
          total += row[hour] ?? 0;
        }
      }
      return { name: band.key, label: text[band.key], value: total, fill: band.color };
    });
    return sums;
  }, [values, night, morning, afternoon, evening]);

  const sum = data.reduce((total, item) => total + item.value, 0);
  const [hovered, setHovered] = useState<BandKey | null>(null);
  const hoverItem = data.find((item) => item.name === hovered) ?? null;

  const slices = sum > 0 ? data : [{ name: "empty", label: "", value: 1, fill: "var(--muted-foreground)" }];
  const centerText = hoverItem ? String(Math.round(hoverItem.value)) : sum > 0 ? String(Math.round(sum)) : "—";
  /** Each digit takes about 0.51em, so long values step down to stay inside the 68px hole. */
  const centerSize =
    centerText.length <= 3 ? 28 : Math.min(28, Math.floor(64 / (centerText.length * 0.6)));

  /** Slices run clockwise from 00:00 at the top, so the cursor angle picks one by its share. */
  const pickBand = (event: MouseEvent<HTMLDivElement>) => {
    if (sum <= 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (box.x + box.width / 2);
    const dy = event.clientY - (box.y + box.height / 2);
    const maxRadius = box.width / 2;
    const dist = Math.hypot(dx, dy);
    if (dist < maxRadius * 0.62 || dist > maxRadius) {
      setHovered(null);
      return;
    }
    let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    let seen = 0;
    for (const item of data) {
      seen += item.value / sum;
      if (deg / 360 <= seen) {
        setHovered(item.name as BandKey);
        return;
      }
    }
    setHovered(null);
  };

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div
        className="band-pie relative size-[104px] shrink-0"
        onMouseMove={pickBand}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="aspect-square size-full">
          <ResponsiveContainer initialDimension={{ width: 104, height: 104 }}>
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius="66%"
                outerRadius="98%"
                startAngle={90}
                endAngle={-270}
                strokeWidth={0}
                paddingAngle={sum > 0 ? 1.5 : 0}
                isAnimationActive={false}
              >
                {slices.map((slice) => (
                  <Cell key={slice.name} fill={slice.fill} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        {/* The middle holds the total, or the hovered slice. No tooltip: it clipped on the card edge. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="tabular font-display leading-none font-bold"
            style={{
              fontSize: `${centerSize}px`,
              ...(hoverItem ? { color: hoverItem.fill } : null),
            }}
          >
            {centerText}
          </span>
        </div>
      </div>

      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-1">
        {data.map((item) => {
          const share = sum > 0 ? Math.round((item.value / sum) * 100) : 0;
          const active = hovered === item.name;
          return (
            <li
              key={item.name}
              className={cn(
                "flex items-center gap-2 text-[11px] leading-none",
                active && "text-foreground",
              )}
            >
              <span aria-hidden className="size-1.5 shrink-0" style={{ background: item.fill }} />
              <span
                className={cn(
                  "min-w-0 flex-1 truncate",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
              <span
                className={cn("tabular shrink-0", active ? "text-foreground" : "text-foreground/85")}
              >
                {share}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
