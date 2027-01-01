import { useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckReport } from "@/api";

const apiMock = vi.hoisted(() => ({
  appVersion: vi.fn(),
  installInfo: vi.fn(),
  pickPath: vi.fn(),
  setFiveMRoot: vi.fn(),
  setGamePath: vi.fn(),
  checkFiles: vi.fn(),
  refreshManifest: vi.fn(),
  play: vi.fn(),
  readLog: vi.fn(),
  diagnose: vi.fn(),
  status: vi.fn(),
  updateCheck: vi.fn(),
  updateInstall: vi.fn(),
  updateFailure: vi.fn(),
  clearUpdateFailure: vi.fn(),
  settings: vi.fn(),
  setLanguage: vi.fn(),
  completeSetup: vi.fn(),
  repairPlan: vi.fn(),
  repairApply: vi.fn(),
  repairGameFiles: vi.fn(),
  startFiveM: vi.fn(),
  openFolder: vi.fn(),
  openUrl: vi.fn(),
}));

vi.mock("@/api", () => ({ api: apiMock }));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    isFullscreen: vi.fn(async () => false),
    setFullscreen: vi.fn(async () => {}),
    minimize: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  }),
}));

// Skip the intro animation so the app opens at once.
vi.mock("@/components/app-intro", () => ({
  AppIntro: ({ onDone }: { onDone: () => void }) => {
    useEffect(() => onDone(), [onDone]);
    return null;
  },
}));

import App from "@/App";

beforeEach(() => {
  vi.clearAllMocks();
});

const report = (over: Partial<CheckReport> = {}): CheckReport => ({
  checked: 418,
  missing: [],
  changed: [],
  stale_manifest: false,
  manifest_build: 3258,
  ...over,
});

function setupApi(check: CheckReport) {
  apiMock.settings.mockResolvedValue({
    language: "en",
    server: { host: "cfx.re/join/test", status_url: "http://127.0.0.1/status", label: "Test" },
    five_m_root: "C:/FiveM",
    setup_done: true,
  });
  apiMock.installInfo.mockResolvedValue({
    found: true,
    install: {
      root_dir: "C:/FiveM",
      app_dir: "C:/FiveM/FiveM.app",
      executable: "C:/FiveM/FiveM.exe",
      game_path: "C:/GTA",
      default_build: 3407,
      update_channel: "release",
      pure_level: 0,
      edition: "legacy",
    },
  });
  apiMock.appVersion.mockResolvedValue("1.1.0");
  apiMock.updateFailure.mockResolvedValue(null);
  apiMock.clearUpdateFailure.mockResolvedValue(undefined);
  apiMock.readLog.mockResolvedValue(null);
  apiMock.diagnose.mockResolvedValue({ lines_inspected: 0, findings: [] });
  apiMock.status.mockResolvedValue({
    online: true,
    starting: false,
    clients: 10,
    max_clients: 64,
    resources: 1,
    latency_ms: 20,
  });
  apiMock.updateCheck.mockResolvedValue({
    current: "1.1.0",
    latest: "1.1.0",
    available: false,
    notes: "",
    url: "",
    size: 0,
    published_at: null,
  });
  apiMock.refreshManifest.mockResolvedValue({
    updated: false,
    source: "bundled",
    build: 3258,
    files: 418,
  });
  apiMock.checkFiles.mockResolvedValue(check);
  apiMock.play.mockResolvedValue("fivem://connect/test");
  apiMock.repairGameFiles.mockResolvedValue({
    moved: ["adhesive.dll"],
    backup_dir: "C:/backup/1",
  });
  apiMock.startFiveM.mockResolvedValue(undefined);
}

async function openHome() {
  render(<App />);
  const connect = await screen.findByRole("button", { name: /connect/i });
  await waitFor(() => expect(connect).toBeEnabled());
  return connect;
}

/** Run one check from the Home files button, then return to Home. */
async function checkThenBackHome(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: /game files/i }));
  await waitFor(() => expect(apiMock.checkFiles).toHaveBeenCalledTimes(1));
  await user.click(await screen.findByRole("button", { name: "Home" }));
  await screen.findByText("Missing 1 · Changed 0", {}, { timeout: 3000 });
  const connect = screen.getByRole("button", { name: /connect/i });
  await waitFor(() => expect(connect).toBeEnabled());
  return connect;
}

