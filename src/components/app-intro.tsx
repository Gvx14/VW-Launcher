import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshCw } from "lucide-react";
import { DiaTextReveal } from "@/components/ui/dia-text-reveal";
import { Button } from "@/components/ui/button";
import type { UpdateInfo, UpdateState } from "@/api";
import type { Copy } from "@/i18n";

const TEXT_DURATION = 2.4;
const TEXT_HOLD_MS = 350;
const UPDATE_CARD =
  "w-full max-w-[480px] rounded-[14px] border border-border bg-card p-7 shadow-2xl";

/** Opening screen: reveals VINEWOOD, then either enters the app or continues into the update. */
export function AppIntro({
  t,
  update,
  onInstall,
  onDone,
}: {
  t: Copy;
  update: UpdateState;
  onInstall: (info: UpdateInfo) => void;
  onDone: () => void;
}) {
  const [textDone, setTextDone] = useState(false);
  const startedRef = useRef(false);
  const infoRef = useRef<UpdateInfo | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setTextDone(true),
      TEXT_DURATION * 1000 + TEXT_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (update.status === "available") infoRef.current = update.info;
  }, [update]);

  const installFailed = update.status === "error" && startedRef.current;

  useEffect(() => {
    if (!textDone) return;
    if (update.status === "available" || update.status === "downloading") return;
    if (update.status === "up-to-date" || update.status === "idle") {
      onDone();
      return;
    }
    if (update.status === "error" && !startedRef.current) {
      onDone();
    }
  }, [textDone, update, onDone]);

  const startInstall = (info: UpdateInfo) => {
    startedRef.current = true;
    onInstall(info);
  };

  const showPanel =
    textDone &&
    (update.status === "available" || update.status === "downloading" || installFailed);
  const waiting = textDone && !showPanel && (update.status === "checking" || update.status === "idle");

  const percent =
    update.status === "downloading" && update.total > 0
      ? Math.min(100, Math.round((update.received / update.total) * 100))
      : 0;

  const stageLabel =
    update.status === "downloading"
      ? update.stage === "installing"
        ? t.updateInstalling
        : update.stage === "verifying"
          ? t.updateVerifying
          : t.updateDownloading
      : "";

  return (
    <div className="relative flex size-full flex-col items-center justify-center gap-7 overflow-hidden bg-background px-8">
      <AnimatePresence mode="wait">
        {showPanel ? (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="flex w-full justify-center"
          >
            {installFailed && update.status === "error" ? (
              <div className={UPDATE_CARD}>
                <p className="text-[15px] font-semibold tracking-[0.04em] uppercase">
                  {t.updateFailed}
                </p>
                <p className="mt-2 text-[13px] leading-snug break-words text-foreground/65">
                  {update.error.replace(/^update failed:\s*/i, "")}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <Button variant="outline" className="rounded-[10px]" onClick={onDone}>
                    {t.continueToApp}
                  </Button>
                  <Button
                    className="rounded-[10px]"
                    onClick={() => {
                      if (infoRef.current) startInstall(infoRef.current);
                    }}
                  >
                    <RefreshCw />
                    {t.retry}
                  </Button>
                </div>
              </div>
            ) : (
              <div className={UPDATE_CARD}>
                {update.status === "available" ? (
                  <>
                    <p className="flex items-center gap-2 text-[15px] font-semibold tracking-[0.04em] uppercase">
                      <span aria-hidden className="size-2 bg-primary" />
                      {t.updateAvailable.replace("{version}", update.info.latest)}
                    </p>
                    <p className="mt-2 text-[13px] leading-snug text-foreground/65">
                      {t.updateRestartHint}
                    </p>
                    <div className="mt-5 flex justify-end">
                      <Button className="rounded-[10px]" onClick={() => startInstall(update.info)}>
                        <RefreshCw />
                        {t.updateNow}
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="size-2 animate-pulse bg-primary" />
                      <p className="text-[15px] font-semibold tracking-[0.04em] uppercase">
                        {stageLabel}
                      </p>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={
                        update.status === "downloading" && update.stage === "downloading"
                          ? percent
                          : undefined
                      }
                      className="mt-4 h-2 w-full overflow-hidden rounded-full bg-foreground/10"
                    >
                      {update.status !== "downloading" || update.stage !== "downloading" ? (
                        <div className="h-full w-full animate-pulse bg-primary" />
                      ) : (
                        <div
                          className="h-full bg-primary transition-[width] duration-200"
                          style={{ width: `${percent}%` }}
                        />
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-foreground/60">
                      <span>{t.updateRestartHint}</span>
                      {update.status === "downloading" &&
                      update.stage === "downloading" &&
                      update.total > 0 ? (
                        <span className="tabular shrink-0">{percent}%</span>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="text"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="flex flex-col items-center gap-6"
          >
            <DiaTextReveal
              text="VINEWOOD"
              startOnView={false}
              duration={TEXT_DURATION}
              textColor="var(--foreground)"
              colors={["var(--primary)", "#f1c99a", "#f1ad88", "#f19088", "#e6b45f"]}
              className="font-display text-[clamp(64px,15vw,180px)] leading-none font-extrabold tracking-[0.06em] uppercase"
            />
            {waiting ? (
              <p className="flex items-center gap-2 text-[11px] tracking-[0.14em] text-foreground/55 uppercase">
                <RefreshCw className="size-3 animate-spin" />
                {t.updateChecking}
              </p>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
