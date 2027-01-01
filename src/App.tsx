import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import bandPhoto from "@/assets/band-photo.webp";
import { AppIntro } from "@/components/app-intro";
import { ReleaseNotes, UpdateScreen } from "@/components/update-screen";
import { PageDock, type Page } from "@/components/page-dock";
import { WindowBar } from "@/components/window-bar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Home } from "@/pages/home";
import { SetupPage } from "@/pages/setup";
import { SystemPage } from "@/pages/system";
import { api, type CheckReport, type Config, type Diagnosis, type InstallView, type LogView, type ManifestRefresh, type RepairFileOutcome, type Status, type UpdateFailure, type UpdateInfo, type UpdateProgress, type UpdateState } from "@/api";
import { dictionaries, type Language } from "@/i18n";
import { buildPresenceGrid, readSamples, recordSample } from "@/lib/presence";
import { describeError } from "@/lib/error-text";
import { buildReport } from "@/lib/report";
import { copyText } from "@/components/ui/copy-button";

const FIVEM_URL = "https://fivem.net/";
const STATUS_POLL_MS = 15_000;
const STATUS_POLL_FAST_MS = 5_000;
const STARTING_LIMIT_MS = 120_000;
const REPORT_FRESH_MS = 60_000;

interface Notice {
  code: "play" | "check" | "manifest";
  detail?: string;
}

type Boot = "loading" | "setup" | "intro" | "check" | "app";

const VERSION_STORE_KEY = "vw-last-version";

