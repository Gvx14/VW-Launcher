import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, LogIn, RefreshCw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import vinewoodWhite from "@/assets/vinewood-white.png";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { ThaiText } from "@/components/ui/thai-text";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import { Heatmap } from "@/components/ui/heatmap";
import { NumberTicker } from "@/components/ui/number-ticker";
import { CircularProgress } from "@/components/ui/progress";
import { PlayBands } from "@/components/play-bands";
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { cn } from "@/lib/utils";
import type { PresenceGrid } from "@/lib/presence";
import type { CheckReport, Config, Diagnosis, Status } from "@/api";
import { dictionaries, type Copy, type Language } from "@/i18n";

/** The Connect button keeps its English labels and hints in both languages. */
const buttonCopy = dictionaries.en;

/** Button skin per state: amber while the server boots, grey while blocked, ice when ready. */
const TONES = {
  amber: {
    shimmer: "#fff3c4",
    glow: "#e3b341",
    background: "linear-gradient(160deg,#f3d27a,#e3b341 55%,#b07f1f)",
    shadow:
      "shadow-[0_3px_0_#8a6416,0_4px_4px_#3b2c0a4d,0_11px_21px_-8px_#e3b341cf]",
    face: "bg-[linear-gradient(#f6dd93,#e9c257_50%,#c1912a_51%,#e1b94a)] text-ink shadow-[inset_0_1px_1px_#fff5cf,inset_0_-2px_4px_#a47a1e] text-shadow-[0_1px_1px_#fff0c3cc]",
    stripes:
      "bg-[repeating-linear-gradient(112deg,#7a5a1240_0_3px,#fff3c455_3px_4px,transparent_4px_7px)]",
  },
  grey: {
    shimmer: "#f1f2f4",
    glow: "#c4c8ce",
    background: "linear-gradient(160deg,#a3a7ae,#74777e 55%,#4f5157)",
    shadow:
      "shadow-[0_3px_0_#3a3c41,0_4px_4px_#1415184d,0_11px_21px_-8px_#00000080]",
    face: "bg-[linear-gradient(#8b8f96,#676a71_50%,#51545a_51%,#7a7e85)] text-paper shadow-[inset_0_1px_1px_#dfe1e4,inset_0_-2px_4px_#a9adb4] text-shadow-[0_1px_2px_#2c2e33c9]",
    stripes:
      "bg-[repeating-linear-gradient(112deg,#1c1d2040_0_3px,#e6e8ec55_3px_4px,transparent_4px_7px)]",
  },
  ice: {
    shimmer: "#e8f7ff",
    glow: "#88ccf1",
    background: "linear-gradient(160deg,#b9e6fb,#88ccf1 55%,#4f9fd6)",
    shadow:
      "shadow-[0_3px_0_#3a7ea9,0_4px_4px_#0b2d454d,0_11px_21px_-8px_#88ccf1cf]",
    face: "bg-[linear-gradient(#aee1f8,#88ccf1_50%,#4f9fd6_51%,#79c3ee)] text-ink shadow-[inset_0_1px_1px_#e6f6ff,inset_0_-2px_4px_#3f8fc4] text-shadow-[0_1px_1px_#e8f7ffcc]",
    stripes:
      "bg-[repeating-linear-gradient(112deg,#124b7040_0_3px,#e3f4ff55_3px_4px,transparent_4px_7px)]",
  },
};

/** Thai weekday short names are long, so the rows use the standard abbreviations. */
const THAI_DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];

