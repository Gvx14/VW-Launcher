import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Maximize2, Minus, Minimize2, RefreshCw, X } from "lucide-react";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { cn } from "@/lib/utils";
import mark from "@/assets/logo-mark.png";
import type { Copy, Language } from "@/i18n";

export function WindowBar({
  language,
  onToggleLanguage,
  t,
  updateStatusText,
  updateBusy,
  onCheckUpdate,
  showPreferences = true,
}: {
  language: Language;
  onToggleLanguage: () => void;
  t: Copy;
  updateStatusText: string;
  updateBusy: boolean;
  onCheckUpdate: () => void;
  /** Hide the theme and language controls while setup is open. */
  showPreferences?: boolean;
}) {
  const appWindow = getCurrentWindow();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let active = true;
    appWindow
      .isFullscreen()
      .then((value) => {
        if (active) setIsFullscreen(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [appWindow]);

  const toggleFullscreen = async () => {
    const next = !isFullscreen;
    try {
      await appWindow.setFullscreen(next);
      setIsFullscreen(next);
    } catch {
      // Ignore: the window state stays as the OS reports it.
    }
  };

  return (
    <header
      data-tauri-drag-region
      className="relative flex h-12 shrink-0 items-center justify-between pr-1.5 pl-4"
    >
      <div className="pointer-events-none flex items-center gap-2.5">
        <img src={mark} alt="" className="size-4 shrink-0 invert dark:invert-0" draggable={false} />
        <span className="font-display text-[11px] font-bold tracking-[0.22em] text-foreground/70 uppercase">
          VW Launcher
        </span>
      </div>

      <div className="flex items-center gap-2">
        {updateStatusText ? (
          <span
            className="max-w-[170px] truncate text-[11px] text-foreground/55"
            title={updateStatusText}
          >
            {updateStatusText}
          </span>
        ) : null}
        <button
          type="button"
          onClick={onCheckUpdate}
          disabled={updateBusy}
          aria-label={updateStatusText || t.updateCheck}
          title={updateStatusText || t.updateCheck}
          className="flex size-7 items-center justify-center text-foreground/45 transition-colors hover:text-foreground disabled:opacity-50"
        >
          <RefreshCw className={cn("size-[15px]", updateBusy && "animate-spin")} />
        </button>
        {showPreferences ? (
          <>
            <AnimatedThemeToggler
              aria-label={t.themeToggle}
              title={t.themeToggle}
              className="flex size-7 items-center justify-center text-foreground/45 transition-colors hover:text-foreground [&_svg]:size-[15px]"
            />
            <span aria-hidden className="h-4 w-px bg-border" />
            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label={language === "th" ? t.switchToEnglish : t.switchToThai}
              className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
            >
              <span className={language === "th" ? "text-foreground" : "text-foreground/65"}>TH</span>
              <span aria-hidden className="h-2.5 w-px bg-border" />
              <span className={language === "en" ? "text-foreground" : "text-foreground/65"}>EN</span>
            </button>
            <span aria-hidden className="h-4 w-px bg-border" />
          </>
        ) : null}
        <div className="flex items-center">
          <button
            type="button"
            aria-label={t.minimize}
            onClick={() => void appWindow.minimize()}
            className="flex size-8 items-center justify-center text-foreground/40 transition-colors hover:text-foreground"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
            onClick={() => void toggleFullscreen()}
            className="flex size-8 items-center justify-center text-foreground/40 transition-colors hover:text-foreground"
          >
            {isFullscreen ? (
              <Minimize2 className="size-3.5" />
            ) : (
              <Maximize2 className="size-3.5" />
            )}
          </button>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => void appWindow.close()}
            className="flex size-8 items-center justify-center text-foreground/40 transition-colors hover:text-destructive"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
