// Build the installer and publish a GitHub release with the installer and manifest.json.
// Usage: npm run release [-- --skip-build] [--notes "release notes"] [--notes-file notes.txt]

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = "Gvx14/VW-Launcher";
const args = process.argv.slice(2);
const skipBuild = args.includes("--skip-build");

function fail(message) {
  console.error(`Release failed: ${message}`);
  process.exit(1);
}

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

// Windows shells split an argument that holds real newlines, so a file is the
// reliable way to pass notes. On one line, a literal \n becomes a newline.
function readNotes() {
  const fileIndex = args.indexOf("--notes-file");
  if (fileIndex >= 0) {
    const file = args[fileIndex + 1];
    if (!file) fail("--notes-file needs a path");
    try {
      return readFileSync(resolve(file), "utf8").replace(/\r\n/g, "\n").trimEnd();
    } catch (error) {
      fail(`cannot read notes file ${file}: ${error.message}`);
    }
  }
  const notesIndex = args.indexOf("--notes");
  if (notesIndex < 0) return null;
  const text = args[notesIndex + 1];
  return text ? text.replace(/\\n/g, "\n") : null;
}

const notes = readNotes();

const pkg = JSON.parse(read("package.json"));
const version = pkg.version;
const tag = `v${version}`;

// Keep every version file in sync before publishing.
const versions = {
  "package.json": version,
  "package-lock.json": JSON.parse(read("package-lock.json")).version,
  "package-lock.json (packages root)": JSON.parse(read("package-lock.json")).packages?.[""]?.version,
  "Cargo.toml": read("Cargo.toml").match(/\[workspace\.package\][\s\S]*?\nversion = "([^"]+)"/)?.[1],
  "src-tauri/tauri.conf.json": JSON.parse(read("src-tauri/tauri.conf.json")).version,
  "src-tauri/inno/installer.iss": read("src-tauri/inno/installer.iss").match(
    /#define MyAppVersion "([^"]+)"/,
  )?.[1],
};
for (const [file, value] of Object.entries(versions)) {
  if (value !== version) {
    fail(`${file} has version ${value ?? "(missing)"}, expected ${version}`);
  }
}

const manifestPath = join(root, "crates/vw-core/assets/manifest.json");
if (!existsSync(manifestPath)) fail("manifest.json is missing");
try {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!manifest.game_build) fail("manifest.json has no game_build");
} catch (error) {
  fail(`manifest.json is not valid JSON: ${error.message}`);
}

if (!skipBuild) {
  console.log("Building installer...");
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  execFileSync(npm, ["run", "build:installer"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

const installerPath = join(
  root,
  "src-tauri/target/release/bundle/inno",
  `VW.Launcher_${version}_x64-setup.exe`,
);
if (!existsSync(installerPath)) fail(`installer not found: ${installerPath}`);

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  try {
    const out = execFileSync("git", ["credential", "fill"], {
      cwd: root,
      input: "protocol=https\nhost=github.com\n\n",
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    });
    const match = out.match(/^password=(.+)$/m);
    if (match) return match[1].trim();
  } catch {
    // Fall through to the error below.
  }
  fail("no GitHub token: set GITHUB_TOKEN or sign in with git credentials");
}

const auth = token();

async function api(path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${auth}`,
      "User-Agent": "VW-Launcher-release",
      ...(options.headers ?? {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    fail(`GitHub API ${response.status}: ${data?.message ?? text}`);
  }
  return data;
}

async function findRelease() {
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${auth}`,
      "User-Agent": "VW-Launcher-release",
    },
  });
  if (response.status === 404) return null;
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) fail(`GitHub API ${response.status}: ${data?.message ?? text}`);
  return data;
}

let release;

async function upload(releaseId, name, path, contentType) {
  const body = readFileSync(path);
  // Replace an asset only when its digest differs from the local file.
  const existing = release.assets.find((asset) => asset.name === name);
  const digest = `sha256:${sha256(path)}`;
  if (existing && existing.digest === digest && existing.size === body.length) {
    console.log(`Unchanged: ${name}`);
    return;
  }
  if (existing) {
    await api(`/repos/${repo}/releases/assets/${existing.id}`, { method: "DELETE" });
  }
  const response = await fetch(
    `https://uploads.github.com/repos/${repo}/releases/${releaseId}/assets?name=${encodeURIComponent(name)}`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${auth}`,
        "User-Agent": "VW-Launcher-release",
        "Content-Type": contentType,
      },
      body,
    },
  );
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) fail(`upload failed for ${name} (${response.status}): ${data?.message ?? text}`);
  if (data.state !== "uploaded") fail(`upload failed for ${name}: ${data.state}`);
  console.log(`Uploaded: ${name} (${data.size} bytes, ${data.digest})`);
  return data;
}

async function main() {
  release = await findRelease();
  if (!release) {
    console.log(`No release for ${tag}; creating it.`);
    release = await api(`/repos/${repo}/releases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tag_name: tag,
        target_commitish: "main",
        name: `VW Launcher ${version}`,
        body: notes ?? `VW Launcher ${version}`,
        draft: false,
        prerelease: false,
        make_latest: "true",
      }),
    });
  } else if (notes && notes !== release.body) {
    release = await api(`/repos/${repo}/releases/${release.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: notes }),
    });
    console.log("Updated release notes.");
  }

  await upload(
    release.id,
    `VW.Launcher_${version}_x64-setup.exe`,
    installerPath,
    "application/octet-stream",
  );
  await upload(release.id, "manifest.json", manifestPath, "application/json");

  const final = await findRelease();
  if (final.draft || final.prerelease) fail("release is draft or prerelease");
  for (const [name, path] of [
    [`VW.Launcher_${version}_x64-setup.exe`, installerPath],
    ["manifest.json", manifestPath],
  ]) {
    const asset = final.assets.find((item) => item.name === name);
    if (!asset) fail(`release is missing ${name}`);
    if (asset.digest !== `sha256:${sha256(path)}`) fail(`digest mismatch for ${name}`);
  }
  console.log(`Release ready: ${final.html_url}`);
}

await main();
