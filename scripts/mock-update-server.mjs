#!/usr/bin/env node
// Mock GitHub Releases API for testing the launcher update flow without a real release.
// Usage: node scripts/mock-update-server.mjs [--port 8799] [--version X.Y.Z] [--no-digest] [--bad-name]
//        [--no-manifest] [--manifest-build N] [--bad-manifest-digest]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(name);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith("--") ? args[index + 1] : fallback;
};

function nextPatch(version) {
  const parts = String(version).trim().split(".").map((part) => Number.parseInt(part, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

const port = Number.parseInt(option("--port", "8799"), 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("Invalid --port");
  process.exit(1);
}
const version = option("--version", nextPatch(pkg.version));
const includeDigest = !hasFlag("--no-digest");
const assetName = hasFlag("--bad-name")
  ? `VW.Launcher_${version}_x64.msi`
  : `VW.Launcher_${version}_x64-setup.exe`;
const payload = Buffer.from(`VW Launcher mock installer ${version}\n`);
const sha256 = crypto.createHash("sha256").update(payload).digest("hex");
const base = `http://127.0.0.1:${port}`;
const assetUrl = `${base}/download/${encodeURIComponent(assetName)}`;

const manifestPath = path.join(root, "crates", "vw-core", "assets", "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const manifestBuild = option("--manifest-build", "");
if (manifestBuild) manifest.game_build = Number.parseInt(manifestBuild, 10);
const manifestPayload = Buffer.from(JSON.stringify(manifest));
const manifestSha256 = crypto.createHash("sha256").update(manifestPayload).digest("hex");
const includeManifest = !hasFlag("--no-manifest");
const manifestUrl = `${base}/download/manifest.json`;

const release = {
  tag_name: `v${version}`,
  name: `VW Launcher ${version}`,
  html_url: `https://github.com/Gvx14/VW-Launcher/releases/tag/v${version}`,
  published_at: new Date().toISOString(),
  body: "Mock release for local update testing",
  assets: [
    {
      name: assetName,
      browser_download_url: assetUrl,
      size: payload.length,
      ...(includeDigest ? { digest: `sha256:${sha256}` } : {}),
    },
    ...(includeManifest
      ? [
          {
            name: "manifest.json",
            browser_download_url: manifestUrl,
            size: manifestPayload.length,
            digest: hasFlag("--bad-manifest-digest") ? `sha256:${"0".repeat(64)}` : `sha256:${manifestSha256}`,
          },
        ]
      : []),
  ],
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, base);
  console.log(`${new Date().toISOString()} ${req.method} ${url.pathname}`);

  if (/^\/repos\/[^/]+\/[^/]+\/releases\/latest$/.test(url.pathname)) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(release));
    return;
  }
  if (url.pathname === assetUrl.replace(base, "")) {
    res.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-length": payload.length,
    });
    res.end(payload);
    return;
  }
  if (includeManifest && url.pathname === "/download/manifest.json") {
    res.writeHead(200, {
      "content-type": "application/json",
      "content-length": manifestPayload.length,
    });
    res.end(manifestPayload);
    return;
  }
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ message: "Not Found" }));
});

server.on("error", (error) => {
  console.error(`Mock server error: ${error.message}`);
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log("");
  console.log(`Mock GitHub Releases API: ${base}`);
  console.log(`Repo: Gvx14/VW-Launcher`);
  console.log(`Version: v${version} (launcher currently ${pkg.version})`);
  console.log(`Asset: ${assetName}`);
  console.log(`Digest: ${includeDigest ? `sha256:${sha256}` : "(none)"}`);
  console.log(
    `Manifest: ${includeManifest ? `manifest.json (build ${manifest.game_build}, sha256:${manifestSha256})` : "(none)"}`,
  );
  console.log("");
  console.log("Run the launcher against this mock (start Vite first: npm run dev):");
  console.log(`  Git Bash:    VW_UPDATE_API_BASE=${base} ./target/debug/vw-launcher.exe`);
  console.log(`  PowerShell:  $env:VW_UPDATE_API_BASE="${base}"; .\\target\\debug\\vw-launcher.exe`);
  console.log(`Check the API: curl ${base}/repos/Gvx14/VW-Launcher/releases/latest`);
  console.log("");
  console.log(
    "Options: --port <n>  --version <X.Y.Z>  --no-digest  --bad-name  --no-manifest  --manifest-build <n>  --bad-manifest-digest",
  );
  console.log("Press Ctrl+C to stop.");
});
