import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { DiaTextReveal } from "@/components/ui/dia-text-reveal";
import type { UpdateState } from "@/api";
import type { Copy } from "@/i18n";

const TEXT_DURATION = 2.4;
const TEXT_HOLD_MS = 350;

/** Opening screen: reveals VINEWOOD, then enters the app while the update check runs. */
export function AppIntro({
  t,
  update,
  onDone,
}: {
  t: Copy;
  update: UpdateState;
  onDone: () => void;
}) {
  const [textDone, setTextDone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setTextDone(true),
      TEXT_DURATION * 1000 + TEXT_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!textDone || update.status === "checking") return;
    onDone();
  }, [textDone, update.status, onDone]);

  const waiting = textDone && update.status === "checking";

  return (
    <div className="relative flex size-full flex-col items-center justify-center gap-7 overflow-hidden bg-background px-8">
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
    </div>
  );
}
