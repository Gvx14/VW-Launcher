import { StrictMode } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UpdateInfo } from "@/api";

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

// Keep the intro on screen until the test ends it, so we can test what follows.
vi.mock("@/components/app-intro", () => ({
  AppIntro: ({ onDone }: { onDone: () => void }) => (
    <button type="button" onClick={onDone}>
      Finish intro
    </button>
  ),
}));

import App from "@/App";

const VERSION_KEY = "vw-last-version";

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

const info = (over: Partial<UpdateInfo> = {}): UpdateInfo => ({
  current: "1.2.4",
  latest: "1.2.4",
  available: false,
  notes: "",
  url: "",
  size: 0,
  published_at: null,
  ...over,
});

function setupApi(update: UpdateInfo, version = "1.2.4") {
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
  apiMock.appVersion.mockResolvedValue(version);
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
  apiMock.updateCheck.mockResolvedValue(update);
  apiMock.updateInstall.mockResolvedValue(undefined);
  apiMock.updateFailure.mockResolvedValue(null);
  apiMock.clearUpdateFailure.mockResolvedValue(undefined);
  apiMock.refreshManifest.mockResolvedValue({
    updated: false,
    source: "bundled",
    build: 3889,
    files: 418,
  });
  apiMock.checkFiles.mockResolvedValue({
    checked: 418,
    missing: [],
    changed: [],
    stale_manifest: false,
    manifest_build: 3889,
  });
  apiMock.play.mockResolvedValue("fivem://connect/test");
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function finishIntro(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: "Finish intro" }));
}

async function waitForHome() {
  await screen.findByRole("button", { name: /connect/i });
}

