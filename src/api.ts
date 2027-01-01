import { invoke } from "@tauri-apps/api/core";

export type Edition = "legacy" | "enhanced";

export interface Install {
  root_dir: string;
  app_dir: string;
  executable: string;
  game_path: string | null;
  default_build: number | null;
  update_channel: string | null;
  pure_level: number | null;
  edition: Edition;
}

export interface InstallView {
  found: boolean;
  install: Install | null;
}

export interface CheckReport {
  checked: number;
  missing: string[];
  changed: string[];
  stale_manifest: boolean;
  manifest_build: number | null;
}

export interface LogView {
  path: string;
  lines: string[];
}

export interface Finding {
  rule: string;
  evidence: string[];
}

export interface Diagnosis {
  lines_inspected: number;
  findings: Finding[];
}

export interface Status {
  online: boolean;
  starting: boolean;
  clients: number;
  max_clients: number;
  resources: number;
  latency_ms: number;
}

export interface Config {
  language: "th" | "en";
  server: { host: string; status_url: string; label: string };
  five_m_root: string | null;
  update_repo?: string | null;
  setup_done: boolean;
}

export interface ManifestRefresh {
  updated: boolean;
  source: "bundled" | "downloaded";
  build: number | null;
  files: number;
}

export interface UpdateInfo {
  current: string;
  latest: string;
  available: boolean;
  notes: string;
  url: string;
  size: number;
  published_at: string | null;
}

export type UpdateStage = "downloading" | "verifying" | "installing";

export interface UpdateProgress {
  stage: UpdateStage;
  received: number;
  total: number;
}

export interface UpdateFailure {
  version: string;
  code: number;
}

export type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "up-to-date"; info: UpdateInfo }
  | { status: "available"; info: UpdateInfo }
  | {
      status: "downloading";
      info: UpdateInfo;
      stage: UpdateStage;
      received: number;
      total: number;
    }
  | { status: "error"; error: string };

export type RepairAction =
  | { kind: "clear_cache"; dirs: string[] }
  | { kind: "move_file"; path: string };

export interface RepairPlan {
  actions: RepairAction[];
  backup_dir: string;
}

export interface RepairOutcome {
  moved: string[];
  backup_dir: string;
}

export interface RepairFileOutcome {
  moved: string[];
  backup_dir: string;
}

export const api = {
  appVersion: () => invoke<string>("app_version"),
  installInfo: () => invoke<InstallView>("install_info"),
  pickPath: (kind: "folder" | "file", title: string, defaultPath?: string | null) =>
    invoke<string | null>("pick_path", { kind, title, defaultPath: defaultPath ?? null }),
  setFiveMRoot: (path: string) => invoke<InstallView>("set_fivem_root", { path }),
  setGamePath: (path: string) => invoke<InstallView>("set_game_path", { path }),
  checkFiles: (verifyHash = false) => invoke<CheckReport>("check_files", { verifyHash }),
  refreshManifest: (force = false) => invoke<ManifestRefresh>("refresh_manifest", { force }),
  play: () => invoke<string>("play"),
  readLog: (lines = 120) => invoke<LogView | null>("read_log", { lines }),
  diagnose: () => invoke<Diagnosis>("run_diagnosis"),
  status: () => invoke<Status>("server_status"),
  updateCheck: () => invoke<UpdateInfo>("update_check"),
  updateInstall: () => invoke<void>("update_install"),
  updateFailure: () => invoke<UpdateFailure | null>("update_failure"),
  clearUpdateFailure: () => invoke<void>("clear_update_failure"),
  settings: () => invoke<Config>("get_settings"),
  setLanguage: (language: "th" | "en") => invoke<void>("set_language", { language }),
  completeSetup: () => invoke<void>("complete_setup"),
  repairPlan: () => invoke<RepairPlan>("repair_plan"),
  repairApply: () => invoke<RepairOutcome>("repair_apply"),
  repairGameFiles: () => invoke<RepairFileOutcome>("repair_game_files"),
  startFiveM: () => invoke<void>("start_fivem"),
  openFolder: (path: string) => invoke<void>("open_folder", { path }),
  openUrl: (url: string) => invoke<void>("open_url", { url }),
};
