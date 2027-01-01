import type { CheckReport, Config, Diagnosis, InstallView, LogView, Status } from "@/api";
import type { Copy, Language } from "@/i18n";

const LIST_LIMIT = 20;

function list(title: string, items: string[], none: string): string[] {
  if (items.length === 0) return [`${title}: ${none}`];
  const lines = items.slice(0, LIST_LIMIT).map((item) => `  - ${item}`);
  if (items.length > LIST_LIMIT) lines.push(`  ... +${items.length - LIST_LIMIT}`);
  return [`${title}: ${items.length}`, ...lines];
}

/** Plain-text summary a player can paste into Discord for staff. */
export function buildReport({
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
  now,
}: {
  t: Copy;
  language: Language;
  version: string;
  install: InstallView | null;
  config: Config | null;
  status: Status | null;
  checkFailed: boolean;
  report: CheckReport | null;
  reportAt: number | null;
  log: LogView | null;
  diagnosis: Diagnosis | null;
  now: number;
}): string {
  const out: string[] = [];
  const locale = language === "th" ? "th-TH" : "en-US";
  const time = (value: number) => new Date(value).toLocaleString(locale);
  const installData = install?.install ?? null;
  const findings = diagnosis?.findings ?? [];
  const state = checkFailed
    ? t.checkFailed
    : status?.online
      ? t.online
      : status?.starting
        ? t.starting
        : t.offline;

  out.push(t.reportHeading);
  out.push(`${t.reportGenerated}: ${time(now)}`);
  out.push(`Launcher: ${version || "—"}`);
  out.push("");

  out.push(`[${t.reportServer}]`);
  out.push(`${t.reportState}: ${state}`);
  out.push(
    `${t.players}: ${status?.online ? `${status.clients} / ${status.max_clients}` : "—"}`,
  );
  out.push(`${t.host}: ${config?.server.host ?? "—"}`);
  out.push(`${t.statusUrl}: ${config?.server.status_url ?? "—"}`);
  out.push("");

  out.push(`[${t.reportInstall}]`);
  out.push(`${t.fivemPath}: ${installData?.app_dir ?? "—"}`);
  out.push(`${t.gamePath}: ${installData?.game_path ?? "—"}`);
  out.push(`${t.executable}: ${installData?.executable ?? "—"}`);
  out.push(
    `${t.edition}: ${installData ? (installData.edition === "enhanced" ? "Enhanced" : "Legacy") : "—"}`,
  );
  out.push(`${t.build}: ${installData?.default_build ?? "—"}`);
  out.push("");

  out.push(`[${t.reportTitle}]`);
  if (!report) {
    out.push(t.notChecked);
  } else {
    if (reportAt) out.push(`${t.checkedOn}: ${time(reportAt)}`);
    out.push(`${t.files}: ${report.checked}`);
    out.push(...list(t.missing, report.missing, t.reportNone));
    out.push(...list(t.changed, report.changed, t.reportNone));
    if (report.stale_manifest) {
      out.push(
        t.staleManifest
          .replace("{manifest}", String(report.manifest_build ?? "—"))
          .replace("{game}", String(installData?.default_build ?? "—")),
      );
    }
  }
  out.push("");

  out.push(`[${t.reportLog}]`);
  out.push(`${t.logTitle}: ${log?.path ?? t.reportNone}`);
  out.push(`${t.reportLines}: ${diagnosis?.lines_inspected ?? 0}`);
  if (findings.length === 0) {
    out.push(`${t.diagnosis}: ${t.noFindings}`);
  } else {
    out.push(`${t.diagnosis}: ${findings.length}`);
    for (const finding of findings) {
      out.push(`  - ${t.rules[finding.rule] ?? finding.rule} (${finding.rule})`);
      for (const line of finding.evidence) out.push(`      ${line}`);
    }
  }

  return out.join("\n");
}