describe("update check flow", () => {
  it("shows the update check screen after the intro and opens the app when done", async () => {
    setupApi(info());
    const pending = deferred<UpdateInfo>();
    apiMock.updateCheck.mockReturnValue(pending.promise);
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    expect(await screen.findByText("Checking for updates")).toBeInTheDocument();
    expect(screen.getByText("Reading the latest version from GitHub")).toBeInTheDocument();
    expect(apiMock.updateCheck).toHaveBeenCalledWith();
    // The app is not open while the version is still unknown.
    expect(screen.queryByRole("button", { name: /connect/i })).not.toBeInTheDocument();

    pending.resolve(info());

    await waitForHome();
    expect(screen.queryByText("Checking for updates")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the alert and blocks Connect when a skipped check later finds an update", async () => {
    setupApi(info({ latest: "1.3.0", available: true, notes: "- Added update screen" }));
    const pending = deferred<UpdateInfo>();
    apiMock.updateCheck.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    expect(await screen.findByText("Checking for updates")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    await waitForHome();

    pending.resolve(info({ latest: "1.3.0", available: true, notes: "- Added update screen" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("New version 1.3.0");
    expect(dialog).toHaveTextContent("Added update screen");
    expect(screen.queryByText("Checking for updates")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect/i })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Later" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /connect/i })).toBeDisabled();
    expect(apiMock.play).not.toHaveBeenCalled();
  });

  it("shows the new-version alert with GitHub notes and blocks Connect until updated", async () => {
    const notes = "- Added update screen\n- **Fixed** repair button";
    setupApi(
      info({ latest: "1.3.0", available: true, notes, url: "https://example.test", size: 1234 }),
    );
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("New version 1.3.0");
    expect(dialog).toHaveTextContent(
      "A newer launcher version is ready. Update first to join the server.",
    );
    expect(dialog).toHaveTextContent("What's new");
    expect(dialog).toHaveTextContent("Added update screen");
    expect(dialog).toHaveTextContent("Fixed repair button");
    expect(dialog).not.toHaveTextContent("**");

    // The modal hides the page behind it, so Connect is not reachable while it is open.
    expect(screen.queryByRole("button", { name: /connect/i })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Update now" }));

    await waitFor(() => expect(apiMock.updateInstall).toHaveBeenCalledTimes(1));
  });

  it("lets the player close the alert and keeps Connect blocked", async () => {
    setupApi(info({ latest: "1.3.0", available: true, notes: "- Added update screen" }));
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Later" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: /connect/i })).toBeDisabled();
    expect(apiMock.updateInstall).not.toHaveBeenCalled();
  });

  it("shows the changelog once after the version changes", async () => {
    localStorage.setItem(VERSION_KEY, "1.2.4");
    const notes = "- Added update screen\n- **Fixed** repair button";
    setupApi(info({ current: "1.2.5", latest: "1.2.5", notes }), "1.2.5");
    const user = userEvent.setup();
    const first = render(<App />);

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Updated to version 1.2.5");
    expect(dialog).toHaveTextContent("What's new");
    expect(dialog).toHaveTextContent("Added update screen");
    expect(dialog).toHaveTextContent("Fixed repair button");
    expect(dialog).not.toHaveTextContent("**");
    expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.5");

    const buttons = within(dialog).getAllByRole("button", { name: "Close" });
    await user.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Open the app again with the same version: the changelog must stay closed.
    first.unmount();
    render(<App />);
    await finishIntro(user);
    await waitForHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(apiMock.updateCheck).toHaveBeenCalledTimes(2);
  });

  it("shows the changelog on a first run with no saved version when release notes exist", async () => {
    setupApi(
      info({ current: "1.2.5", latest: "1.2.5", notes: "- Added update screen\n- Fixed repair" }),
      "1.2.5",
    );
    const user = userEvent.setup();
    const first = render(<App />);

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Updated to version 1.2.5");
    expect(dialog).toHaveTextContent("Added update screen");
    expect(dialog).toHaveTextContent("Fixed repair");
    expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.5");

    const buttons = within(dialog).getAllByRole("button", { name: "Close" });
    await user.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    first.unmount();
    render(<App />);
    await finishIntro(user);
    await waitForHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not show the changelog on a first run when release notes are empty", async () => {
    setupApi(info({ current: "1.2.5", latest: "1.2.5", notes: "" }), "1.2.5");
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    await waitForHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.5"));
  });

  it("does not show the changelog when the saved version is newer (downgrade)", async () => {
    localStorage.setItem(VERSION_KEY, "1.2.6");
    setupApi(info({ current: "1.2.5", latest: "1.2.5", notes: "- Added update screen" }), "1.2.5");
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    await waitForHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.5"));
  });

  it("stays on the check screen when the check fails, then skips and waits to store the version", async () => {
    localStorage.setItem(VERSION_KEY, "1.2.4");
    setupApi(info({ current: "1.2.5", latest: "1.2.5" }), "1.2.5");
    apiMock.updateCheck.mockRejectedValueOnce("update failed: network down");
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    expect(await screen.findByText("Update failed")).toBeInTheDocument();
    expect(
      screen.getByText("The update check failed. Try again or skip for now."),
    ).toBeInTheDocument();
    expect(screen.getByText("network down")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /connect/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    await waitForHome();
    expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.4");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // A later successful check shows the changelog for the new version.
    apiMock.updateCheck.mockResolvedValue(
      info({ current: "1.2.5", latest: "1.2.5", notes: "- Added update screen" }),
    );
    await user.click(screen.getByRole("button", { name: "Update failed" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Updated to version 1.2.5");
    expect(localStorage.getItem(VERSION_KEY)).toBe("1.2.5");
  });

  it("retries the update check from the error screen", async () => {
    setupApi(info());
    apiMock.updateCheck.mockRejectedValueOnce("update failed: network down");
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    expect(await screen.findByText("Update failed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitForHome();
    expect(apiMock.updateCheck).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Update failed")).not.toBeInTheDocument();
  });

  it("lets the player skip the startup check while it is still running", async () => {
    setupApi(info());
    const pending = deferred<UpdateInfo>();
    apiMock.updateCheck.mockReturnValue(pending.promise);
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    expect(await screen.findByText("Checking for updates")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Skip for now" }));
    await waitForHome();

    // The late answer must not bounce the player back to the check screen.
    pending.resolve(info());
    await waitForHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("tells the player when a previous update install failed and rolls back", async () => {
    setupApi(info());
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Update failed");
    expect(dialog).toHaveTextContent(
      "Installing version 1.2.6 failed, so the launcher went back to its previous version.",
    );
    expect(dialog).toHaveTextContent("Installer exit code: 5");
    expect(apiMock.updateFailure).toHaveBeenCalledTimes(1);
    // Reading the marker must not clear it; only closing the dialog does.
    expect(apiMock.clearUpdateFailure).not.toHaveBeenCalled();

    const closeButtons = within(dialog).getAllByRole("button", { name: "Close" });
    await user.click(closeButtons[closeButtons.length - 1]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1);
  });

  it("hides and clears a stale failed-install marker for the installed version", async () => {
    setupApi(info({ current: "1.2.6", latest: "1.2.6" }), "1.2.6");
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);
    await waitForHome();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1));
  });

  it("clears a stale marker for the installed version and still shows a newer update alert", async () => {
    setupApi(
      info({ current: "1.2.6", latest: "1.3.0", available: true, notes: "- Big update" }),
      "1.2.6",
    );
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const alert = await screen.findByRole("dialog");
    expect(alert).toHaveTextContent("New version 1.3.0");
    expect(alert).toHaveTextContent("Big update");
    expect(alert).not.toHaveTextContent("Update failed");
    await waitFor(() => expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1));
  });

  it("keeps the failed-install dialog when the startup effect runs twice", async () => {
    setupApi(info());
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    await finishIntro(user);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Update failed");
    // The cancelled first effect stops before reading the marker, so it is read once.
    expect(apiMock.updateFailure).toHaveBeenCalledTimes(1);
    expect(apiMock.clearUpdateFailure).not.toHaveBeenCalled();

    const closeButtons = within(dialog).getAllByRole("button", { name: "Close" });
    await user.click(closeButtons[closeButtons.length - 1]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1);
  });

  it("shows the known update alert after Try again without checking GitHub again", async () => {
    setupApi(info({ latest: "1.2.6", available: true, notes: "- Fixed installer" }));
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const failed = await screen.findByRole("dialog");
    expect(failed).toHaveTextContent("Update failed");
    expect(failed).not.toHaveTextContent("New version 1.2.6");
    expect(apiMock.clearUpdateFailure).not.toHaveBeenCalled();

    await user.click(within(failed).getByRole("button", { name: "Try again" }));
    expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1);

    const alert = await screen.findByRole("dialog");
    expect(alert).toHaveTextContent("New version 1.2.6");
    expect(alert).toHaveTextContent("Fixed installer");
    expect(apiMock.updateCheck).toHaveBeenCalledTimes(1);
  });

  it("runs a new update check from Try again when no update is pending", async () => {
    setupApi(info());
    apiMock.updateFailure.mockResolvedValue({ version: "1.2.6", code: 5 });
    const user = userEvent.setup();
    render(<App />);

    await finishIntro(user);

    const failed = await screen.findByRole("dialog");
    await user.click(within(failed).getByRole("button", { name: "Try again" }));

    await waitForHome();
    expect(apiMock.clearUpdateFailure).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(apiMock.updateCheck).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