describe("pre-flight file warning", () => {
  it("focuses Open repair for missing files, and Enter opens repair", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Game files need attention");
    expect(dialog).toHaveTextContent("Missing files: 1. Changed files: 0.");
    expect(dialog).toHaveTextContent("How to fix");
    expect(dialog).toHaveTextContent(/install it over this folder/i);
    expect(dialog).not.toHaveTextContent(/download files/i);
    const primary = screen.getByRole("button", { name: "Open repair" });
    expect(primary).toHaveFocus();

    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Repair" })).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
    expect(apiMock.startFiveM).not.toHaveBeenCalled();
    expect(apiMock.repairGameFiles).not.toHaveBeenCalled();
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("backs up changed files from the warning and opens repair", async () => {
    setupApi(report({ changed: ["bin/api.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Missing files: 0. Changed files: 1.");
    const primary = screen.getByRole("button", { name: "Back up changed files" });
    expect(primary).toHaveFocus();

    await user.click(primary);

    await waitFor(() => expect(apiMock.repairGameFiles).toHaveBeenCalledTimes(1));
    expect(apiMock.startFiveM).not.toHaveBeenCalled();
    expect(apiMock.play).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Repair" })).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
  });

  it("opens the repair tab from Open repair without backing up files", async () => {
    setupApi(report({ changed: ["bin/api.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Open repair" }));

    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Repair" })).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
    expect(apiMock.repairGameFiles).not.toHaveBeenCalled();
    expect(apiMock.startFiveM).not.toHaveBeenCalled();
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("reaches Connect anyway with Shift+Tab and starts FiveM on Enter", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "Open repair" })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Connect anyway" })).toHaveFocus();

    await user.keyboard("{Enter}");

    await waitFor(() => expect(apiMock.play).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(1);
  });

  it("offers Update manifest with focus when only the manifest is stale", async () => {
    setupApi(report({ stale_manifest: true }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(
      "The file reference list (manifest) was built for game build 3258, but this machine is build 3407. Update the manifest first.",
    );
    expect(screen.queryByRole("button", { name: "Open repair" })).not.toBeInTheDocument();
    const update = screen.getByRole("button", { name: "Update manifest" });
    expect(update).toHaveFocus();

    // The release manifest is still for build 3258, so the check stays stale.
    await user.keyboard("{Enter}");

    await waitFor(() => expect(apiMock.refreshManifest).toHaveBeenLastCalledWith(true));
    expect(
      await screen.findByText(/newest manifest in the release is still build 3258/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Update manifest" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Connect anyway" })).toHaveLength(1);
    expect(apiMock.play).not.toHaveBeenCalled();
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: "Connect anyway" }));
    await waitFor(() => expect(apiMock.play).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes the warning when the updated manifest matches the game build", async () => {
    setupApi(report({ stale_manifest: true }));
    apiMock.refreshManifest.mockResolvedValue({
      updated: true,
      source: "downloaded",
      build: 3407,
      files: 418,
    });
    apiMock.checkFiles
      .mockResolvedValueOnce(report({ stale_manifest: true }))
      .mockResolvedValueOnce(report({ manifest_build: 3407 }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Update manifest" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(2);
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("keeps the warning open with an error when the manifest refresh fails", async () => {
    setupApi(report({ stale_manifest: true }));
    apiMock.refreshManifest.mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Update manifest" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update manifest" })).toBeInTheDocument();
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("opens FiveM without a warning when the check fails", async () => {
    setupApi(report());
    apiMock.checkFiles.mockRejectedValue(new Error("check failed"));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);

    await waitFor(() => expect(apiMock.play).toHaveBeenCalledTimes(1));
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the warning on Cancel without opening FiveM", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("closes the warning on Escape without opening FiveM", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    const connect = await openHome();

    await user.click(connect);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.play).not.toHaveBeenCalled();
  });
});

describe("pre-flight report reuse", () => {
  it("reuses a fresh report without a second check", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    await openHome();
    const connect = await checkThenBackHome(user);

    // If Connect runs a new check, it would get a clean report.
    apiMock.checkFiles.mockResolvedValue(report());
    await user.click(connect);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Missing files: 1. Changed files: 0.");
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(1);
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("runs a new check when the report is old", async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => realNow() + offset);
    try {
      setupApi(report({ missing: ["adhesive.dll"] }));
      const user = userEvent.setup();
      await openHome();
      const connect = await checkThenBackHome(user);

      // The old report still lists a missing file. Make the new check clean.
      apiMock.checkFiles.mockResolvedValue(report());
      offset = 120_000;
      await user.click(connect);

      await waitFor(() => expect(apiMock.play).toHaveBeenCalledTimes(1));
      expect(apiMock.checkFiles).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      nowSpy.mockRestore();
    }
  });

  it("waits for a running check and uses its result", async () => {
    setupApi(report({ missing: ["adhesive.dll"] }));
    const user = userEvent.setup();
    await openHome();

    let resolveCheck!: (result: CheckReport) => void;
    apiMock.checkFiles.mockImplementation(
      () => new Promise<CheckReport>((resolve) => (resolveCheck = resolve)),
    );

    // Start a check from Home, then return to Home while it still runs.
    await user.click(screen.getByRole("button", { name: /game files/i }));
    await waitFor(() => expect(apiMock.checkFiles).toHaveBeenCalledTimes(1));
    await user.click(await screen.findByRole("button", { name: "Home" }));
    const connect = await screen.findByRole("button", { name: /connect/i }, { timeout: 3000 });
    await waitFor(() => expect(connect).toBeEnabled());

    await user.click(connect);
    expect(connect).toBeDisabled();
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(1);

    await act(async () => resolveCheck(report({ missing: ["adhesive.dll"] })));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Missing files: 1. Changed files: 0.");
    expect(apiMock.checkFiles).toHaveBeenCalledTimes(1);
    expect(apiMock.play).not.toHaveBeenCalled();
  });
});

describe("system repair flow", () => {
  it("backs up changed files and starts FiveM from the Repair tab", async () => {
    setupApi(report({ changed: ["bin/api.dll"] }));
    const user = userEvent.setup();
    await openHome();

    await user.click(screen.getByRole("button", { name: /game files/i }));
    await waitFor(() => expect(apiMock.checkFiles).toHaveBeenCalledTimes(1));
    await user.click(await screen.findByRole("tab", { name: "Repair" }));

    expect(screen.getByText(/Missing 0 · Changed 1/)).toBeInTheDocument();
    expect(screen.getByText("How to repair game files")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back up changed files" }));

    await waitFor(() => expect(apiMock.repairGameFiles).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("1 file moved")).toBeInTheDocument();
    expect(screen.getAllByText(/C:\/backup\/1/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Open fivem.net" }));
    expect(apiMock.openUrl).toHaveBeenCalledWith("https://fivem.net/");

    await user.click(screen.getByRole("button", { name: "Open FiveM" }));
    await waitFor(() => expect(apiMock.startFiveM).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/FiveM does not re-download missing files/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/download files/i)).not.toBeInTheDocument();
  });
});