/** True when `a` is a newer dotted version than `b`. */
function isNewerVersion(a: string, b: string): boolean {
  const pa = a.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const pb = b.split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

export default function App() {
  const [boot, setBoot] = useState<Boot>("loading");
  const [language, setLanguage] = useState<Language>("th");
  const [page, setPage] = useState<Page>("home");
  const [config, setConfig] = useState<Config | null>(null);
  const [install, setInstall] = useState<InstallView | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [startingSince, setStartingSince] = useState<number | null>(null);
  const [startingStale, setStartingStale] = useState(false);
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
  const [preflightChecking, setPreflightChecking] = useState(false);
  const [preflight, setPreflight] = useState<CheckReport | null>(null);
  const [preflightOpen, setPreflightOpen] = useState(false);
  const preflightPrimaryRef = useRef<HTMLButtonElement>(null);
  const pendingCheckRef = useRef<Promise<CheckReport | null> | null>(null);
  const [joined, setJoined] = useState(false);
  const [systemTab, setSystemTab] = useState("files");
  const [version, setVersion] = useState("");
  const [reportCopied, setReportCopied] = useState(false);
  const [update, setUpdate] = useState<UpdateState>({ status: "idle" });
  const [updateAlertOpen, setUpdateAlertOpen] = useState(false);
  const [updateFailure, setUpdateFailure] = useState<UpdateFailure | null>(null);
  const [changelog, setChangelog] = useState<{ version: string; notes: string } | null>(null);
  const changelogCheckedRef = useRef(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [manifestBusy, setManifestBusy] = useState(false);
  const [manifestNotice, setManifestNotice] = useState<{
    code: "updated" | "current" | "error";
    build?: number | null;
    detail?: string;
  } | null>(null);
  const [fileOutcome, setFileOutcome] = useState<RepairFileOutcome | null>(null);
  const [fileRepairBusy, setFileRepairBusy] = useState(false);
  const [startingFiveM, setStartingFiveM] = useState(false);
  const [repairStarted, setRepairStarted] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);
  const [preflightStaleGaveUp, setPreflightStaleGaveUp] = useState(false);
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
    void api
      .appVersion()
      .catch(() => "")
      .then((current) => {
        if (cancelled) return;
        setVersion(current);
        return api
          .updateFailure()
          .then((failure) => {
            if (cancelled) return;
            // A marker for the version that is already installed is stale
            // (for example, the player installed the update by hand): hide
            // the dialog and clear the marker.
            if (failure && failure.version === current) {
              void api.clearUpdateFailure().catch(() => undefined);
              return;
            }
            setUpdateFailure(failure);
          })
          .catch(() => undefined);
      });
    void loadLog();
    void api.diagnose().then(setDiagnosis).catch(() => setDiagnosis(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll only while the window is in use. When it comes back, fetch at once so
  // the numbers are current before the next interval. While the server is not
  // online (offline or starting), poll faster so the change shows sooner.
  const statusPollMs = status?.online ? STATUS_POLL_MS : STATUS_POLL_FAST_MS;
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
    const timer = setInterval(poll, statusPollMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [windowActive, statusPollMs]);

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

  // The server can answer on its game port without ever being listed on
  // Cfx.re. Show "Starting" only for a short time, then show the real state.
  useEffect(() => {
    if (!status?.starting) {
      setStartingSince(null);
      setStartingStale(false);
      return;
    }
    if (startingSince === null) {
      setStartingSince(Date.now());
      return;
    }
    const remaining = STARTING_LIMIT_MS - (Date.now() - startingSince);
    if (remaining <= 0) {
      setStartingStale(true);
      return;
    }
    const timer = setTimeout(() => setStartingStale(true), remaining);
    return () => clearTimeout(timer);
  }, [status?.starting, startingSince]);

  const updateBlocked = update.status === "available" || update.status === "downloading";

  const launchFiveM = async () => {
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

  const join = async () => {
    if (updateBlocked || joining || preflightChecking) return;
    setNotice(null);
    const pending = pendingCheckRef.current;
    const fresh =
      report && reportAt !== null && Date.now() - reportAt <= REPORT_FRESH_MS ? report : null;
    let result: CheckReport | null = pending ? null : fresh;
    if (pending || !fresh) {
      setPreflightChecking(true);
      try {
        if (pending) {
          // A file check is already running: wait for it and use its result.
          result = await pending;
        } else {
          result = await api.checkFiles(false);
          setReport(result);
          setReportAt(Date.now());
        }
      } catch {
        // The quick check is a guard only: if it cannot run, let FiveM start.
        result = null;
      } finally {
        setPreflightChecking(false);
      }
      if (!result) result = fresh;
    }
    if (result && (result.missing.length + result.changed.length > 0 || result.stale_manifest)) {
      setPreflightError(null);
      setManifestNotice(null);
      setPreflightStaleGaveUp(false);
      setPreflight(result);
      setPreflightOpen(true);
      return;
    }
    await launchFiveM();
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
      if (
        boot !== "app" ||
        page !== "home" ||
        joining ||
        preflightChecking ||
        !status?.online ||
        updateBlocked
      )
        return;
      event.preventDefault();
      void join();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [boot, page, joining, preflightChecking, status, join, updateBlocked]);

  const check = async () => {
    setChecking(true);
    setNotice(null);
    setRepairStarted(false);
    const run = api.checkFiles().then(
      (result) => {
        setReport(result);
        setReportAt(Date.now());
        return result;
      },
      (error) => {
        const detail = String(error);
        setNotice({
          code: /manifest/i.test(detail) ? "manifest" : "check",
          detail,
        });
        return null;
      },
    );
    pendingCheckRef.current = run;
    try {
      await run;
    } finally {
      if (pendingCheckRef.current === run) pendingCheckRef.current = null;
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

  const openRepair = () => {
    setPreflightOpen(false);
    setPreflightError(null);
    setSystemTab("repair");
    setPage("system");
  };

  const openFiveMSite = async () => {
    setPreflightError(null);
    try {
      await api.openUrl(FIVEM_URL);
    } catch (error) {
      setPreflightError(String(error));
    }
  };

  const runPreflightPrimary = async () => {
    if (preflightBusy) return;
    if (preflightStaleGaveUpNow) {
      setPreflightOpen(false);
      void launchFiveM();
      return;
    }
    if (preflightProblems === 0) {
      // Stale manifest: refresh, re-check, and say what happened in the dialog.
      setPreflightError(null);
      const refreshed = await refreshManifest(true, false);
      if (!refreshed) {
        setPreflightError(t.manifestFailed);
        return;
      }
      const next = await api.checkFiles(false).catch(() => null);
      if (next) {
        setReport(next);
        setReportAt(Date.now());
        setPreflight(next);
        if (!next.stale_manifest && next.missing.length + next.changed.length === 0) {
          setPreflightOpen(false);
          return;
        }
      }
      setPreflightStaleGaveUp(true);
      return;
    }
    if (preflightChanged === 0) {
      openRepair();
      return;
    }
    setPreflightError(null);
    try {
      await backupGameFiles();
      setPreflightOpen(false);
      setSystemTab("repair");
      setPage("system");
    } catch (error) {
      setPreflightError(String(error));
    }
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

  const checkUpdate = async () => {
    setUpdate({ status: "checking" });
    try {
      const info = await api.updateCheck();
      setUpdate(info.available ? { status: "available", info } : { status: "up-to-date", info });
    } catch (error) {
      setUpdate({ status: "error", error: String(error) });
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

  // Clear the failed-install marker only after the player closes the dialog.
  const dismissUpdateFailure = () => {
    setUpdateFailure(null);
    void api.clearUpdateFailure().catch(() => undefined);
  };

  const backupGameFiles = async (): Promise<RepairFileOutcome> => {
    setFileRepairBusy(true);
    try {
      const outcome = await api.repairGameFiles();
      setFileOutcome(outcome);
      setReport(null);
      setReportAt(null);
      setRepairStarted(false);
      return outcome;
    } finally {
      setFileRepairBusy(false);
    }
  };

  const startFiveM = async () => {
    setStartingFiveM(true);
    setNotice(null);
    try {
      await api.startFiveM();
      setRepairStarted(true);
    } finally {
      setStartingFiveM(false);
    }
  };

  const refreshManifest = async (
    manual = false,
    recheck = true,
  ): Promise<ManifestRefresh | null> => {
    if (manual) {
      setManifestBusy(true);
      setManifestNotice(null);
    }
    try {
      const result = await api.refreshManifest(manual);
      if (result.updated) {
        setReport(null);
        setReportAt(null);
        if (manual && recheck) void check();
      }
      if (manual) {
        setManifestNotice(
          result.updated
            ? { code: "updated", build: result.build }
            : { code: "current", build: result.build },
        );
      }
      return result;
    } catch (error) {
      if (manual) setManifestNotice({ code: "error", detail: String(error) });
      return null;
    } finally {
      if (manual) setManifestBusy(false);
    }
  };

  // After the intro, check for a new version before the app opens.
  useEffect(() => {
    if (boot !== "check") return;
    void checkUpdate();
    void refreshManifest(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot]);

  // Leave the check screen when the version check has an answer. A failed
  // check stays on the screen so the player can retry or skip.
  useEffect(() => {
    if (boot !== "check") return;
    if (update.status === "up-to-date" || update.status === "available") {
      setBoot("app");
    }
  }, [boot, update.status]);

  // Show the new-version alert as soon as the app opens with an update ready.
  // Wait while the failed-install dialog is open so two dialogs do not stack.
  useEffect(() => {
    if (boot === "app" && update.status === "available" && !updateFailure) {
      setUpdateAlertOpen(true);
    } else if (update.status !== "available") {
      setUpdateAlertOpen(false);
    }
  }, [boot, update.status, updateFailure]);

  // After a self-update the version changes: show that release's notes once.
  // Use only an up-to-date answer, because its notes belong to the running
  // version; notes for an available update belong to a version not installed yet.
  useEffect(() => {
    if (boot !== "app" || !version || changelogCheckedRef.current) return;
    if (update.status !== "up-to-date") return;
    changelogCheckedRef.current = true;
    let previous: string | null = null;
    try {
      previous = localStorage.getItem(VERSION_STORE_KEY);
      localStorage.setItem(VERSION_STORE_KEY, version);
    } catch {
      return;
    }
    // Show the notes when the version is newer than the saved one. A first run
    // with no saved version also shows them, so users coming from a build
    // without the saved key (e.g. 1.2.4 to 1.2.5) still see what changed.
    const upgraded = previous === null || (previous !== version && isNewerVersion(version, previous));
    if (upgraded) {
      const notes = update.info.notes.trim();
      if (notes) setChangelog({ version, notes });
    }
  }, [boot, version, update]);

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

  const preflightProblems = preflight ? preflight.missing.length + preflight.changed.length : 0;
  const preflightChanged = preflight ? preflight.changed.length : 0;
  const preflightBusy = fileRepairBusy || manifestBusy;
  /** Stale only, and the release manifest is still for another build. */
  const preflightStaleGaveUpNow = preflightProblems === 0 && preflightStaleGaveUp;
  const preflightText = preflight
    ? [
        preflightProblems > 0
          ? t.preflightProblems
              .replace("{missing}", String(preflight.missing.length))
              .replace("{changed}", String(preflight.changed.length))
          : null,
        preflight.stale_manifest
          ? t.preflightStale
              .replace("{manifest}", String(preflight.manifest_build ?? "—"))
              .replace("{game}", String(install?.install?.default_build ?? "—"))
          : null,
      ]
        .filter(Boolean)
        .join(" ")
    : "";
  const preflightSteps = [
    t.gameRepairStep1,
    preflightChanged > 0 ? t.gameRepairStep2 : null,
    t.gameRepairStep3,
    t.gameRepairStep4,
    t.gameRepairStep5,
  ].filter((step): step is string => step !== null);
  const updateAlertVersion =
    update.status === "available" ? update.info.latest : "";
  const updateAlertNotes =
    update.status === "available" ? update.info.notes.trim() : "";
  const preflightPrimaryLabel = preflightBusy
    ? preflightProblems === 0
      ? t.manifestRefreshing
      : t.gameRepairBackingUp
    : preflightStaleGaveUpNow
      ? t.preflightContinue
      : preflightProblems === 0
        ? t.manifestRefresh
        : preflightChanged > 0
          ? t.preflightBackup
          : t.preflightRepair;

  const applyInstall = (next: InstallView) => {
    setInstall(next);
    setReport(null);
    setReportAt(null);
    setFileOutcome(null);
    setRepairStarted(false);
    setPreflightError(null);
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
          updateAvailable={boot === "app" && update.status === "available"}
          onUpdateClick={() => {
            if (boot !== "app") return;
            if (update.status === "available") void installUpdate(update.info);
            else void checkUpdate();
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

        {boot === "app" && update.status === "error" ? (
          <div className="shrink-0 px-2 pt-2">
            <Alert className="items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <AlertTitle>{t.updateFailed}</AlertTitle>
                <AlertDescription className="truncate" title={updateErrorDetail}>
                  {updateErrorDetail}
                </AlertDescription>
              </div>
            </Alert>
          </div>
        ) : null}

        {update.status === "downloading" ? (
          <div className="absolute inset-0 z-[90] flex flex-col bg-background">
            <UpdateScreen t={t} stage={update.stage} percent={updatePercent} />
          </div>
        ) : null}

        {boot === "check" ? (
          <main className="flex min-h-0 flex-1 flex-col">
            <UpdateScreen
              t={t}
              stage="checking"
              percent={0}
              error={update.status === "error" ? updateErrorDetail : null}
              onRetry={() => void checkUpdate()}
              onSkip={() => setBoot("app")}
            />
          </main>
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
              startingStale={startingStale}
              checkFailed={checkFailed}
              config={config}
              report={report}
              diagnosis={diagnosis}
              presence={presence}
              joining={joining}
              preflightChecking={preflightChecking}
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
              manifestBusy={manifestBusy}
              manifestNotice={manifestNotice}
              onRefreshManifest={() => void refreshManifest(true)}
              onInstallChange={applyInstall}
              fileOutcome={fileOutcome}
              fileRepairBusy={fileRepairBusy}
              startingFiveM={startingFiveM}
              repairStarted={repairStarted}
              onBackupFiles={async () => {
                await backupGameFiles();
              }}
              onStartFiveM={startFiveM}
              onFilesChanged={() => {
                setReport(null);
                setReportAt(null);
              }}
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
              <AppIntro onDone={() => setBoot("check")} />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <Dialog
          open={updateFailure !== null && boot === "app"}
          onOpenChange={(open) => {
            if (!open) dismissUpdateFailure();
          }}
        >
          <DialogContent
            className="rounded-2xl shadow-xl sm:max-w-lg"
            closeLabel={t.closeDialog}
          >
            <DialogHeader>
              <DialogTitle>{t.updateFailed}</DialogTitle>
              <DialogDescription>
                {updateFailure
                  ? t.updateRolledBack.replace("{version}", updateFailure.version)
                  : null}
              </DialogDescription>
            </DialogHeader>
            {updateFailure ? (
              <p className="text-[11.5px] text-foreground/60">
                {t.updateExitCode.replace("{n}", String(updateFailure.code))}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                variant="outline"
                className="rounded-lg"
                onClick={dismissUpdateFailure}
              >
                {t.closeDialog}
              </Button>
              <Button
                className="rounded-lg"
                onClick={() => {
                  dismissUpdateFailure();
                  // An update that is already known opens its alert without a new check.
                  if (update.status !== "available") void checkUpdate();
                }}
              >
                {t.retry}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={updateAlertOpen} onOpenChange={setUpdateAlertOpen}>
          <DialogContent
            className="rounded-2xl shadow-xl sm:max-w-lg"
            closeLabel={t.closeDialog}
          >
            <DialogHeader>
              <DialogTitle>
                {t.updateAvailable.replace("{version}", updateAlertVersion)}
              </DialogTitle>
              <DialogDescription>{t.updateAlertBody}</DialogDescription>
            </DialogHeader>
            {updateAlertNotes ? (
              <div className="flex flex-col gap-1.5">
                <span className="label">{t.updateNotesTitle}</span>
                <ReleaseNotes notes={updateAlertNotes} />
              </div>
            ) : null}
            <DialogFooter>
              <Button
                variant="outline"
                className="rounded-lg"
                onClick={() => setUpdateAlertOpen(false)}
              >
                {t.updateLater}
              </Button>
              <Button
                className="rounded-lg"
                onClick={() => {
                  if (update.status !== "available") return;
                  setUpdateAlertOpen(false);
                  void installUpdate(update.info);
                }}
              >
                {t.updateNow}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={changelog !== null}
          onOpenChange={(open) => {
            if (!open) setChangelog(null);
          }}
        >
          <DialogContent
            className="rounded-2xl shadow-xl sm:max-w-lg"
            closeLabel={t.closeDialog}
          >
            <DialogHeader>
              <DialogTitle>
                {t.changelogTitle.replace("{version}", changelog?.version ?? version)}
              </DialogTitle>
              <DialogDescription>{t.updateNotesTitle}</DialogDescription>
            </DialogHeader>
            {changelog ? <ReleaseNotes notes={changelog.notes} /> : null}
            <DialogFooter>
              <Button className="rounded-lg" onClick={() => setChangelog(null)}>
                {t.closeDialog}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={preflightOpen}
          onOpenChange={(open) => {
            setPreflightOpen(open);
            if (!open) {
              setPreflightError(null);
              setPreflightStaleGaveUp(false);
            }
          }}
        >
          <DialogContent
            className="rounded-2xl shadow-xl sm:max-w-lg"
            closeLabel={t.closeDialog}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              preflightPrimaryRef.current?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{t.preflightTitle}</DialogTitle>
              <DialogDescription>{preflightText}</DialogDescription>
            </DialogHeader>
            {preflight && preflightProblems > 0 ? (
              <>
                <ul className="flex max-h-[104px] flex-col gap-1 overflow-y-auto rounded-lg border border-border px-3 py-2">
                  {preflight.missing.map((path) => (
                    <li key={`missing-${path}`} className="flex items-center gap-2">
                      <span className="label shrink-0 text-signal">{t.missing}</span>
                      <span
                        className="truncate font-mono text-[11px] text-foreground/65 select-text"
                        title={path}
                      >
                        {path}
                      </span>
                    </li>
                  ))}
                  {preflight.changed.map((path) => (
                    <li key={`changed-${path}`} className="flex items-center gap-2">
                      <span className="label shrink-0 text-foreground/50">{t.changed}</span>
                      <span
                        className="truncate font-mono text-[11px] text-foreground/65 select-text"
                        title={path}
                      >
                        {path}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="rounded-xl border border-border bg-card/40 px-3 py-2.5">
                  <p className="label">{t.preflightFixSteps}</p>
                  <ol className="mt-2 flex flex-col gap-1 text-[11.5px] leading-snug text-foreground/65">
                    {preflightSteps.map((step, index) => (
                      <li key={step} className="flex gap-2">
                        <span aria-hidden className="tabular shrink-0 text-foreground/35">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2 text-[11px] leading-snug text-foreground/50">
                    {t.gameRepairGtaNote}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 rounded-lg"
                    onClick={() => void openFiveMSite()}
                  >
                    {t.gameRepairOpenSite}
                  </Button>
                </div>
              </>
            ) : null}
            {preflightStaleGaveUpNow && preflight ? (
              <p className="rounded-lg border border-border px-3 py-2 text-[11.5px] leading-snug text-foreground/70">
                {t.preflightManifestOlder
                  .replace("{manifest}", String(preflight.manifest_build ?? "—"))
                  .replace("{game}", String(install?.install?.default_build ?? "—"))}
              </p>
            ) : null}
            {preflightError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 px-3 py-2 text-[11.5px] leading-snug text-destructive"
              >
                {describeError(preflightError, t) ?? t.errSystem}
              </div>
            ) : null}
            <DialogFooter className="flex-wrap">
              <Button variant="outline" className="rounded-lg" onClick={() => setPreflightOpen(false)}>
                {t.cancel}
              </Button>
              {preflightProblems > 0 && preflightChanged > 0 ? (
                <Button variant="outline" className="rounded-lg" onClick={openRepair}>
                  {t.preflightRepair}
                </Button>
              ) : null}
              {!preflightStaleGaveUpNow ? (
                <Button
                  variant="outline"
                  className="rounded-lg"
                  onClick={() => {
                    setPreflightOpen(false);
                    void launchFiveM();
                  }}
                >
                  {t.preflightContinue}
                </Button>
              ) : null}
              <Button
                ref={preflightPrimaryRef}
                className="rounded-lg"
                disabled={preflightBusy}
                onClick={() => void runPreflightPrimary()}
              >
                {preflightPrimaryLabel}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
