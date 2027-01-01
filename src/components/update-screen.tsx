import { motion, useReducedMotion } from "motion/react";
import { LoaderCircle } from "lucide-react";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { Button } from "@/components/ui/button";
import mark from "@/assets/logo-mark.png";
import type { Copy } from "@/i18n";

export type UpdateScreenStage = "checking" | "downloading" | "verifying" | "installing";

/** Release notes from GitHub: trim bold marks and keep line breaks. */
export function ReleaseNotes({ notes }: { notes: string }) {
  const text = notes
    .replace(/\r\n/g, "\n")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
  if (!text) return null;
  return (
    <div className="max-h-[220px] overflow-y-auto rounded-xl border border-border bg-card/40 px-3 py-2.5 text-left text-[12px] leading-relaxed break-words whitespace-pre-line text-foreground/75 select-text">
      {text}
    </div>
  );
}

/** Startup and download screen: the same grid backdrop as Setup, with a live logo. */
export function UpdateScreen({
  t,
  stage,
  percent,
  error,
  onRetry,
  onSkip,
}: {
  t: Copy;
  stage: UpdateScreenStage;
  percent: number;
  /** Update check error text shown on the startup screen. */
  error?: string | null;
  onRetry?: () => void;
  onSkip?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const checking = stage === "checking";
  const failed = checking && Boolean(error);
  const title = failed
    ? t.updateFailed
    : checking
      ? t.updateCheckTitle
      : stage === "installing"
        ? t.updateInstalling
        : stage === "verifying"
          ? t.updateVerifying
          : t.updateDownloading;
  const hint = failed ? t.updateCheckError : checking ? t.updateCheckHint : t.updateRestartHint;

  const spin = reduceMotion
    ? undefined
    : { rotate: 360 };
  const spinTransition = { duration: 2.4, repeat: Infinity, ease: "linear" as const };
  const logoMotion = reduceMotion
    ? undefined
    : {
        scale: [1, 1.07, 0.96, 1],
        rotate: [-3, 3, -2, 0],
        y: [0, -2, 0, 0],
      };
  const plateMotion = reduceMotion
    ? undefined
    : {
        borderRadius: ["28%", "50%", "36%", "28%"],
        scale: [1, 1.06, 0.98, 1],
        opacity: [0.55, 0.9, 0.65, 0.55],
      };

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-6 py-4">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <AnimatedGridPattern
          numSquares={36}
          maxOpacity={0.22}
          duration={3}
          repeatDelay={0.6}
          className="stroke-foreground/[0.09] text-foreground/20 [mask-image:radial-gradient(ellipse_75%_70%_at_50%_50%,#000_25%,transparent_88%)]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,color-mix(in_srgb,var(--background)_58%,transparent)_76%,color-mix(in_srgb,var(--background)_90%,transparent)_100%)]" />
      </div>

      <section className="relative flex w-full max-w-[500px] flex-col items-center gap-5 rounded-[14px] bg-card px-8 py-9 text-center shadow-[0_22px_55px_-12px_rgba(0,0,0,0.5)] dark:shadow-[0_22px_55px_-12px_rgba(0,0,0,0.95)] dark:ring-1 dark:ring-foreground/15">
        <div className="relative flex size-24 items-center justify-center">
          {/* Spinning arc around the logo while the launcher checks or loads. */}
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full [mask-image:radial-gradient(farthest-side,transparent_calc(100%-3px),#000_calc(100%-2px))]"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, color-mix(in srgb, var(--primary) 80%, transparent) 170deg, var(--primary) 300deg, transparent 360deg)",
            }}
            animate={spin}
            transition={spinTransition}
          />
          <motion.span
            aria-hidden
            className="absolute inset-[11px] bg-primary/15"
            animate={plateMotion}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.img
            src={mark}
            alt=""
            draggable={false}
            className="relative size-10 invert drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)] dark:invert-0"
            animate={logoMotion}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>

        <div>
          <p className="flex items-center justify-center gap-2 font-display text-[20px] leading-none font-bold tracking-[0.06em] uppercase">
            {checking && !failed ? (
              <LoaderCircle className="size-4 animate-spin text-primary motion-reduce:hidden" />
            ) : null}
            {title}
          </p>
          <p className="mt-2 text-[12.5px] leading-snug text-foreground/60">{hint}</p>
          {failed ? (
            <p className="mt-2 max-w-[380px] text-[11.5px] leading-snug break-words text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        {onSkip || (failed && onRetry) ? (
          <div className="flex items-center justify-center gap-2">
            {onSkip ? (
              <Button variant="outline" size="sm" className="rounded-lg" onClick={onSkip}>
                {t.updateSkip}
              </Button>
            ) : null}
            {failed && onRetry ? (
              <Button size="sm" className="rounded-lg" onClick={onRetry}>
                {t.retry}
              </Button>
            ) : null}
          </div>
        ) : null}

        {!checking ? (
          <div className="w-full max-w-[360px]">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stage === "downloading" ? percent : undefined}
              className="h-2 w-full overflow-hidden rounded-full bg-foreground/10"
            >
              {stage !== "downloading" ? (
                <div className="h-full w-full animate-pulse bg-primary" />
              ) : (
                <div
                  className="h-full bg-primary transition-[width] duration-200"
                  style={{ width: `${percent}%` }}
                />
              )}
            </div>
            {stage === "downloading" ? (
              <p className="tabular mt-2 text-right text-[11.5px] text-foreground/60">
                {percent}%
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
