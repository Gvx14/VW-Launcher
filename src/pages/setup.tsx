import { useState } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api, type InstallView } from "@/api";
import { describeError } from "@/lib/error-text";
import mark from "@/assets/logo-mark.png";
import type { Copy, Language } from "@/i18n";

type Theme = "light" | "dark";

const segmentedClass = "mt-2 grid w-full grid-cols-2 rounded-[10px] bg-foreground/[0.045] p-1";
const segmentClass =
  "h-9 w-full gap-2 rounded-[8px] px-2 text-[12px] font-semibold text-foreground/70 hover:bg-transparent hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:text-primary-foreground";

interface SetupError {
  title: string;
  detail?: string;
  retry: () => void;
}

export function SetupPage({
  t,
  language,
  install,
  onLanguage,
  onInstallChange,
  onDone,
}: {
  t: Copy;
  language: Language;
  install: InstallView | null;
  onLanguage: (language: Language) => void;
  onInstallChange: (install: InstallView) => void;
  onDone: () => void;
}) {
  const installData = install?.install ?? null;
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<SetupError | null>(null);

  const applyTheme = (next: Theme) => {
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Ignore: the theme still applies for this session.
    }
    setTheme(next);
  };

  const openPath = async (path: string) => {
    setError(null);
    try {
      await api.openFolder(path);
    } catch (cause) {
      setError({
        title: t.errOpenFolder,
        detail: String(cause),
        retry: () => void openPath(path),
      });
    }
  };

  const browseInstall = async (kind: "fivem" | "game" | "executable") => {
    setError(null);
    try {
      const current =
        kind === "game"
          ? (installData?.game_path ?? installData?.root_dir)
          : kind === "executable"
            ? installData?.executable
            : (installData?.root_dir ?? installData?.app_dir);
      const title =
        kind === "game" ? t.gamePath : kind === "executable" ? t.executable : t.fivemPath;
      const picked = await api.pickPath(kind === "executable" ? "file" : "folder", title, current);
      if (!picked) return;
      let next: InstallView;
      if (kind === "game") {
        next = await api.setGamePath(picked);
      } else {
        const root = kind === "executable" ? picked.replace(/[\\/][^\\/]+$/, "") : picked;
        next = await api.setFiveMRoot(root);
      }
      onInstallChange(next);
    } catch (cause) {
      setError({
        title: t.errSetPath,
        detail: String(cause),
        retry: () => void browseInstall(kind),
      });
    }
  };

  const finish = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.completeSetup();
      onDone();
    } catch (cause) {
      setError({
        title: t.errSystem,
        detail: String(cause),
        retry: () => void finish(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-6 py-4">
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
      <section className="relative w-full max-w-[580px] rounded-[14px] bg-card p-6 shadow-[0_22px_55px_-12px_rgba(0,0,0,0.5)] dark:shadow-[0_22px_55px_-12px_rgba(0,0,0,0.95)] dark:ring-1 dark:ring-foreground/15">
        <div className="flex items-center gap-3">
          <img
            src={mark}
            alt=""
            className="size-6 shrink-0 invert dark:invert-0"
            draggable={false}
          />
          <h1 className="font-display text-[26px] leading-none font-bold tracking-[0.02em] uppercase">
            {t.setupTitle}
          </h1>
        </div>
        <p className="mt-2 text-[12.5px] leading-snug text-foreground/65">{t.setupHint}</p>

        {install && !install.found ? (
          <Alert className="mt-4 items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <AlertTitle>{t.errInstallMissing}</AlertTitle>
              <AlertDescription className="text-[12px] leading-snug">
                {t.setupMissingHint}
              </AlertDescription>
            </div>
          </Alert>
        ) : null}

        <div className="mt-5 flex flex-col gap-1.5">
          <span className="label">{t.setupPathsTitle}</span>
          <Field
            label={t.fivemPath}
            value={installData?.app_dir ?? "—"}
            title={installData?.app_dir ?? ""}
            wrap
            browse={{ label: t.browse, onClick: () => void browseInstall("fivem") }}
            open={
              installData?.app_dir
                ? { label: t.openFolder, onClick: () => void openPath(installData.app_dir) }
                : undefined
            }
          />
          <Field
            label={t.gamePath}
            value={installData?.game_path ?? "—"}
            title={installData?.game_path ?? ""}
            wrap
            browse={
              installData ? { label: t.browse, onClick: () => void browseInstall("game") } : undefined
            }
            open={
              installData?.game_path
                ? {
                    label: t.openFolder,
                    onClick: () => {
                      if (installData?.game_path) void openPath(installData.game_path);
                    },
                  }
                : undefined
            }
          />
          <Field
            label={t.executable}
            value={installData?.executable ?? "—"}
            title={installData?.executable ?? ""}
            wrap
            browse={{ label: t.browse, onClick: () => void browseInstall("executable") }}
            open={
              installData?.root_dir
                ? { label: t.openFolder, onClick: () => void openPath(installData.root_dir) }
                : undefined
            }
          />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <span className="label">{t.setupTheme}</span>
            <ToggleGroup
              type="single"
              spacing={1}
              value={theme}
              onValueChange={(value) => {
                if (value === "light" || value === "dark") applyTheme(value);
              }}
              aria-label={t.setupTheme}
              className={segmentedClass}
            >
              {(["light", "dark"] as const).map((value) => (
                <ToggleGroupItem key={value} value={value} className={segmentClass}>
                  {value === "light" ? (
                    <Sun className="size-3.5" />
                  ) : (
                    <Moon className="size-3.5" />
                  )}
                  {value === "light" ? t.themeLight : t.themeDark}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div>
            <span className="label">{t.setupLanguage}</span>
            <ToggleGroup
              type="single"
              spacing={1}
              value={language}
              onValueChange={(value) => {
                if (value === "th" || value === "en") onLanguage(value);
              }}
              aria-label={t.setupLanguage}
              className={segmentedClass}
            >
              {(["th", "en"] as const).map((value) => (
                <ToggleGroupItem key={value} value={value} className={segmentClass}>
                  {value === "th" ? "ไทย" : "English"}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>

        {error ? (
          <Alert className="mt-4 items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <AlertTitle>{error.title}</AlertTitle>
              {error.detail ? (
                <AlertDescription className="truncate" title={error.detail}>
                  {describeError(error.detail, t)}
                </AlertDescription>
              ) : null}
            </div>
            <Button variant="outline" size="sm" className="rounded-[10px]" onClick={error.retry}>
              {t.retry}
            </Button>
          </Alert>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button className="rounded-[10px]" onClick={() => void finish()} disabled={saving}>
            <Check />
            {saving ? t.setupSaving : t.setupStart}
          </Button>
        </div>
      </section>
    </div>
  );
}