export function Home({
  t,
  language,
  status,
  startingStale,
  checkFailed,
  config,
  report,
  diagnosis,
  presence,
  joining,
  preflightChecking,
  joined,
  checking,
  checkedAt,
  refreshing,
  windowActive,
  updateBlocked,
  notice,
  onPlay,
  onRetryNotice,
  onRefreshStatus,
  onOpenLog,
  onOpenFiles,
}: {
  t: Copy;
  language: Language;
  status: Status | null;
  startingStale: boolean;
  checkFailed: boolean;
  config: Config | null;
  report: CheckReport | null;
  diagnosis: Diagnosis | null;
  presence: PresenceGrid;
  joining: boolean;
  preflightChecking: boolean;
  joined: boolean;
  checking: boolean;
  checkedAt: number | null;
  refreshing: boolean;
  windowActive: boolean;
  updateBlocked: boolean;
  notice: { text: string; detail?: string } | null;
  onPlay: () => void;
  onRetryNotice: () => void;
  onRefreshStatus: () => void;
  onOpenLog: () => void;
  onOpenFiles: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const scrollRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!windowActive) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [windowActive]);

  const online = status?.online ?? false;
  const starting = status?.starting ?? false;
  const unlisted = starting && startingStale;
  /** Yellow button while the server boots; grey for every other blocked state. */
  const warming = starting && !unlisted;
  const clients = status?.clients ?? 0;
  const maxClients = status?.max_clients ?? 0;
  const seats = Math.max(0, maxClients - clients);
  const seatsLabel = `${seats} ${seats === 1 ? t.seatLeft : t.seatsLeft}`;
  const percent =
    maxClients > 0 ? Math.min(100, (clients / maxClients) * 100) : 0;
  const hasCapacity = online && maxClients > 0;
  const findings = diagnosis?.findings ?? [];
  const problems = report ? report.missing.length + report.changed.length : 0;
  const joinCode = config?.server.host
    ? `cfx.re/join/${config.server.host.split("/").pop()}`
    : "—";
  const secondsAgo = checkedAt
    ? Math.max(0, Math.floor((now - checkedAt) / 1000))
    : null;
  const checkedLabel =
    secondsAgo === null
      ? "—"
      : secondsAgo < 5
        ? t.statusJustNow
        : t.statusAgo.replace("{n}", String(secondsAgo));

  const filesLabel = report
    ? problems === 0
      ? t.allGood
      : `${t.missing} ${report.missing.length} · ${t.changed} ${report.changed.length}`
    : t.notChecked;

  const findingsLabel =
    findings.length === 0 ? t.noFindings : `${findings.length} ${t.issues}`;
  const stateLabel = checkFailed
    ? t.checkFailed
    : online
      ? t.online
      : starting
        ? unlisted
          ? t.notListed
          : t.starting
        : t.offline;
  const hintText = updateBlocked
    ? buttonCopy.updateBlockedHint
    : starting
      ? unlisted
        ? buttonCopy.notListedHint
        : buttonCopy.startingHint
      : online
        ? ""
        : checkFailed
          ? buttonCopy.checkFailedHint
          : buttonCopy.offlineHint;
  const playBlocked = !online || updateBlocked;
  const tone = warming ? TONES.amber : playBlocked ? TONES.grey : TONES.ice;

  const dayLabels = useMemo(() => {
    if (language === "th") return THAI_DAYS;
    const format = new Intl.DateTimeFormat("en-US", { weekday: "short" });
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return format.format(d);
    });
  }, [language]);

  const [hover, setHover] = useState<{
    row: number;
    hour: number;
    value: number | null;
  } | null>(null);
  /** Live players now, or the hovered hour's average from the grid. */
  const shownValue = hover ? hover.value : online ? clients : null;
  const heatUnit = (shownValue ?? 0) === 1 ? t.heatUnitOne : t.heatUnit;

  return (
    <div className="relative isolate flex h-full min-h-0 flex-col">
      <ScrollProgress container={scrollRef} className="relative top-auto z-30 shrink-0" />
      <div ref={scrollRef} className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* Hero. The page backdrop lives in App and runs to the window's bottom edge. */}
      <section className="relative shrink-0 px-7 pt-1 pb-1 text-paper">
        <div className="flex items-end justify-between gap-8">
          <div className="flex min-w-0 flex-1 flex-col justify-end">
            <div className="flex min-w-0 items-end gap-6">
              {/* The backdrop is dark in both themes, so the white mark is the only one. */}
              <img
                src={vinewoodWhite}
                alt=""
                aria-hidden
                draggable={false}
                className="h-[150px] w-auto shrink-0 select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
              />
              {/* Join code is its own block: label above, code below, so the name stands alone. */}
              <div className="flex min-w-0 flex-col gap-1.5">
                <h1 className="sr-only">VINEWOOD</h1>
                <ThaiText
                  as="p"
                  className="flex items-center gap-2 text-[10.5px] tracking-[0.16em] text-paper/50 uppercase"
                  title={t.joinCodeHint}
                >
                  <span aria-hidden className="h-px w-5 bg-primary/70" />
                  {t.joinCode}
                </ThaiText>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 truncate pb-0.5 font-display text-[21px] leading-[1.25] font-semibold tracking-[0.03em] text-paper drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] select-text">
                    {joinCode}
                  </span>
                  {joinCode !== "—" ? (
                    <CopyButton
                      value={joinCode}
                      label={t.copyJoinCode}
                      done={t.copied}
                      className="size-5 shrink-0 text-paper/45 hover:text-primary"
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Play leads the column; the facts about files and causes sit right under it. */}
          <div className="flex w-[480px] max-w-[52%] shrink-0 flex-col gap-1.5">
            {/* State and check time sit at the top-right, above the Play button, in two lines. */}
            <div className="flex flex-col items-end gap-[3px] drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
              <p
                id="server-state"
                className="flex min-h-[14px] min-w-0 items-center gap-2 text-[10.5px] leading-none"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0",
                    checkFailed
                      ? "bg-destructive"
                      : online
                        ? "bg-primary"
                        : starting
                          ? unlisted
                            ? "bg-signal"
                            : "animate-pulse bg-paper/70"
                          : "bg-paper/45",
                  )}
                />
                <ThaiText className="font-semibold tracking-[0.12em] whitespace-nowrap text-paper uppercase">
                  {stateLabel}
                </ThaiText>
                {joined ? (
                  <span className="truncate text-[10.5px] text-paper/70">
                    {t.joinedHint}
                  </span>
                ) : null}
              </p>
              <p className="flex items-center gap-1.5 text-[10.5px] leading-none">
                <button
                  type="button"
                  onClick={onRefreshStatus}
                  disabled={refreshing}
                  aria-label={t.refreshStatus}
                  title={t.refreshStatus}
                  className="flex size-3.5 items-center justify-center text-paper/35 transition-colors hover:text-paper disabled:opacity-40"
                >
                  <RefreshCw
                    className={cn("size-3", refreshing && "animate-spin")}
                  />
                </button>
                <span className="tabular whitespace-nowrap text-paper/55">
                  {checkedLabel}
                </span>
              </p>
            </div>

            <ShimmerButton
              type="button"
              onClick={onPlay}
              disabled={joining || preflightChecking || playBlocked}
              aria-describedby={playBlocked ? "server-offline-hint" : undefined}
              shimmerColor={tone.shimmer}
              glowColor={tone.glow}
              background={tone.background}
              shimmerDuration="1.25s"
              borderRadius="10px"
              shimmerSize="2px"
              className={cn(
                "group isolate h-[88px] w-full max-w-full border-0 p-(--cut) font-display leading-none font-extrabold uppercase text-white disabled:cursor-default",
                "transition-[scale,translate] duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary",
                "motion-safe:enabled:hover:-translate-y-px motion-safe:enabled:active:scale-[.96] motion-reduce:transition-none motion-reduce:active:translate-y-0",
                tone.shadow,
              )}
            >
              <span
                className={cn(
                  "relative isolate z-10 flex size-full flex-col items-center justify-center gap-2 overflow-hidden rounded-[calc(var(--radius)-var(--cut))] px-6",
                  joining ? "text-[30px]" : "text-[46px]",
                  tone.face,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-x-[5px] inset-y-1.5 rounded-lg [mask-image:linear-gradient(90deg,black,transparent_23%,transparent_77%,black)]",
                    tone.stripes,
                  )}
                />
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10 motion-reduce:hidden"
                  initial={{ x: "-100%" }}
                  animate={
                    reduceMotion || !windowActive ? undefined : { x: "100%" }
                  }
                  transition={{
                    duration: 1.7,
                    repeat: Infinity,
                    repeatDelay: 1.8,
                    ease: "easeInOut",
                  }}
                  style={{
                    background:
                      "linear-gradient(112deg,transparent 25%,#fff5 45%,transparent 48%,#fff5 52%,transparent 68%)",
                  }}
                />
                <span className="relative z-10 flex flex-col items-center justify-center gap-2">
                  <span className="flex items-center gap-3">
                    <LogIn
                      className={cn(
                        "shrink-0 stroke-[2.25]",
                        joining
                          ? "size-6 translate-y-[1.5px]"
                          : "size-8 translate-y-[2.5px]",
                      )}
                    />
                    {/* Fixed tracking so Thai and English keep the same letter gap. */}
                    <span
                      style={{ letterSpacing: "0.14em", paddingLeft: "0.14em" }}
                    >
                      {joining
                        ? buttonCopy.playing
                        : online
                          ? buttonCopy.joinLabel
                          : starting
                            ? unlisted
                              ? buttonCopy.notListedLabel
                              : buttonCopy.startingLabel
                            : buttonCopy.offlineLabel}
                    </span>
                  </span>
                  {hintText ? (
                    <span
                      id="server-offline-hint"
                      className="w-full max-w-[440px] whitespace-normal font-sans text-[11px] leading-[1.35] font-normal tracking-normal normal-case opacity-85"
                    >
                      {hintText}
                    </span>
                  ) : null}
                </span>
              </span>
            </ShimmerButton>

            {/* Files and cause share one quiet line, flush with the Play button's edges. */}
            <div className="flex min-h-[14px] w-full items-center justify-between gap-4">
              <button
                type="button"
                onClick={onOpenFiles}
                title={t.filesHint}
                className="group flex min-w-0 items-center gap-1.5 text-[10px] transition-colors"
              >
                <span
                  className={cn(
                    "size-1 shrink-0",
                    !report
                      ? "bg-paper/30"
                      : problems === 0
                        ? "bg-primary"
                        : "bg-signal",
                  )}
                />
                <span className="label shrink-0 text-paper/75 group-hover:text-paper">
                  {t.files}
                </span>
                <span className="truncate text-paper/55 group-hover:text-paper/85">
                  {checking ? t.checking : filesLabel}
                </span>
                <ArrowUpRight className="size-2.5 shrink-0 text-paper/40 group-hover:text-primary" />
              </button>

              <button
                type="button"
                onClick={findings.length > 0 ? onOpenLog : undefined}
                disabled={findings.length === 0}
                className="group flex min-w-0 items-center gap-1.5 text-[10px] transition-colors disabled:cursor-default"
              >
                <span
                  className={cn(
                    "size-1 shrink-0",
                    findings.length === 0 ? "bg-paper/30" : "bg-signal",
                  )}
                />
                <span className="label shrink-0 text-paper/75 group-hover:text-paper">
                  {t.diagnosis}
                </span>
                <span className="truncate text-paper/55 group-hover:text-paper/85">
                  {findingsLabel}
                </span>
                {findings.length > 0 ? (
                  <ArrowUpRight className="size-2.5 shrink-0 text-paper/40 group-hover:text-primary" />
                ) : null}
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* Dashboard: fills the space left between the hero and the dock. */}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] gap-2 p-2">
        <section className="home-heat flex min-h-0 flex-col rounded-[10px] bg-card px-7 py-4">
          <header className="heat-head mb-3 flex items-start justify-between gap-4">
            <div className="w-[180px] shrink-0">
              <span className="label block whitespace-nowrap">
                {t.heatActive}
              </span>
              <span className="mt-1.5 flex items-baseline gap-2 whitespace-nowrap">
                {shownValue === null ? (
                  <span className="heat-number inline-block font-display text-[40px] leading-[0.8] font-semibold text-foreground/25">
                    —
                  </span>
                ) : (
                  <NumberTicker
                    value={shownValue}
                    className="heat-number tabular font-display text-[40px] leading-[0.8] font-semibold text-foreground"
                  />
                )}
                <span
                  className={cn(
                    "text-[11px] text-muted-foreground",
                    shownValue === null && "invisible",
                  )}
                >
                  {heatUnit}
                </span>
              </span>
              <ThaiText className="heat-sub mt-1.5 block tabular text-[10.5px] tracking-[0.12em] whitespace-nowrap text-muted-foreground uppercase">
                {hover
                  ? `${dayLabels[hover.row]} · ${String(hover.hour).padStart(2, "0")}:00`
                  : t.heatNow}
              </ThaiText>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
              <h2 className="font-display text-[16px] font-bold tracking-[0.04em] uppercase">
                {t.heatTitle}
              </h2>
              <ThaiText className="tabular text-[10.5px] tracking-[0.1em] text-muted-foreground uppercase">
                {presence.samples === 0 ? "—" : checkedLabel}
              </ThaiText>
            </div>
          </header>

          <Heatmap
            values={presence.values}
            rows={dayLabels}
            peak={presence.peak}
            hint={t.heatHint}
            lessLabel={t.heatLess}
            moreLabel={t.heatMore}
            hovered={hover}
            onHover={setHover}
            className={presence.samples === 0 ? "opacity-40" : undefined}
          />
          {presence.samples === 0 ? (
            <p className="mt-3 max-w-[46ch] text-[11.5px] leading-snug text-muted-foreground">
              {t.heatEmpty}
            </p>
          ) : null}
        </section>

        <aside className="home-dash flex min-h-0 flex-col overflow-hidden rounded-[10px] bg-card">
          <div className="flex min-h-0 flex-1 flex-col px-5 pt-4 pb-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="label whitespace-nowrap">{t.bandsTitle}</span>
              <ThaiText className="text-[9px] tracking-[0.1em] whitespace-nowrap text-muted-foreground/70 uppercase">
                {t.bandUnit}
              </ThaiText>
            </div>
            <div className="mt-2 flex flex-col items-center">
              <PlayBands
                values={presence.values}
                labels={{
                  night: t.bandNight,
                  morning: t.bandMorning,
                  afternoon: t.bandAfternoon,
                  evening: t.bandEvening,
                }}
              />
            </div>

            {/* Server capacity: a full-width panel with a ring and the figures beside it. */}
            <div className="mt-4 flex shrink-0 items-center gap-3.5 rounded-[8px] bg-background/60 px-3 py-2.5">
              <CircularProgress
                value={hasCapacity ? percent : 0}
                size={70}
                strokeWidth={5.5}
                label={t.capacity}
              >
                {hasCapacity ? (
                  <span className="tabular font-display text-[20px] leading-none font-bold text-foreground">
                    {Math.round(percent)}%
                  </span>
                ) : (
                  <span className="font-display text-[20px] leading-none font-bold text-foreground/25">
                    —
                  </span>
                )}
              </CircularProgress>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="label whitespace-nowrap">
                  {t.capacity}
                </span>
                <span className="flex items-baseline gap-1.5">
                  {hasCapacity ? (
                    <NumberTicker
                      value={clients}
                      className="tabular font-display text-[26px] leading-none font-bold text-foreground"
                    />
                  ) : (
                    <span className="font-display text-[26px] leading-none font-bold text-foreground/25">
                      —
                    </span>
                  )}
                  <span className="tabular text-[11px] text-muted-foreground">
                    /
                  </span>
                  <span className="tabular text-[14px] leading-none text-muted-foreground">
                    {hasCapacity ? maxClients : "—"}
                  </span>
                </span>
                <ThaiText className="tabular truncate text-[10px] tracking-[0.1em] whitespace-nowrap text-muted-foreground uppercase">
                  {hasCapacity ? seatsLabel : "—"}
                </ThaiText>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {notice && (
        <div className="mx-2 mb-2 shrink-0">
          <Alert className="items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <AlertTitle>{notice.text}</AlertTitle>
              {notice.detail && (
                <AlertDescription className="truncate" title={notice.detail}>
                  {notice.detail}
                </AlertDescription>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={onRetryNotice}>
              {t.retry}
            </Button>
          </Alert>
        </div>
      )}
      </div>
    </div>
  );
}
