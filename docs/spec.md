# VW Launcher — สเปก

Launcher สำหรับเซิร์ฟเวอร์ FiveM เดียว (`vqj3ymq`, port `30120`) เขียนด้วย Rust
UI ด้วย Tauri 2 + React + TypeScript

## 1. ขอบเขตที่ตกลงแล้ว

| หัวข้อ | ข้อสรุป |
|---|---|
| จำนวนเซิร์ฟเวอร์ | เซิร์ฟเวอร์เดียวของเจ้าของโปรเจกต์ |
| Edition | FiveM Legacy (graphics mod ใช้ได้) — ต้องตรวจและซ่อนฟีเจอร์ถ้าเป็น Enhanced |
| สิทธิ์ฝั่งเซิร์ฟเวอร์ | เจ้าของมีสิทธิ์เต็ม (txAdmin + resource) |
| Mod | แจกเฉพาะ preset `.ini` และจัดไฟล์ให้ — **ไม่แจกไบนารีของ ReShade** |
| ตรวจไฟล์ | เทียบกับ manifest ที่ฝังมากับ launcher |
| อัปเดตอัตโนมัติ | เฉพาะตัว launcher ผ่าน GitHub Releases |
| Crash | อ่าน log แล้วจับ pattern + เสนอปุ่มซ่อมที่ปลอดภัย |
| Whitelist Discord | เป็น UI gate เท่านั้น ไม่ใช่การป้องกัน |
| Log | เก็บในเครื่อง ส่งเฉพาะเมื่อผู้เล่นกด |
| ภาษา UI | ไทยและอังกฤษ สลับได้ |

## 2. โครงสร้างโปรเจกต์

```
Cargo.toml            # workspace
crates/vw-core/       # ตรรกะทั้งหมด ไม่ผูกกับ Tauri
crates/vw-cli/        # เครื่องมือ dev เรียก vw-core ตรง ๆ (ไม่ต้องเปิด UI)
src-tauri/            # ชั้นบาง: ประกาศ command แล้วเรียก vw-core
src/                  # React UI
docs/adr/             # บันทึกการตัดสินใจ
GLOSSARY.md           # คำศัพท์ประจำโดเมน
```

`vw-cli` มีไว้เพราะ UI รันช้าและ debug ยาก ถ้าฟีเจอร์ทำงานผ่าน `vw-cli` ได้ แปลว่า
ตรรกะไม่รั่วเข้าไปอยู่ในชั้น Tauri

## 3. โมดูลใน vw-core

| โมดูล | หน้าที่ | อินเทอร์เฟซหลัก |
|---|---|---|
| `install` | หาโฟลเดอร์ FiveM, ตรวจ edition, หาโฟลเดอร์ GTA V | `Install::detect() -> Option<Install>` |
| `manifest` | โหลด manifest ที่ฝังมา และตรวจไฟล์ | `Manifest::check(&Install) -> CheckReport` |
| `connect` | สร้าง join URI และสั่งเปิด FiveM | `Connect::uri(&Target) -> String` |
| `logs` | หา log ล่าสุด, อ่านท่อนท้าย, จับ pattern | `Logs::tail(&Install, n) -> Vec<LogLine>` |
| `diagnose` | แปลง pattern เป็นสาเหตุที่อ่านรู้เรื่อง | `Diagnose::run(&[LogLine]) -> Diagnosis` |
| `repair` | สร้างแผนซ่อม แล้วลงมือทำพร้อม backup | `Repair::plan(&Diagnosis) -> Plan` |
| `mods` (เฟส 5) | ติดตั้ง/ถอน preset | `Mods::install(&Preset) -> InstalledMod` |
| `server` (เฟส 6) | ดึง `info.json` | `Server::status(&Target) -> Status` |

กติกา: โมดูลห้ามเรียกกันแบบสองทาง และห้ามมีโค้ด Tauri อยู่ข้างใน

## 4. ไฟล์ข้อมูล

