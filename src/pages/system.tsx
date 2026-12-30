import { useState } from "react";
import { Check, Copy as CopyIcon, ExternalLink, FolderOpen, Play, RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThaiText } from "@/components/ui/thai-text";
import {
  api,
  type CheckReport,
  type Config,
  type Diagnosis,
  type InstallView,
  type LogView,
  type RepairFileOutcome,
  type RepairOutcome,
  type RepairPlan,
} from "@/api";
import { describeError } from "@/lib/error-text";
import { cn } from "@/lib/utils";
import type { Copy } from "@/i18n";

const RESHADE_URL = "https://reshade.me/";
const FIVEM_URL = "https://fivem.net/";

type ErrorCode =
  | "openFolder"
  | "openUrl"
  | "repairPlan"
  | "repairApply"
  | "repairStart"
  | "setPath";

const errorText = (code: ErrorCode, t: Copy) =>
  code === "openFolder"
    ? t.errOpenFolder
    : code === "openUrl"
      ? t.errOpenUrl
      : code === "repairPlan"
        ? t.errRepairPlan
        : code === "repairStart"
          ? t.errPlay
          : code === "setPath"
            ? t.errSetPath
            : t.errRepairApply;

export function SystemPage({
  t,
  install,
  config,
  log,
  diagnosis,
  report,
  checking,
  reportAt,
  tab,
  onTabChange,
  notice,
  onCheck,
  onRetryNotice,
  onRefreshLog,
  reportCopied,
  onCopyReport,
  manifestBusy,
  manifestNotice,
  onRefreshManifest,
  onInstallChange,
  fileOutcome,
  fileRepairBusy,
  startingFiveM,
  repairStarted,
  onBackupFiles,
  onStartFiveM,
  onFilesChanged,
}: {
  t: Copy;
  install: InstallView | null;
  config: Config | null;
  log: LogView | null;
  diagnosis: Diagnosis | null;
  report: CheckReport | null;
  checking: boolean;
  reportAt: number | null;
  tab: string;
  onTabChange: (tab: string) => void;
  notice: { text: string; detail?: string } | null;
  onCheck: () => void;
  onRetryNotice: () => void;
  onRefreshLog: () => void;
  reportCopied: boolean;
  onCopyReport: () => void;
  manifestBusy: boolean;
  manifestNotice: { code: "updated" | "current" | "error"; build?: number | null; detail?: string } | null;
  onRefreshManifest: () => void;
  onInstallChange: (install: InstallView) => void;
  fileOutcome: RepairFileOutcome | null;
  fileRepairBusy: boolean;
  startingFiveM: boolean;
  repairStarted: boolean;
  onBackupFiles: () => Promise<void>;
  onStartFiveM: () => Promise<void>;
  onFilesChanged: () => void;
}) {
  const [plan, setPlan] = useState<RepairPlan | null>(null);
  const [planning, setPlanning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [outcome, setOutcome] = useState<RepairOutcome | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<{ code: ErrorCode; detail?: string; retry: () => void } | null>(
    null,
  );

  const installData = install?.install ?? null;
  const findings = diagnosis?.findings ?? [];
  const problems = report ? report.missing.length + report.changed.length : 0;
  const logName = log?.path.split(/[\\/]/).pop() ?? "—";
  const modsPath = installData ? `${installData.app_dir}\\plugins` : "FiveM.app\\plugins";

  const openPath = async (path: string) => {
    setError(null);
    try {
      await api.openFolder(path);
    } catch (cause) {
      setError({
        code: "openFolder",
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
        const root =
          kind === "executable"
            ? picked.replace(/[\\/][^\\/]+$/, "")
            : picked;
        next = await api.setFiveMRoot(root);
      }
      onInstallChange(next);
    } catch (cause) {
      setError({
        code: "setPath",
        detail: String(cause),
        retry: () => void browseInstall(kind),
      });
    }
  };

  const openLink = async (url: string) => {
    setError(null);
    try {
      await api.openUrl(url);
    } catch (cause) {
      setError({ code: "openUrl", detail: String(cause), retry: () => void openLink(url) });
    }
  };

  const buildPlan = async () => {
    setPlanning(true);
    setError(null);
    setOutcome(null);
    try {
      setPlan(await api.repairPlan());
    } catch (cause) {
      setError({ code: "repairPlan", detail: String(cause), retry: () => void buildPlan() });
    } finally {
      setPlanning(false);
    }
  };

  const applyPlan = async () => {
    setApplying(true);
    setError(null);
    try {
      setOutcome(await api.repairApply());
      setPlan(null);
      setConfirmOpen(false);
      onFilesChanged();
    } catch (cause) {
      setError({
        code: "repairApply",
        detail: String(cause),
        retry: () => setConfirmOpen(true),
      });
    } finally {
      setApplying(false);
    }
  };

  const backupFiles = async () => {
    setError(null);
    try {
      await onBackupFiles();
    } catch (cause) {
      setError({
        code: "repairApply",
        detail: String(cause),
        retry: () => void backupFiles(),
      });
    }
  };

  const startFiveM = async () => {
    setError(null);
    try {
      await onStartFiveM();
    } catch (cause) {
      setError({ code: "repairStart", detail: String(cause), retry: () => void startFiveM() });
    }
  };

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="flex h-full min-h-0 flex-col gap-0">
      <header className="flex shrink-0 items-end justify-between gap-6 border-b border-border px-7 pt-5">
        <div className="min-w-0 pb-3">
          <h1 className="font-display text-[30px] leading-none font-bold uppercase tracking-[0.02em]">
            {t.systemTitle}
          </h1>
          <p className="mt-1.5 truncate text-[12px] text-foreground/65">{t.systemHint}</p>
        </div>
        <div className="flex shrink-0 items-end gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onCopyReport}
            className="mb-2"
            title={t.reportCopy}
          >
            {reportCopied ? <Check /> : <CopyIcon />}
            {reportCopied ? t.reportCopied : t.reportCopy}
          </Button>
          <TabsList variant="line" className="-mb-px h-9 shrink-0">
            <TabsTrigger value="files">{t.tabFiles}</TabsTrigger>
            <TabsTrigger value="mods">{t.tabMods}</TabsTrigger>
            <TabsTrigger value="reshade">{t.tabReshade}</TabsTrigger>
            <TabsTrigger value="log">{t.tabLog}</TabsTrigger>
            <TabsTrigger value="repair">{t.tabRepair}</TabsTrigger>
          </TabsList>
        </div>
      </header>

      {notice && (
        <Alert className="border-x-0 border-t-0">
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
      )}

      {error && (
        <Alert className="border-x-0 border-t-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <AlertTitle>{errorText(error.code, t)}</AlertTitle>
            {error.detail && (
              <AlertDescription className="truncate" title={error.detail}>
                {describeError(error.detail, t)}
              </AlertDescription>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={error.retry}>
            {t.retry}
          </Button>
        </Alert>
      )}

      <div className="m-2 min-h-0 flex-1 overflow-hidden rounded-xl bg-card">
        <TabsContent value="files" className="h-full">
          <div className="flex h-full min-h-0 flex-col">
            <section className="shrink-0 border-b border-border px-7 pt-4 pb-3">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase">{t.reportTitle}</h2>
                  <p className="mt-1 text-[12px] text-foreground/65">{t.filesHint}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onRefreshManifest}
                    disabled={manifestBusy}
                  >
                    <RefreshCw className={cn(manifestBusy && "animate-spin")} />
                    {manifestBusy ? t.manifestRefreshing : t.manifestRefresh}
                  </Button>
                  <Button size="sm" onClick={onCheck} disabled={checking}>
                    <RefreshCw className={cn(checking && "animate-spin")} />
                    {checking ? t.checking : t.check}
                  </Button>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between gap-6 border-t border-border pt-4">
                <div className="min-w-0">
                  {report ? (
                    <p
                      className={cn(
                        "font-display text-[34px] leading-none font-bold uppercase",
                        problems > 0 && "text-signal",
                      )}
                    >
                      {problems === 0
                        ? t.allGood
                        : `${t.missing} ${report.missing.length} · ${t.changed} ${report.changed.length}`}
                    </p>
                  ) : (
                    <p className="font-display text-[26px] leading-none font-bold text-foreground/30 uppercase">
                      {t.notChecked}
                    </p>
                  )}
                  {report?.stale_manifest && (
                    <p className="mt-2 text-[11.5px] text-signal/90">
                      {t.staleManifest
                        .replace("{manifest}", String(report.manifest_build ?? "—"))
                        .replace("{game}", String(installData?.default_build ?? "—"))}
                    </p>
                  )}
                  {manifestNotice && (
                    <p
                      className={cn(
                        "mt-2 text-[11.5px]",
                        manifestNotice.code === "error" ? "text-signal/90" : "text-foreground/65",
                      )}
                      title={manifestNotice.detail}
                    >
                      {manifestNotice.code === "updated"
                        ? t.manifestUpdated.replace("{build}", String(manifestNotice.build ?? "—"))
                        : manifestNotice.code === "current"
                          ? t.manifestCurrent
                          : `${t.manifestFailed}${manifestNotice.detail ? `: ${describeError(manifestNotice.detail, t)}` : ""}`}
                    </p>
                  )}
                  {!report && (
                    <p className="mt-2 max-w-[52ch] text-[12px] leading-snug text-foreground/65">
                      {t.filesCheckedHint}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  {report && (
                    <ThaiText className="tabular block text-[11px] tracking-[0.12em] text-foreground/65 uppercase">
                      {report.checked} {t.files}
                    </ThaiText>
                  )}
                  <span className="tabular mt-1 block text-[12px] text-foreground/60">
                    {reportAt
                      ? `${t.checkedOn} ${new Date(reportAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                      : t.neverChecked}
                  </span>
                </div>
              </div>

              {report && problems > 0 && (
                <ul className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1.5 border-t border-border pt-3">
                  {[...report.missing, ...report.changed].slice(0, 10).map((path) => (
                    <li key={path} className="flex items-center gap-2 text-[11px] text-foreground/60">
                      <span aria-hidden className="h-2.5 w-px shrink-0 bg-signal/70" />
                      <span className="truncate select-text" title={path}>
                        {path}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex min-h-0 flex-1 flex-col px-7 pt-4 pb-3">
              <h2 className="label">{t.pathsTitle}</h2>
              {install && !install.found ? (
                <Alert className="mt-2 items-start">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <AlertTitle>{t.errInstallMissing}</AlertTitle>
                    <AlertDescription className="text-[12px] leading-snug">
                      {t.setupMissingHint}
                    </AlertDescription>
                  </div>
                </Alert>
              ) : null}
              <dl className="mt-2 grid min-h-0 flex-1 grid-cols-2 content-evenly gap-x-12 gap-y-1">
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
                    installData
                      ? { label: t.browse, onClick: () => void browseInstall("game") }
                      : undefined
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
                <Field
                  label={t.edition}
                  value={installData?.edition === "enhanced" ? "Enhanced" : "Legacy"}
                />
                <Field label={t.build} value={String(installData?.default_build ?? "—")} />
                <Field
                  label={t.host}
                  value={config?.server.host ?? "—"}
                  copy={{ label: t.copyPath, done: t.copied }}
                />
              </dl>
              <div className="mt-auto flex items-center justify-between gap-4 border-t border-border pt-4">
                <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-foreground/60">
                  {t.pathsHint}
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!installData?.app_dir}
                    onClick={() => installData?.app_dir && void openPath(installData.app_dir)}
                  >
                    <FolderOpen />
                    {t.openFivemFolder}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="mods" className="h-full">
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyTitle>{t.modsTitle}</EmptyTitle>
              <EmptyDescription>{t.modsBody}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <code
                className="w-full break-all border border-border px-3 py-2 text-left text-[11px] text-foreground/60 select-text"
                title={modsPath}
              >
                {modsPath}
              </code>
              <Button variant="outline" onClick={() => void openPath(modsPath)}>
                <FolderOpen />
                {t.modsOpenFolder}
              </Button>
            </EmptyContent>
          </Empty>
        </TabsContent>

        <TabsContent value="reshade" className="h-full">
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyTitle>{t.reshadeTitle}</EmptyTitle>
              <EmptyDescription>{t.reshadeBody}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={() => void openLink(RESHADE_URL)}>
                <ExternalLink />
                {t.reshadeGuide}
              </Button>
              <p className="max-w-[46ch] text-[12px] leading-snug text-foreground/60">{t.reshadeGuideHint}</p>
            </EmptyContent>
          </Empty>
        </TabsContent>

        <TabsContent value="log" className="h-full">
          <div className="grid h-full grid-cols-[minmax(0,1fr)_360px]">
            <section className="flex min-h-0 flex-col border-r border-border px-7 py-6">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase">{t.diagnosis}</h2>
                  <p className="mt-1 text-[12px] text-foreground/65">{t.logHint}</p>
                </div>
                <Button variant="outline" size="sm" onClick={onRefreshLog}>
                  <RefreshCw />
                  {t.refresh}
                </Button>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
                <span aria-hidden className="size-1 bg-primary/70" />
                <code className="truncate text-[11px] text-foreground/60 select-text" title={log?.path ?? ""}>
                  {logName}
                </code>
              </div>

              <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
                {findings.length === 0 ? (
                  <p className="flex items-center gap-2 text-[13px] text-foreground/70">
                    <ShieldCheck className="size-3.5 shrink-0 text-primary" />
                    {t.noFindings}
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {findings.map((finding) => (
                      <li
                        key={finding.rule}
                        className="flex flex-col gap-1 border-b border-border py-3 first:pt-0 last:border-0"
                      >
                        <span className="text-[13px] font-medium text-signal">
                          {t.rules[finding.rule] ?? finding.rule}
                        </span>
                        <ul className="mt-0.5 flex flex-col gap-1">
                          {finding.evidence.slice(0, 3).map((line, index) => (
                            <li
                              key={index}
                              className="font-mono text-[12px] leading-relaxed break-all text-foreground/60 select-text"
                            >
                              {line}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <ThaiText
                as="p"
                className="tabular mt-3 shrink-0 border-t border-border pt-3 text-[11px] tracking-[0.12em] text-foreground/60 uppercase"
              >
                {diagnosis?.lines_inspected ?? 0} {t.lines}
              </ThaiText>
            </section>

            <section className="flex min-h-0 flex-col px-5 py-6">
              <h2 className="label">{t.logTitle}</h2>
              <pre className="mt-3 min-h-0 flex-1 overflow-auto border border-border bg-background p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-foreground/65 select-text">
                {log ? log.lines.slice(-200).join("\n") : t.noLog}
              </pre>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="repair" className="h-full">
          <div className="grid h-full grid-cols-[minmax(0,1fr)_320px]">
            <section className="flex min-h-0 flex-col border-r border-border px-7 py-6">
              <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase">{t.repairTitle}</h2>
              <p className="mt-1 text-[12px] leading-snug text-foreground/65">{t.repairBody}</p>

              <div className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-border pt-4">
                <div className="flex flex-col gap-2">
                  <h3 className="label">{t.gameFilesSection}</h3>
                  {!report && !checking && !fileOutcome && !repairStarted ? (
                    <p className="text-[12px] leading-snug text-foreground/60">{t.gameRepairCheckFirst}</p>
                  ) : null}
                  {report && problems === 0 ? (
                    <p className="flex items-center gap-2 text-[13px] text-foreground/70">
                      <ShieldCheck className="size-3.5 shrink-0 text-primary" />
                      {t.allGood}
                    </p>
                  ) : null}
                  {report && problems > 0 ? (
                    <>
                      <p className="font-display text-[24px] leading-none font-bold uppercase text-signal">
                        {`${t.missing} ${report.missing.length} · ${t.changed} ${report.changed.length}`}
                      </p>
                      <ul className="flex max-h-[110px] flex-col gap-1 overflow-y-auto rounded-lg border border-border px-3 py-2">
                        {report.missing.map((path) => (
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
                        {report.changed.map((path) => (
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
                    </>
                  ) : null}
                  {report?.stale_manifest ? (
                    <div className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2">
                      <p className="min-w-0 text-[11.5px] leading-snug text-signal/90">
                        {t.staleManifest
                          .replace("{manifest}", String(report.manifest_build ?? "—"))
                          .replace("{game}", String(installData?.default_build ?? "—"))}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg"
                        onClick={onRefreshManifest}
                        disabled={manifestBusy}
                      >
                        <RefreshCw className={cn(manifestBusy && "animate-spin")} />
                        {manifestBusy ? t.manifestRefreshing : t.manifestRefresh}
                      </Button>
                    </div>
                  ) : null}
                  {manifestNotice ? (
                    <p
                      className={cn(
                        "text-[11.5px]",
                        manifestNotice.code === "error" ? "text-signal/90" : "text-foreground/65",
                      )}
                      title={manifestNotice.detail}
                    >
                      {manifestNotice.code === "updated"
                        ? t.manifestUpdated.replace("{build}", String(manifestNotice.build ?? "—"))
                        : manifestNotice.code === "current"
                          ? t.manifestCurrent
                          : `${t.manifestFailed}${manifestNotice.detail ? `: ${describeError(manifestNotice.detail, t)}` : ""}`}
                    </p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg"
                      onClick={onCheck}
                      disabled={checking}
                    >
                      <RefreshCw className={cn(checking && "animate-spin")} />
                      {checking ? t.checking : t.check}
                    </Button>
                    {report && report.changed.length > 0 ? (
                      <Button
                        size="sm"
                        className="rounded-lg"
                        onClick={() => void backupFiles()}
                        disabled={fileRepairBusy}
                      >
                        <Wrench />
                        {fileRepairBusy ? t.gameRepairBackingUp : t.gameRepairBackup}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant={report && report.changed.length === 0 ? "primary" : "outline"}
                      className="rounded-lg"
                      onClick={() => void startFiveM()}
                      disabled={startingFiveM || !installData}
                    >
                      <Play />
                      {startingFiveM ? t.gameRepairStarting : t.gameRepairStart}
                    </Button>
                  </div>
                  {fileOutcome ? (
                    <div className="rounded-xl border border-border bg-card/40 px-3 py-2">
                      <p className="text-[12px] font-medium text-foreground">
                        {fileOutcome.moved.length === 1
                          ? t.movedOne
                          : t.moved.replace("{n}", String(fileOutcome.moved.length))}
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-snug text-foreground/65">
                        {t.gameRepairAfterBackup}
                      </p>
                      <div className="mt-1.5 flex items-start gap-1">
                        <p
                          className="min-w-0 flex-1 break-all text-[11px] leading-relaxed text-foreground/60 select-text"
                          title={fileOutcome.backup_dir}
                        >
                          {t.backupDir}: {fileOutcome.backup_dir}
                        </p>
                        <CopyButton
                          value={fileOutcome.backup_dir}
                          label={t.copyPath}
                          done={t.copied}
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-1.5 rounded-lg"
                        onClick={() => void openPath(fileOutcome.backup_dir)}
                      >
                        <FolderOpen />
                        {t.openFolder}
                      </Button>
                    </div>
                  ) : null}
                  {repairStarted ? (
                    <p className="rounded-lg border border-border px-3 py-2 text-[11.5px] leading-snug text-foreground/70">
                      {t.gameRepairStarted}
                    </p>
                  ) : null}
                  {(report && (problems > 0 || report.stale_manifest)) || fileOutcome || repairStarted ? (
                    <div className="mt-2 border-t border-border pt-3">
                      <h3 className="label">{t.gameRepairStepsTitle}</h3>
                      <p className="mt-1.5 text-[11.5px] leading-snug text-foreground/60">
                        {t.gameRepairReinstallHint}
                      </p>
                      <ol className="mt-2 flex flex-col gap-1.5 text-[12px] leading-snug text-foreground/60">
                        {[
                          t.gameRepairStep1,
                          t.gameRepairStep2,
                          t.gameRepairStep3,
                          t.gameRepairStep4,
                          t.gameRepairStep5,
                        ].map((step, index) => (
                          <li key={step} className="flex gap-2">
                            <span aria-hidden className="tabular text-foreground/35">
                              {index + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 rounded-lg"
                        onClick={() => void openLink(FIVEM_URL)}
                      >
                        <ExternalLink />
                        {t.gameRepairOpenSite}
                      </Button>
                      <p className="mt-2 text-[11px] leading-snug text-foreground/50">
                        {t.gameRepairGtaNote}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 border-t border-border pt-4">
                  <h3 className="text-[13px] font-semibold tracking-[0.06em] uppercase">
                    {t.cacheRepairTitle}
                  </h3>
                  <p className="mt-1 text-[12px] leading-snug text-foreground/65">{t.cacheRepairBody}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      className="rounded-lg"
                      onClick={() => void buildPlan()}
                      disabled={planning}
                    >
                      <Wrench />
                      {planning ? t.repairPlanning : t.repairPlan}
                    </Button>
                    {plan && plan.actions.length > 0 && (
                      <Button
                        variant="outline"
                        className="rounded-lg"
                        onClick={() => setConfirmOpen(true)}
                      >
                        {t.repairApply}
                      </Button>
                    )}
                  </div>

                  {!plan && !outcome && (
                    <p className="mt-3 max-w-[46ch] text-[12px] leading-snug text-foreground/60">
                      {t.repairIdleBody}
                    </p>
                  )}

                  {plan && plan.actions.length === 0 && (
                    <p className="mt-3 flex items-center gap-2 text-[13px] text-foreground/70">
                      <ShieldCheck className="size-3.5 text-primary" />
                      {t.repairClean}
                    </p>
                  )}

                  {plan && plan.actions.length > 0 && (
                    <div className="mt-3 flex flex-col gap-3">
                      <ul className="flex flex-col">
                        {plan.actions.map((action) => (
                          <li
                            key={action.kind}
                            className="flex flex-col gap-0.5 border-b border-border py-2 first:pt-0 last:border-0"
                          >
                            <span className="text-[12.5px] font-medium">
                              {action.kind === "clear_cache" ? t.clearCache : t.moveFile}
                            </span>
                            <span
                              className="truncate text-[11px] text-foreground/65"
                              title={
                                action.kind === "clear_cache" ? action.dirs.join(", ") : action.path
                              }
                            >
                              {action.kind === "clear_cache"
                                ? action.dirs
                                    .map((dir) => dir.split(/[\\/]/).slice(-2).join("/"))
                                    .join(" · ")
                                : action.path}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <dl className="grid grid-cols-3 gap-x-8 gap-y-2 border-t border-border pt-3">
                        <Field label={t.planActions} value={String(plan.actions.length)} />
                        <Field
                          label={t.planMoves}
                          value={String(
                            plan.actions.filter((action) => action.kind === "move_file").length,
                          )}
                        />
                        <Field
                          label={t.planCaches}
                          value={String(
                            plan.actions.filter((action) => action.kind === "clear_cache").length,
                          )}
                        />
                      </dl>
                      <div>
                        <h4 className="label">{t.repairStepsTitle}</h4>
                        <ol className="mt-2 flex flex-col gap-1.5 text-[12px] leading-snug text-foreground/60">
                          {[t.repairStep1, t.repairStep2, t.repairStep3].map((step, index) => (
                            <li key={step} className="flex gap-2">
                              <span aria-hidden className="tabular text-foreground/35">
                                {index + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}

                  {outcome && (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                        <span aria-hidden className="size-1.5 shrink-0 bg-primary" />
                        {t.repairDone}
                      </p>
                      <p className="text-[11.5px] text-foreground/65">
                        {outcome.moved.length === 1
                          ? t.movedOne
                          : t.moved.replace("{n}", String(outcome.moved.length))}
                      </p>
                      <p className="truncate text-[11px] text-foreground/60" title={outcome.backup_dir}>
                        {t.backupDir}: {outcome.backup_dir}
                      </p>
                      <p className="mt-1 text-[11.5px] text-foreground/65">{t.repairStep3}</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <aside className="px-5 py-6">
              <h2 className="label">{t.diagnosis}</h2>
              {findings.length === 0 ? (
                <p className="mt-3 text-[11.5px] text-foreground/65">{t.noFindings}</p>
              ) : (
                <ul className="mt-3 flex flex-col">
                  {findings.map((finding) => (
                    <li
                      key={finding.rule}
                      className="flex flex-col gap-1 border-b border-border py-2.5 first:pt-0 last:border-0"
                    >
                      <span className="text-[12px] text-signal">{t.rules[finding.rule] ?? finding.rule}</span>
                      {finding.evidence[0] && (
                        <span
                          className="font-mono text-[11.5px] leading-relaxed break-all text-foreground/65 select-text"
                          title={finding.evidence.join(" ")}
                        >
                          {finding.evidence[0]}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {(fileOutcome?.backup_dir || plan?.backup_dir || outcome?.backup_dir) && (
                <div className="mt-4">
                  <h2 className="label">{t.backupDir}</h2>
                  <div className="mt-2 flex items-start gap-1">
                    <p
                      className="min-w-0 flex-1 break-all text-[11.5px] leading-relaxed text-foreground/65 select-text"
                      title={fileOutcome?.backup_dir ?? plan?.backup_dir ?? outcome?.backup_dir}
                    >
                      {fileOutcome?.backup_dir ?? plan?.backup_dir ?? outcome?.backup_dir}
                    </p>
                    <CopyButton
                      value={fileOutcome?.backup_dir ?? plan?.backup_dir ?? outcome?.backup_dir ?? ""}
                      label={t.copyPath}
                      done={t.copied}
                    />
                  </div>
                </div>
              )}
            </aside>
          </div>
        </TabsContent>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent closeLabel={t.closeDialog} className="rounded-2xl shadow-xl">
          <DialogHeader>
            <DialogTitle>{t.repairConfirmTitle}</DialogTitle>
            <DialogDescription>{t.repairConfirmBody}</DialogDescription>
          </DialogHeader>
          {plan?.backup_dir && (
            <div className="flex items-center gap-2 border border-border px-2.5 py-1.5">
              <span
                className="min-w-0 flex-1 break-all text-[11.5px] leading-snug text-foreground/60 select-text"
                title={plan.backup_dir}
              >
                {plan.backup_dir}
              </span>
              <CopyButton value={plan.backup_dir} label={t.copyPath} done={t.copied} />
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-lg"
              onClick={() => setConfirmOpen(false)}
              disabled={applying}
            >
              {t.cancel}
            </Button>
            <Button className="rounded-lg" onClick={() => void applyPlan()} disabled={applying}>
              {applying ? t.repairApplying : t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  );
}
