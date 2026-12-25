# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

The app is a Tauri 2 desktop shell (WebView2) with a React UI. It is not a website, but the interface is web technology, so the platform value stays `web`.

## Users

Primary users are players of the VW Server, a FiveM (GTA V) roleplay server. They are on their own Windows PC, usually minutes before they want to play, sometimes after a failed join. Their job: get into the server, or find out why they cannot, without asking staff.

## Product Purpose

The launcher opens the VW Server, shows its live state, and gives the player the tools to fix their own client: compare game files against a reference list, read the newest FiveM log, list known crash causes, and move broken files into a backup folder.

Success means a player joins without help, and a player who cannot join gets an answer in the app instead of in a support chat.

## Positioning

File check, log diagnosis and backup-based repair live in one place, next to the join button. A generic server launcher only starts the game; this one tells the player what is wrong with their install and offers a safe next step.

## Operating Context

- The player runs the launcher on Windows, with FiveM (Legacy or Enhanced) already installed.
- The launcher finds the FiveM install itself and reads its folders; it writes only inside the FiveM folder.
- The launcher is used before, and after, a failed join. The server may be offline at that moment.
- Status is read from the server every 15 seconds in the background.
- The reference file list is bundled with the launcher and tied to a game build, so it can go stale when the game updates.
- Logs come from the newest FiveM log file on the machine.
- Language is Thai by default, English is one click away; the choice is saved in `%APPDATA%\VWLauncher\config.json`.
- Config, backup files and cache live in the user profile, not next to the executable.

## Capabilities and Constraints

Confirmed:

- Detect the FiveM install: root, app folder, executable, game folder, edition, default build.
- Show live server status: online, players, capacity, resources, game build, OneSync, latency.
- Check game files against the reference manifest (418 entries) and report missing, changed or stale files. The launcher uses the bundled manifest, or a newer `manifest.json` release asset verified by SHA-256.
- Read the newest FiveM log, list known failure patterns with evidence, and show the inspected line count.
- Build a repair plan, then apply it by moving files into a timestamped backup folder. Nothing is deleted.
- Two pages: server status and join (Home), and system tools (Files, Mods, ReShade, Log, Repair).
- Mods and ReShade tabs are placeholders today; no mod install, no ReShade preset picker yet.

Constraints:

- The launcher never writes inside the GTA V game folder. It writes only inside the FiveM folder.
- ReShade binaries are never redistributed. Presets only.
- Repairs always move, never delete, and stay reversible.
- The reference manifest can become stale after a game update; the launcher refreshes it from the latest release asset and the UI says so when it is still out of date.
- Self-update checks GitHub Releases for a newer tag, downloads the `*-setup.exe` asset, verifies its SHA-256 digest, and runs the installer silently. The repo is `update_repo` in config or `VW_UPDATE_REPO` (default `Gvx14/VW-Launcher`).
- MVP has no central backend: no Discord news feed, no Discord login, no whitelist. Everything runs on the player's machine. Server status defaults to the Cfx.re public server list entry for join code `vqj3ymq` (`frontend.cfx-services.net/api/servers/single/vqj3ymq`); a direct FiveM server URL (`/info.json`, `/players.json`) still works when set in `status_url`.
- Source lives at `https://github.com/Gvx14/VW-Launcher`; installers are published in its GitHub Releases, never committed to git.

## Brand Commitments

- Product name: VW Launcher, for the VW Server (wordmark "VINE WOOD").
- Logo assets: a white V mark (`src/assets/logo-mark.png`) and the server wordmark (`src/assets/logo-server.png`).
- Voice: plain and direct, in Thai and English, with the same facts in both. Controls name the action, for example "ตรวจไฟล์" and "ย้ายไฟล์ไปสำรอง". Errors name the problem and the next step.

## Evidence on Hand

- Real install data on the development machine: FiveM Legacy, build 3258, Epic Games copy of GTA V.
- A real FiveM log with two known findings (server script error, broken downloaded asset).
- The bundled manifest with 418 file entries.
- Two logo images and a square app icon source.
- No testimonials, no user counts, no press. Do not invent them.

## Product Principles

1. The player fixes it themselves. Every failure shown in the app carries a next step.
2. Safe by default. Writes stay inside the FiveM folder, and every repair is reversible.
3. Say the true state. Offline, stale and not-checked are shown as they are, never guessed.
4. One screen answers "can I play now?"; the second screen answers "why not?".
5. Thai first, English equal. Both carry the same facts.

## Accessibility & Inclusion

- Thai and English must both fit the layout; Thai is the default.
- Text must stay readable at the window minimum of 1000×660.
- Status is never carried by color alone; every state has a word next to it.
