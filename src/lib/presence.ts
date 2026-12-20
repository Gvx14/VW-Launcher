/**
 * Player presence samples. Every status check adds one sample; the launcher
 * keeps 7 days of them on this machine so the home page can show when the
 * server is busy. Nothing leaves the machine.
 */

const KEY = "vinewood.presence.v1";
const BUCKET_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_BUCKETS = 7 * 24 * 4;

export interface Sample {
  /** 15-minute slot, counted from the Unix epoch. */
  bucket: number;
  /** Highest player count seen inside the slot. */
  clients: number;
}

export function readSamples(): Sample[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (item): item is Sample =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Sample).bucket === "number" &&
        typeof (item as Sample).clients === "number",
    );
  } catch {
    return [];
  }
}

export function recordSample(clients: number, at = Date.now()): Sample[] {
  const bucket = Math.floor(at / BUCKET_MS);
  const samples = readSamples();
  const last = samples[samples.length - 1];
  if (last && last.bucket === bucket) {
    last.clients = Math.max(last.clients, clients);
  } else {
    samples.push({ bucket, clients });
  }
  const kept = samples.filter((s) => s.bucket > bucket - KEEP_BUCKETS);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // A full or blocked store only costs the chart, never the launcher.
  }
  return kept;
}

export interface PresenceGrid {
  /** Row 0 is Monday, row 6 is Sunday. 24 columns, 00:00 first. */
  values: (number | null)[][];
  samples: number;
  peak: number;
}

const startOfDay = (time: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

/** Monday is 0, Sunday is 6. */
const weekdayIndex = (time: number) => (new Date(time).getDay() + 6) % 7;

export function buildPresenceGrid(samples: Sample[], now = Date.now()): PresenceGrid {
  // The grid shows the current calendar week, Monday first.
  const monday = startOfDay(now) - weekdayIndex(now) * DAY_MS;
  const sum = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const count = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  let used = 0;

  for (const sample of samples) {
    const time = sample.bucket * BUCKET_MS;
    const row = Math.round((startOfDay(time) - monday) / DAY_MS);
    const date = new Date(time);
    const hour = date.getHours();
    if (row < 0 || row > 6 || hour < 0 || hour > 23) continue;
    sum[row][hour] += sample.clients;
    count[row][hour] += 1;
    used += 1;
  }

  let peak = 0;
  const values = sum.map((row, r) =>
    row.map((total, h) => {
      if (count[r][h] === 0) return null;
      const average = Math.round(total / count[r][h]);
      peak = Math.max(peak, average);
      return average;
    }),
  );

  return { values, samples: used, peak };
}
