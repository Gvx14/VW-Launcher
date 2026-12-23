import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import bandPhoto from "@/assets/band-photo.webp";
import { AppIntro } from "@/components/app-intro";
import { PageDock, type Page } from "@/components/page-dock";
import { WindowBar } from "@/components/window-bar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Home } from "@/pages/home";
import { SetupPage } from "@/pages/setup";
import { SystemPage } from "@/pages/system";
import { api, type CheckReport, type Config, type Diagnosis, type InstallView, type LogView, type Status, type UpdateInfo, type UpdateProgress, type UpdateState } from "@/api";
import { dictionaries, type Language } from "@/i18n";
import { buildPresenceGrid, readSamples, recordSample } from "@/lib/presence";
import { describeError } from "@/lib/error-text";
import { buildReport } from "@/lib/report";
import { copyText } from "@/components/ui/copy-button";

const STATUS_POLL_MS = 15_000;

interface Notice {
  code: "play" | "check" | "manifest";
  detail?: string;
}

type Boot = "loading" | "setup" | "intro" | "app";

export default function App() {
  const [boot, setBoot] = useState<Boot>("loading");
  const [language, setLanguage] = useState<Language>("th");
  const [page, setPage] = useState<Page>("home");
  const [config, setConfig] = useState<Config | null>(null);
  const [install, setInstall] = useState<InstallView | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [presence, setPresence] = useState(() => buildPresenceGrid(readSamples()));
  const [refreshing, setRefreshing] = useState(false);
  const [report, setReport] = useState<CheckReport | null>(null);
  const [reportAt, setReportAt] = useState<number | null>(null);
  const [log, setLog] = useState<LogView | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [checking, setChecking] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [systemTab, setSystemTab] = useState("files");
  const [version, setVersion] = useState("");
  const [reportCopied, setReportCopied] = useState(false);
  const [update, setUpdate] = useState<UpdateState>({ status: "idle" });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [windowActive, setWindowActive] = useState(true);

  const t = dictionaries[language];

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Mark the window idle when it is hidden or not focused: CSS animations stop
  // and the status poll pauses, so the launcher costs little while the game runs.
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const idle = document.hidden || !document.hasFocus();
      root.dataset.windowState = idle ? "paused" : "active";
      setWindowActive(!idle);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void api
      .settings()
      .then((settings) => {
        if (cancelled) return;
        setConfig(settings);
        setLanguage(settings.language);
        setBoot(settings.setup_done ? "intro" : "setup");
      })
      .catch(() => {
        if (!cancelled) setBoot("intro");
      });
    void api.installInfo().then((next) => {
      if (!cancelled) setInstall(next);
    });
    void api.appVersion().then(setVersion).catch(() => setVersion(""));
    void loadLog();
    void api.diagnose().then(setDiagnosis).catch(() => setDiagnosis(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll only while the window is in use. When it comes back, fetch at once so
  // the numbers are current before the next interval.
  useEffect(() => {
    if (!windowActive) return;
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const next = await api.status();
        if (!active) return;
        setStatus(next);
        setCheckFailed(false);
        setPresence(buildPresenceGrid(recordSample(next.clients)));
        setCheckedAt(Date.now());
      } catch {
        // A failed check must not stop the timer. Keep the last good time, so
        // the label shows how old the last answer is.
        if (active) {
          setStatus(null);
          setCheckFailed(true);
        }
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const timer = setInterval(poll, STATUS_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [windowActive]);

  const refreshStatus = async () => {
    setRefreshing(true);
    try {
      const next = await api.status();
      setStatus(next);
      setCheckFailed(false);
      setPresence(buildPresenceGrid(recordSample(next.clients)));
      setCheckedAt(Date.now());
    } catch {
      setStatus(null);
      setCheckFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  const loadLog = async () => {
    try {
      setLog(await api.readLog(200));
    } catch {
      setLog(null);
    }
  };

  const refreshLog = async () => {
    await loadLog();
    try {
      setDiagnosis(await api.diagnose());
    } catch {
      setDiagnosis(null);
    }
  };

  const changeLanguage = async (next: Language) => {
    setLanguage(next);
    await api.setLanguage(next);
  };

  const toggleLanguage = () => changeLanguage(language === "th" ? "en" : "th");

  const updateBlocked = update.status === "available" || update.status === "downloading";

  const join = async () => {
    if (updateBlocked) return;
    setJoining(true);
    setNotice(null);
    setJoined(false);
    try {
      await api.play();
      setJoined(true);
      setTimeout(() => setJoined(false), 5000);
    } catch (error) {
      setNotice({ code: "play", detail: String(error) });
    } finally {
      setJoining(false);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey) {
        if (event.key === "1") {
          event.preventDefault();
          setPage("home");
        }
        if (event.key === "2") {
          event.preventDefault();
          setPage("system");
        }
        return;
      }
      if (event.key !== "Enter" || event.repeat || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("button, a, input, textarea, select, [role='dialog']") ||
        target?.isContentEditable
      ) {
        return;
      }
      if (page !== "home" || joining || !status?.online || updateBlocked) return;
      event.preventDefault();
      void join();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, joining, status, join, updateBlocked]);

  const check = async () => {
    setChecking(true);
    setNotice(null);
    try {
      setReport(await api.checkFiles());
      setReportAt(Date.now());
    } catch (error) {
      const detail = String(error);
      setNotice({
        code: /manifest/i.test(detail) ? "manifest" : "check",
        detail,
      });
    } finally {
      setChecking(false);
    }
  };

  const noticeView = notice
    ? {
        text:
          notice.code === "play"
            ? t.errPlay
            : notice.code === "manifest"
              ? t.errManifest
              : t.errCheck,
        detail: notice.code === "manifest" ? undefined : describeError(notice.detail, t),
      }
    : null;

  const retryNotice = () => {
    if (!notice) return;
    if (notice.code === "play") void join();
    else void check();
  };

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let cancelled = false;
    void listen<UpdateProgress>("update-progress", (event) => {
      setUpdate((prev) =>
        prev.status === "downloading"
          ? {
              ...prev,
              stage: event.payload.stage,
              received: event.payload.received,
              total: event.payload.total,
            }
          : prev,
      );
    }).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  const checkUpdate = async (silent = false) => {
    setUpdate({ status: "checking" });
    try {
      const info = await api.updateCheck();
      setUpdate(info.available ? { status: "available", info } : { status: "up-to-date", info });
    } catch (error) {
      setUpdate(silent ? { status: "idle" } : { status: "error", error: String(error) });
    }
  };

  const installUpdate = async (info: UpdateInfo) => {
    setUpdate({ status: "downloading", info, stage: "downloading", received: 0, total: info.size });
    try {
      await api.updateInstall();
    } catch (error) {
      setUpdate({ status: "error", error: String(error) });
    }
  };

  // Check while the opening animation plays, so the result is ready when it ends.
  useEffect(() => {
    if (boot !== "intro") return;
    void checkUpdate(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot]);

  const updatePercent =
    update.status === "downloading" && update.total > 0
      ? Math.min(100, Math.round((update.received / update.total) * 100))
      : 0;

  const updateStatusText =
    update.status === "checking"
      ? t.updateChecking
      : update.status === "up-to-date"
        ? t.updateUpToDate
        : update.status === "available"
          ? t.updateAvailable.replace("{version}", update.info.latest)
          : update.status === "downloading"
            ? t.updateDownloading
            : update.status === "error"
              ? t.updateFailed
              : "";

  const updateErrorDetail =
    update.status === "error" ? update.error.replace(/^update failed:\s*/i, "") : "";

  const applyInstall = (next: InstallView) => {
    setInstall(next);
    setReport(null);
    setReportAt(null);
    void loadLog();
    void api.diagnose().then(setDiagnosis).catch(() => setDiagnosis(null));
  };

  const copyReport = async () => {
    const text = buildReport({
      t,
      language,
      version,
      install,
      config,
      status,
      checkFailed,
      report,
      reportAt,
      log,
      diagnosis,
      now: Date.now(),
    });
    if (await copyText(text)) {
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 1600);
    }
  };

  return (
    <div className="h-screen w-screen bg-transparent">
      <div className="relative isolate flex h-full w-full flex-col overflow-hidden rounded-[6px] border border-foreground/10 bg-background">
        {page === "home" && (boot === "intro" || boot === "app") ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-12 bottom-0 -z-10 overflow-hidden"
          >
            <img
              src={bandPhoto}
              alt=""
              draggable={false}
              className="size-full scale-105 object-cover object-[50%_32%] blur-[4px] brightness-[0.58] saturate-[0.85]"
            />
            {/*
              One photo spans from the top bar to the bottom edge. A theme-coloured
              gradient sits on top of it and fades upward, so the photo shows through
              behind the cards and settles into the theme colour at the bottom.
            */}
            <div className="absolute inset-0 bg-[linear-gradient(to_top,var(--background)_0%,color-mix(in_srgb,var(--background)_90%,transparent)_28%,color-mix(in_srgb,var(--background)_55%,transparent)_52%,transparent_76%)]" />
          </div>
        ) : null}
        <WindowBar
          language={language}
          onToggleLanguage={() => void toggleLanguage()}
          showPreferences={boot !== "setup"}
          t={t}
          updateStatusText={boot === "app" ? updateStatusText : ""}
          updateBusy={
            boot === "app" && (update.status === "checking" || update.status === "downloading")
          }
          onCheckUpdate={() => {
            if (boot === "app") void checkUpdate();
          }}
        />

        {boot === "setup" ? (
          <SetupPage
            t={t}
            language={language}
            install={install}
            onLanguage={(next) => void changeLanguage(next)}
            onInstallChange={applyInstall}
            onDone={() => setBoot("intro")}
          />
        ) : null}

        {boot === "app" && (update.status === "available" || update.status === "error") ? (
          <div className="shrink-0 px-2 pt-2">
            <Alert className="items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <AlertTitle>
                  {update.status === "error"
                    ? t.updateFailed
                    : t.updateAvailable.replace("{version}", update.info.latest)}
                </AlertTitle>
                {update.status === "error" ? (
                  <AlertDescription className="truncate" title={updateErrorDetail}>
                    {updateErrorDetail}
                  </AlertDescription>
                ) : null}
              </div>
              {update.status === "available" ? (
                <Button className="rounded-[10px]" onClick={() => void installUpdate(update.info)}>
                  {t.updateNow}
                </Button>
              ) : null}
            </Alert>
          </div>
        ) : null}

        {boot === "app" && update.status === "downloading" ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm">
            <div className="w-full max-w-[480px] rounded-[14px] border border-border bg-card p-7 shadow-2xl">
              <div className="flex items-center gap-2">
                <span aria-hidden className="size-2 animate-pulse bg-primary" />
                <p className="text-[15px] font-semibold tracking-[0.04em] uppercase">
                  {update.stage === "installing"
                    ? t.updateInstalling
                    : update.stage === "verifying"
                      ? t.updateVerifying
                      : t.updateDownloading}
                </p>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={update.stage === "downloading" ? updatePercent : undefined}
                className="mt-4 h-2 w-full overflow-hidden rounded-full bg-foreground/10"
              >
                {update.stage !== "downloading" ? (
                  <div className="h-full w-full animate-pulse bg-primary" />
                ) : (
                  <div
                    className="h-full bg-primary transition-[width] duration-200"
                    style={{ width: `${updatePercent}%` }}
                  />
                )}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-foreground/60">
                <span>{t.updateRestartHint}</span>
                {update.stage === "downloading" && update.total > 0 ? (
                  <span className="tabular shrink-0">{updatePercent}%</span>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {boot === "intro" || boot === "app" ? (
        <main
          aria-label={page === "home" ? t.navHome : t.navSystem}
          className="flex min-h-0 flex-1 flex-col"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="flex min-h-0 flex-1 flex-col"
            >
          {page === "home" ? (
            <Home
              t={t}
              language={language}
              status={status}
              checkFailed={checkFailed}
              config={config}
              report={report}
              diagnosis={diagnosis}
              presence={presence}
              joining={joining}
              joined={joined}
              checking={checking}
              checkedAt={checkedAt}
              refreshing={refreshing}
              windowActive={windowActive}
              updateBlocked={updateBlocked}
              notice={noticeView}
              onPlay={() => void join()}
              onRetryNotice={retryNotice}
              onRefreshStatus={() => void refreshStatus()}
              onOpenLog={() => {
                setSystemTab("log");
                setPage("system");
              }}
              onOpenFiles={() => {
                setSystemTab("files");
                setPage("system");
                if (!report) void check();
              }}
            />
          ) : (
            <SystemPage
              t={t}
              install={install}
              config={config}
              log={log}
              diagnosis={diagnosis}
              report={report}
              checking={checking}
              reportAt={reportAt}
              tab={systemTab}
              onTabChange={setSystemTab}
              notice={noticeView}
              onCheck={() => void check()}
              onRetryNotice={retryNotice}
              onRefreshLog={() => void refreshLog()}
              reportCopied={reportCopied}
              onCopyReport={() => void copyReport()}
              onInstallChange={applyInstall}
            />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
        ) : null}

        {boot === "intro" || boot === "app" ? (
          <PageDock page={page} onPage={setPage} t={t} />
        ) : null}
        {version ? (
          <span className="tabular pointer-events-none absolute right-4 bottom-4 z-30 text-[10px] font-semibold tracking-[0.14em] text-foreground/45 uppercase select-text">
            v{version}
          </span>
        ) : null}

        <AnimatePresence>
          {boot === "intro" ? (
            <motion.div
              key="intro"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              className="absolute inset-0 z-[100]"
            >
              <AppIntro
                t={t}
                update={update}
                onInstall={(info) => void installUpdate(info)}
                onDone={() => setBoot("app")}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
