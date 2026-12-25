# VW Launcher

Launcher สำหรับเซิร์ฟเวอร์ FiveM roleplay **VW Server** (`cfx.re/join/vqj3ymq`) บน Windows
สร้างด้วย Tauri 2 (WebView2) + React 19 + Rust (`vw-core`) ทำงานบนเครื่องผู้เล่นทั้งหมด ไม่มี server กลาง ไม่มีระบบล็อกอิน ไม่มีข่าวจาก Discord

## ดาวน์โหลด

ดาวน์โหลดตัวติดตั้งเวอร์ชันล่าสุดได้ที่ [GitHub Releases](https://github.com/Gvx14/VW-Launcher/releases/latest)
เลือกไฟล์ `VW*_<version>_x64-setup.exe`

## ฟีเจอร์ปัจจุบัน

- **หน้าแรก (Home)**: สถานะเซิร์ฟเวอร์จริงจากรายการเซิร์ฟเวอร์สาธารณะของ Cfx.re (`frontend.cfx-services.net/api/servers/single/vqj3ymq`) ทุก 15 วินาที, จำนวนผู้เล่น/ความจุ, กราฟเวลาเล่นย้อนหลัง 7 วัน, ปุ่มเล่นเชื่อมต่อ FiveM และแจ้งเตือนเมื่อไฟล์เกมยังไม่ถูกตรวจ
- **โซนระบบ (System)**
  - **Files**: ตรวจไฟล์เกมเทียบ manifest (ฝังในแอป 418 ไฟล์ build 3258 หรือดาวน์โหลดใหม่จาก GitHub Release พร้อมตรวจ SHA-256) แสดงไฟล์ขาด/เปลี่ยน/ล้าสมัย และมีปุ่ม "อัปเดต manifest"
  - **Mods / ReShade**: หน้ายังเป็นที่วางแผนไว้ ยังไม่มีการติดตั้งมอดหรือเลือกพรีเซ็ต ReShade (ไม่แจกไบนารี ReShade)
  - **Log**: อ่านไฟล์ log ล่าสุดของ FiveM และวิเคราะห์สาเหตุที่พบบ่อยพร้อมหลักฐาน
  - **Repair**: สร้างแผนซ่อมและลงมือซ่อมโดย**ย้าย**ไฟล์เสียไปโฟลเดอร์สำรองพร้อมเวลา ไม่ลบไฟล์
  - **คัดลอกรายงานสรุป**: คัดลอกผลตรวจไฟล์, log, path, เวอร์ชัน เป็นข้อความสำหรับส่งให้ทีมงาน
- **อัปเดตตัวเองผ่าน GitHub Releases**: ตรวจเวอร์ชันใหม่จาก repo `Gvx14/VW-Launcher` อัตโนมัติตอนเปิดแอป (หรือกดปุ่ม "ตรวจอัปเดต" ที่ โซนระบบ → แท็บ Files), ดาวน์โหลดไฟล์ `*-setup.exe`, ตรวจ SHA-256 จาก `digest` ของ GitHub asset, ติดตั้งเงียบ (`/VERYSILENT`) แล้วปิดแอปเดิมอัตโนมัติ
- **ภาษาไทย/อังกฤษ**: สลับได้ในแอป ไทยเป็นค่าเริ่มต้น ข้อความทั้งสองภาษาต้องอ่านได้ที่ขนาดหน้าต่างต่ำสุด 1000×660
- **หน้าต่าง**: ค่าเริ่มต้น 1180×760, ขั้นต่ำ 1000×660, ธีมเข้ม, ไม่มีแถบชื่อหน้าต่างของ Windows

## ข้อจำกัดด้านความปลอดภัยและข้อมูล

- Launcher เขียนเฉพาะภายในโฟลเดอร์ FiveM **ไม่แตะโฟลเดอร์เกม GTA V**
- การซ่อมย้ายไฟล์ไปสำรองเท่านั้น ไม่ลบ และย้อนกลับได้
- Config, backup และไฟล์อัปเดตอยู่ในโปรไฟล์ผู้ใช้ `%APPDATA%\VWLauncher\` ไม่วางข้างไฟล์โปรแกรม
- ไม่มี token/secret ฝังใน launcher และไม่มี backend กลาง
- manifest ที่ฝังมากับแอปอาจล้าสมัยเมื่อเกมอัปเดต UI จะแสดงคำเตือนเมื่อตรวจพบ

## โครงสร้างโปรเจกต์

```
crates/vw-core/      ไลบรารี Rust: config, install, manifest, logs, diagnose, repair, server, update
crates/vw-cli/       CLI ตรวจไฟล์/ตรวจเครื่องมือ (`vw-cli check`)
crates/vw-core/assets/manifest.json  manifest ฝังมากับแอป (สร้างใหม่ด้วย npm run manifest:snapshot)
src-tauri/           Tauri 2 shell และคำสั่ง IPC (`src-tauri/src/lib.rs`)
src/                 UI React + TypeScript + Tailwind (หน้า home, system, คอมโพเนนต์, i18n)
docs/                DESIGN.md, spec.md, RELEASING.md, adr/
PRODUCT.md           เป้าหมายผลิตภัณฑ์และข้อจำกัด
GLOSSARY.md          คำศัพท์ประจำโดเมน
```

## ความต้องการของเครื่องพัฒนา

- Windows 10/11 (x64) พร้อม WebView2 Runtime
- Node.js + npm (โปรเจกต์ใช้ Vite 8, TypeScript 6)
- Rust toolchain (edition 2024) และ MSVC Build Tools
- FiveM ติดตั้งอยู่บนเครื่องถ้าต้องการทดสอบกับข้อมูลจริง

## รันตอนพัฒนา

```bash
npm install
npm run dev            # Vite dev server ที่ http://localhost:1420
# อีก terminal:
cargo build --manifest-path src-tauri/Cargo.toml
./target/debug/vw-launcher.exe
```

หรือใช้ `npm run tauri dev` เพื่อรันทั้ง frontend และ Tauri พร้อมกัน
ตัว debug exe จะโหลดจาก `http://localhost:1420` ดังนั้น Vite ต้องเปิดอยู่

## build ตัวติดตั้ง

```bash
npm run build:installer
```

ได้ไฟล์ `target/release/bundle/inno/VW.Launcher_<version>_x64-setup.exe` (ต้องติดตั้ง Inno Setup 6 ก่อน)
วิธี bump เวอร์ชัน ตั้งชื่อไฟล์ และปล่อย release ดูที่ [docs/RELEASING.md](docs/RELEASING.md)

## การตรวจสอบ

```bash
npx tsc --noEmit
npm run build
cargo check --workspace
cargo test -p vw-core
```

## การตั้งค่า

ไฟล์ `%APPDATA%\VWLauncher\config.json` เก็บภาษา, เป้าหมายเซิร์ฟเวอร์ (`host`, `status_url`, `label`), ตำแหน่ง FiveM (`five_m_root`) และ repo สำหรับอัปเดต (`update_repo`)

- `status_url` ค่าเริ่มต้น `https://frontend.cfx-services.net/api/servers/single/vqj3ymq` (อ่านรายการเซิร์ฟเวอร์สาธารณะของ Cfx.re ตาม join code; ถ้าตั้งเป็น URL เซิร์ฟเวอร์ FiveM ตรง ๆ จะอ่าน `/info.json`, `/players.json` แทน)
- `update_repo` ค่าเริ่มต้น `Gvx14/VW-Launcher` เปลี่ยนได้ผ่าน config หรือ env `VW_UPDATE_REPO=owner/name`
- `VW_UPDATE_API_BASE` ใช้ชี้ GitHub API จำลองสำหรับทดสอบ (ค่าเริ่มต้น `https://api.github.com`) — รัน mock ได้ด้วย `npm run mock:update` ดูขั้นตอนใน [docs/RELEASING.md](docs/RELEASING.md)
- `VW_CONFIG_DIR` ใช้เปลี่ยนโฟลเดอร์ config สำหรับทดสอบ

## เอกสารเพิ่มเติม

- [PRODUCT.md](PRODUCT.md) — เป้าหมาย ผู้ใช้ และข้อจำกัดผลิตภัณฑ์
- [docs/RELEASING.md](docs/RELEASING.md) — วิธีปล่อยเวอร์ชันใหม่ขึ้น GitHub Releases
- [docs/DESIGN.md](docs/DESIGN.md) — แนวทางดีไซน์
- [docs/spec.md](docs/spec.md) — สเปกของระบบ
- [GLOSSARY.md](GLOSSARY.md) — คำศัพท์ประจำโดเมน

---

## English summary

VW Launcher is a Windows desktop launcher for the FiveM roleplay server **VW Server** (`cfx.re/join/vqj3ymq`), built with Tauri 2, React 19 and Rust. Everything runs on the player's PC: no central backend, no login, no Discord feed.

- **Home**: live server status from FiveM `/info.json` and `/players.json` every 15 s, player capacity, 7-day play heatmap, join button, file-check reminder.
- **System**: bundled manifest file check (418 files, build 3258), mods/ReShade placeholders, newest FiveM log reader and diagnosis, backup-based repair (moves files, never deletes), and one-click report copy.
- **Self-update**: checks the latest GitHub Release (`Gvx14/VW-Launcher`), downloads the `*-setup.exe` asset, verifies SHA-256 against the GitHub asset digest, and runs the installer silently. See [docs/RELEASING.md](docs/RELEASING.md).
- **Thai/English** UI, readable down to 1000×660.
- **Safety**: writes only inside the FiveM folder, never inside GTA V, no ReShade binaries, no secrets embedded.

**Develop**: `npm install`, `npm run dev`, then build and start `target/debug/vw-launcher.exe` (or `npm run tauri dev`).
**Build installer**: `npm run build:installer` → `target/release/bundle/inno/VW.Launcher_<version>_x64-setup.exe` (requires Inno Setup 6).
**Check**: `npx tsc --noEmit`, `npm run build`, `cargo check --workspace`, `cargo test -p vw-core`.