เก็บที่ `%APPDATA%\VWLauncher\`

| ไฟล์ | เนื้อหา |
|---|---|
| `config.json` | ภาษา, ที่อยู่เซิร์ฟเวอร์, path ที่ผู้เล่นเลือกเอง |
| `manifest.json` | รายการไฟล์อ้างอิง (ฝังมากับ launcher, อ่านอย่างเดียว) |
| `mods.json` | mod ที่ติดตั้งแล้ว พร้อมรายการไฟล์ที่ mod สร้าง |
| `logs.db` | SQLite เก็บ index ของ session และ crash report |

### manifest.json

```json
{
  "schema": 1,
  "fiveMVersion": "string",
  "gameBuild": 3258,
  "files": [{ "path": "FiveM.app/...", "size": 1234, "sha256": "..." }]
}
```

`gameBuild` สำคัญ เพราะ GTA V patch เปลี่ยนไฟล์ ถ้า build ไม่ตรง ให้รายงานว่า
"manifest ล้าสมัย" ไม่ใช่ "ไฟล์เสีย"

## 5. กฎความปลอดภัย (บังคับ)

1. เขียนไฟล์ได้เฉพาะ path ใน allow-list: `FiveM.app\plugins`, `FiveM.app\data\cache`,
   `FiveM.app\data\server-cache`, `FiveM.app\data\server-cache-priv`,
   `FiveM.app\CitizenFX.ini`, `FiveM.app\caches.xml`
2. **ห้ามแตะโฟลเดอร์ติดตั้ง GTA V** ไม่ว่ากรณีใด
3. ทุกการซ่อม: แสดงแผนก่อน → สำรองไฟล์ → แก้ → เก็บ log ว่าทำอะไร
4. ไม่มี DLL injection และไม่อ่าน memory ของ process
5. ไม่ต้องสิทธิ์ admin
6. ห้ามดาวน์โหลดไฟล์ exe/dll จากโดเมนที่ไม่ใช่ allow-list

## 6. เฟสการทำงาน

| เฟส | สิ่งที่ได้ | เกณฑ์ผ่าน |
|---|---|---|
| P0 | scaffold + หา install + อ่าน version | `vw-cli info` พิมพ์ path ถูก |
| P1 | ตรวจไฟล์ด้วย manifest | `vw-cli check` รายงานไฟล์ที่ขาด |
| P2 | เข้าเซิร์ฟเวอร์ | `vw-cli play` เปิด FiveM แล้วเข้าเซิร์ฟเวอร์ได้จริง |
| P3 | เก็บ log + crash report | crash แล้วมี report ใน `logs.db` |
| P4 | ซ่อมเบื้องต้น | ซ่อมแล้วเกมเข้าได้ และย้อนกลับได้ |
| P5 | mod preset | ติดตั้ง/ถอน preset ได้ไม่เหลือไฟล์ค้าง |
| P6 | dashboard | เห็นสถานะเซิร์ฟเวอร์สด |
| P7 | Discord gate | ตรวจยศจาก Discord ได้ |
| P8 | auto-update | launcher อัปเดตตัวเองจาก GitHub Releases |

## 7. ยืนยันจากเครื่องจริงแล้ว (2026-12-12)

เก็บจากเครื่องพัฒนา `%LOCALAPPDATA%\FiveM\FiveM.app`

| สิ่งที่ตรวจ | ผล |
|---|---|
| path ของ GTA V | `CitizenFX.ini` → `[Game] IVPath=D:\Program Files\Epic games\GTAV` |
| build ของเกม | `DefaultBuild=3258`, `SavedBuildNumber=3570` |
| ช่องทางอัปเดต | `UpdateChannel=canary`, `PureLevel=0` |
| บรรทัด ReShade | `ReShade5=ID:f81014c2` **ตามด้วยข้อความอื่น** → ใช้ regex `ReShade5=ID:([0-9a-f]+)` |
| โฟลเดอร์ plugins | มี `dxgi.dll`, `ReShade.ini`, `reshade-shaders`, `QuantV.addon`, `sl.*.dll` |
| ไฟล์ crash | `<uuid>.dmp` และ `<uuid>.dmp.gamelog` คู่กันทุกครั้ง |
| ไฟล์ log | `logs\CitizenFX_log_<yyyy-mm-ddThhmmss>.log` |
| โฟลเดอร์ mod ของ FiveM | `FiveM.app\mods` มีอยู่จริง |
| WebView2 | 158.0.4370.61 ติดตั้งแล้ว |

`.dmp.gamelog` เป็นข้อความธรรมดาและอ่านง่ายกว่า `.dmp` มาก จึงใช้เป็นแหล่งหลัก
ในการวิเคราะห์ crash และใช้ `.dmp` เป็นหลักฐานประกอบเท่านั้น

## 8. วิธีรัน

```bash
npm install
npm run tauri dev   # วิธีที่ควรใช้: เปิด Vite และตัวแอปพร้อมกัน
```

**หน้าตาและระบบดีไซน์:** ดู `docs/DESIGN.md` (สี ฟอนต์ ระยะ กรอบหน้าต่าง และไฟล์โลโก้)
หน้าแรก = สถานะเซิร์ฟเวอร์/ผู้เล่น/ปุ่ม PLAY, หน้าที่สอง (ระบบ) = ไฟล์, มอด์, ReShade, Log, ซ่อม

**ข้อควรระวัง:** `target/debug/vw-launcher.exe` เป็น debug build ที่โหลดจาก
`http://localhost:1420` ตาม `devUrl` ถ้าเปิดไฟล์นี้โดยไม่มี `npm run dev` รันอยู่
หน้าต่างจะขึ้น "can't reach this page" — ไม่ใช่แอปพัง

ถ้าต้องการ .exe ที่เปิดได้เดี่ยว ๆ ให้ build แบบ release ซึ่งฝัง `dist/` ไว้ในตัว:

```bash
npm run build
cargo build -p vw-launcher --release   # ได้ target/release/vw-launcher.exe
```

เครื่องมือฝั่ง Rust ไม่ต้องเปิด UI:

```bash
cargo test -p vw-core
cargo run -p vw-cli -- info
cargo run -p vw-cli -- diagnose
cargo run -p vw-cli -- snapshot   # สร้าง manifest จากเครื่องที่ยังปกติ
cargo run -p vw-cli -- check
cargo run -p vw-cli -- repair     # ดูแผนก่อน ยังไม่แก้อะไร
```

## 9. ยังไม่ยืนยัน ต้องทดสอบจริง

- เปิด FiveM ด้วย `fivem://connect/...` จากโปรเซส Rust (`ShellExecuteW`) ว่าทำงานได้
- วิธีตรวจ Legacy กับ Enhanced ที่แน่นอน (`PureLevel` หรือ `DefaultBuild`)
- `info.json` อาจตอบ 403 หรือถูกจำกัด rate ถ้าเซิร์ฟเวอร์เปิด host privacy
- การอ่าน `.dmp.gamelog` ว่าโครงสร้างคงที่ทุกเวอร์ชัน
- เครื่องผู้เล่นส่วนใหญ่ใช้ `UpdateChannel` อะไร (เครื่องนี้เป็น `canary`)
