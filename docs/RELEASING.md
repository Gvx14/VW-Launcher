# วิธีปล่อยเวอร์ชันใหม่ (GitHub Releases)

Launcher ตรวจเวอร์ชันใหม่จาก GitHub Releases ของ repo `Gvx14/VW-Launcher` โดยตรง ไม่มี server กลาง
ขั้นตอนทั้งหมดทำบน Windows

## สรุปสั้น (checklist)

1. ปิดแอป `vw-launcher.exe` ที่เปิดอยู่
2. bump เวอร์ชันเป็น `X.Y.Z` ให้ครบทุกไฟล์ (หัวข้อถัดไป)
3. รัน `npm run release` — build ไฟล์ติดตั้ง, สร้าง release tag `vX.Y.Z` (published, latest), แนบไฟล์ติดตั้งและ `manifest.json`, ตรวจ digest ให้เอง (ถ้า build ไว้แล้ว ใช้ `npm run release -- --skip-build`)
4. ตรวจไฟล์ `src-tauri/target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe`
5. เปิด `https://api.github.com/repos/Gvx14/VW-Launcher/releases/latest` ตรวจว่าเห็น tag และ asset ทั้ง `*-setup.exe` และ `manifest.json`

## หน้าจอเปิดแอป (Setup, Intro, Update)

### Setup ครั้งแรก

ถ้าใน `%APPDATA%\VWLauncher\config.json` ยังไม่มีค่า `setup_done: true` (เช่น เพิ่งติดตั้งใหม่ หรืออัปเดตจากเวอร์ชันเก่าที่ยังไม่มีค่านี้) แอปจะเปิดหน้า "ตั้งค่าเริ่มต้น" ก่อนหน้าแรก

- แสดงโฟลเดอร์ FiveM, โฟลเดอร์ GTA V และไฟล์ FiveM ที่ตรวจพบ พร้อมปุ่ม Browse (เลือกใหม่) และปุ่มเปิดโฟลเดอร์
- ถ้าไม่พบ FiveM ในเครื่อง จะขึ้นคำเตือน "ไม่พบโฟลเดอร์ FiveM ในเครื่องนี้" และบอกให้กด Browse เลือกโฟลเดอร์ FiveM ที่มี `FiveM.app` อยู่ข้างใน
- ถ้าเลือกโฟลเดอร์ที่ไม่มี `FiveM.app` จะขึ้น error "บันทึกตำแหน่งใหม่ไม่สำเร็จ" พร้อมปุ่มลองใหม่
- เลือกธีม (สว่าง/มืด) และภาษา (ไทย/อังกฤษ) ได้
- กด "เริ่มใช้งาน" แล้วแอปจะบันทึก `setup_done: true` (คำสั่ง `complete_setup`) และไปหน้า Intro

### Intro VINEWOOD

ทุกครั้งที่เปิดแอป (หลังผ่าน Setup แล้ว) จะเห็นหน้า Intro เต็มหน้าต่าง พื้นหลังเป็นสีตามธีมที่เลือก และข้อความ `VINEWOOD` เล่นแอนิเมชัน `DiaTextReveal` (component `@magicui/dia-text-reveal`)

ระหว่างที่ Intro เล่น แอปจะเช็กอัปเดตเบื้องหลังทันที (ผ่าน `update_check`)

- **ไม่มีอัปเดต / เช็กไม่สำเร็จ:** Intro เฟดออกแล้วเปิดหน้า Home
- **มีอัปเดต:** ต่อจาก Intro จะเห็นการ์ดแจ้งเวอร์ชันใหม่พร้อมปุ่ม **Update now** (ไม่ติดตั้งเอง ต้องกดปุ่ม)
  - กด **Update now** แล้วจะเห็นสถานะ downloading (มีเปอร์เซ็นต์) → verifying → installing แล้วแอปจะปิด ติดตั้งเงียบ ๆ และเปิดใหม่
  - ถ้าติดตั้งไม่สำเร็จ จะมีปุ่มลองใหม่ และปุ่ม "เข้าแอปต่อ"
- ระหว่างที่มีอัปเดตค้างอยู่ (สถานะ available หรือ downloading) ปุ่ม Connect ในหน้า Home และปุ่ม Enter จะถูกปิด พร้อมข้อความ "มีอัปเดตใหม่ ต้องอัปเดตก่อนจึงจะเข้าเซิร์ฟเวอร์ได้"

### ปุ่มตรวจอัปเดต

ปุ่มตรวจอัปเดตอยู่ในแถบด้านบนของหน้าต่าง ข้างปุ่มสลับธีม ข้อความสถานะ (เช่น "ใช้เวอร์ชันล่าสุดแล้ว" หรือ "มีเวอร์ชันใหม่ X.Y.Z") แสดงข้างปุ่ม

- ถ้าพบอัปเดตขณะใช้งานแอปอยู่ จะมีแถบแจ้ง "มีเวอร์ชันใหม่ X.Y.Z" พร้อมปุ่ม **Update now** ด้านบน และปุ่ม Connect ถูกปิดจนกว่าจะอัปเดต

## 1. ตั้งเลขเวอร์ชัน

ใช้รูปแบบ `major.minor.patch` เช่น `1.0.0`, `1.0.1`, `1.1.0`
Launcher เทียบเฉพาะตัวเลข 3 ชุดนี้ (ส่วน `-suffix` ถูกตัดทิ้ง) และ tag ต้องมากกว่าเวอร์ชันปัจจุบันจึงจะขึ้นปุ่มอัปเดต

เวอร์ชันต้องตรงกันทั้ง 4 ไฟล์นี้:

| ไฟล์ | จุดที่แก้ |
| --- | --- |
| `Cargo.toml` | `[workspace.package]` → `version` |
| `src-tauri/tauri.conf.json` | `"version"` |
| `package.json` | `"version"` |
| `package-lock.json` | `"version"` และ `packages[""].version` |

วิธีที่ง่าย:

```bash
# อัปเดต package.json + package-lock.json พร้อมกัน (ไม่สร้าง git tag)
npm version 1.0.1 --no-git-tag-version
```

จากนั้นแก้ `Cargo.toml` และ `src-tauri/tauri.conf.json` เป็น `1.0.1` เอง (หรือแก้ทั้ง 4 ไฟล์ด้วยมือ)
`crates/vw-core` และ `crates/vw-cli` ใช้ `version.workspace = true` จึงไม่ต้องแก้

ตรวจว่าไม่มีเลขเก่าหลงเหลือ:

```bash
grep -rn "0\.1\.0" Cargo.toml package.json src-tauri/tauri.conf.json
```

## 2. build ไฟล์ติดตั้ง

ปิดแอปก่อน (ไม่ให้ไฟล์ถูกล็อก) แล้วรัน:

```bash
npm run build:installer
```

คำสั่งนี้จะ (1) build แอปด้วย `tauri build --no-bundle` แล้ว (2) compile `src-tauri/inno/installer.iss` ด้วย Inno Setup (ISCC.exe)
ต้องติดตั้ง Inno Setup 6 ก่อน (https://jrsoftware.org/isinfo.php)

ได้ไฟล์ที่:

```
src-tauri/target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe
```

ชื่อไฟล์มาจาก `productName` + `version` + สถาปัตยกรรม ใน `src-tauri/tauri.conf.json`
อย่าเปลี่ยน `productName` หรือ `identifier` ถ้าไม่จำเป็น

## 3. ตั้งชื่อไฟล์ติดตั้ง

Launcher เลือกไฟล์ติดตั้งจาก release asset ตามกฎนี้ (`crates/vw-core/src/update.rs`):

- ชื่อไฟล์ต้องลงท้ายด้วย `-setup.exe` (ตัวพิมพ์เล็ก/ใหญ่ไม่สำคัญ)
- ถ้ามีหลายไฟล์ จะเลือกไฟล์ที่มีเลขเวอร์ชันอยู่ในชื่อ และมี `x64`
- ไฟล์อื่นใน release เช่น `.msi`, `.zip`, `.txt` จะไม่ถูกเลือก

ดังนั้นชื่อมาตรฐานคือ:

```
VW Launcher_X.Y.Z_x64-setup.exe
```

หรือใช้จุดแทนช่องว่างก็ได้:

```
VW.Launcher_X.Y.Z_x64-setup.exe
```

หมายเหตุ: ตอนอัปโหลดผ่าน GitHub API ชื่อที่มีช่องว่างจะกลายเป็นจุดอัตโนมัติ (`VW.Launcher_1.0.0_x64-setup.exe`)
ทั้งสองแบบใช้ได้ ไม่ต้องแก้โค้ด
ห้ามเปลี่ยนชื่อเป็นอย่างอื่นที่ไม่ได้ลงท้าย `-setup.exe` เพราะแอปจะหาไฟล์ติดตั้งไม่เจอ

## 3.5 Manifest ของไฟล์เกม (`manifest.json`)

Launcher มี manifest ฝังมากับแอป (build 3258) และสามารถดาวน์โหลด manifest ใหม่จาก GitHub Release ได้

- ตอนเปิดแอป (ระหว่าง Intro) launcher จะอ่าน release ล่าสุดและมองหา asset ชื่อ `manifest.json`
- asset ต้องมี `digest` (`sha256:...`) จาก GitHub ถ้าไม่มีหรือ hash ไม่ตรง แอปจะไม่ใช้ไฟล์นั้นและคง manifest เดิมไว้
- แอปใช้ manifest ใหม่เมื่อ `game_build` ในไฟล์มากกว่า build ที่ใช้อยู่ (หรือใช้ build เดียวกันเมื่อกดปุ่ม **อัปเดต manifest** ในหน้า System → Files)
- ไฟล์ที่ดาวน์โหลดจะเก็บที่ `%APPDATA%\VWLauncher\manifest.json` และใช้แทน manifest ที่ฝังมา
- ทุก release ต้องแนบ `manifest.json` คู่กับไฟล์ติดตั้งเสมอ (ถ้าไม่มี การ refresh จะไม่ทำอะไร) `npm run release` แนบให้อัตโนมัติ
- ในหน้า System → Files มีปุ่ม **อัปเดต manifest** สำหรับบังคับตรวจใหม่ทันที

### อัปเดต manifest เมื่อ FiveM / GTA V มี build ใหม่

ทำบนเครื่องที่ติดตั้ง FiveM ปกติ (ไม่ใช่เครื่องที่ไฟล์เสีย):

1. ปิด FiveM ให้สนิท แล้วอัปเดต FiveM ให้เป็น build ล่าสุด
2. รัน `npm run manifest:snapshot` (เทียบเท่า `cargo run -p vw-cli -- snapshot crates/vw-core/assets/manifest.json`)
3. ตรวจว่า `game_build` ใน `crates/vw-core/assets/manifest.json` เป็น build ใหม่ แล้ว commit
4. แนบไฟล์ `crates/vw-core/assets/manifest.json` เป็น asset ชื่อ `manifest.json` ใน GitHub Release เดียวกับไฟล์ติดตั้ง

ผู้เล่นที่ยังใช้ launcher เวอร์ชันเก่าจะได้รับ manifest ใหม่โดยไม่ต้องอัปเดตตัว launcher

## 4. สร้าง GitHub Release

### วิธีหลัก: `npm run release`

หลัง bump เวอร์ชันและ commit/push ขึ้น `main` แล้ว รัน:

```bash
npm run release
```

สคริปต์จะตรวจว่าเลขเวอร์ชันตรงกันทุกไฟล์, build ตัวติดตั้ง (ข้ามได้ด้วย `--skip-build`), สร้าง release `vX.Y.Z` ถ้ายังไม่มี, อัปโหลดไฟล์ติดตั้งและ `crates/vw-core/assets/manifest.json` (แนบ `manifest.json` เสมอ), แล้วตรวจ digest กับไฟล์ในเครื่อง
ใช้ `GITHUB_TOKEN` หรือ git credential ของเครื่องได้เลย

release notes หลายบรรทัดบน Windows ให้เก็บข้อความไว้ในไฟล์แล้วส่งด้วย `--notes-file` (เพราะ shell ของ Windows ตัดข้อความที่มีบรรทัดใหม่ใน `--notes "..."` เหลือแค่บรรทัดแรก):

```bash
npm run release -- --notes-file release-notes.txt
```

หรือถ้าใช้ `--notes` บนบรรทัดเดียว ให้พิมพ์ `\n` แทนการขึ้นบรรทัดใหม่ได้ เช่น `-- --notes "VW Launcher 1.2.4\n\n- แก้ปุ่มเล่นค้าง"`
ถ้ามี release ของเวอร์ชันนั้นอยู่แล้วและส่ง notes มาด้วย สคริปต์จะอัปเดตข้อความ release ให้ตรงกับที่ส่งมา

### วิธีสำรอง: หน้าเว็บ GitHub

ทำผ่านหน้าเว็บ GitHub ที่ `https://github.com/Gvx14/VW-Launcher/releases/new`:

- **Choose a tag**: พิมพ์ `vX.Y.Z` แล้วกด Create new tag on publish (เช่น `v1.0.1` — ต้องมี `v` นำหน้าได้)
- **Target**: `main`
- **Release title**: `VW Launcher X.Y.Z`
- **Description**: สรุปสิ่งที่เปลี่ยน (ตัวอย่างด้านล่าง)
- แนบไฟล์ `src-tauri/target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe` และ `crates/vw-core/assets/manifest.json` (ตั้งชื่อ asset ว่า `manifest.json`)
- ติ๊ก **Set as the latest release**
- ไม่ติ๊ก **Set as a pre-release** และไม่กด Save draft (draft จะไม่ถูกมองเห็น)
- กด **Publish release**

ตัวอย่าง release notes:

```
VW Launcher 1.0.1

- แก้ปุ่มเล่นค้างตอนเซิร์ฟเวอร์ออฟไลน์
- ปรับข้อความหน้าโซนระบบ
```

ถ้าใช้ GitHub CLI (`gh`) แทนหน้าเว็บ:

```bash
gh release create v1.0.1 "src-tauri/target/release/bundle/inno/VW.Launcher_1.0.1_x64-setup.exe" \
  crates/vw-core/assets/manifest.json \
  --repo Gvx14/VW-Launcher \
  --title "VW Launcher 1.0.1" \
  --notes "VW Launcher 1.0.1" \
  --latest
```

## 5. ตรวจหลังปล่อย

```bash
curl -sS -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/Gvx14/VW-Launcher/releases/latest
```

ตรวจว่า:

- `tag_name` เป็น `vX.Y.Z` และ `draft` / `prerelease` เป็น `false`
- `assets` มีไฟล์ `*-setup.exe` ขนาดตรงกับไฟล์ในเครื่อง
- `digest` เป็น `sha256:<hash>` ตรงกับ `sha256sum` ของไฟล์ในเครื่อง

```bash
sha256sum "src-tauri/target/release/bundle/inno/VW.Launcher_1.0.1_x64-setup.exe"
```

### ทดสอบในแอป

ถ้าเครื่องมีแอปเวอร์ชันเก่าอยู่:

> หมายเหตุ: ถ้ารันไฟล์ setup เวอร์ชันเก่าทับเวอร์ชันใหม่ที่ติดตั้งอยู่ Inno Setup จะข้ามการติดตั้งให้เอง และไฟล์ที่ติดตั้งยังเป็นเวอร์ชันใหม่เหมือนเดิม ดังนั้นก่อนทดสอบอัปเดตจากเวอร์ชันเก่า ต้องถอนการติดตั้งเวอร์ชันใหม่ออกก่อน (เช่น รัน `unins000.exe /VERYSILENT /NORESTART`) แล้วจึงติดตั้งเวอร์ชันเก่า

1. เปิดแอปเวอร์ชันเก่า (หรือ build ใหม่ก่อน bump)
2. ถ้าเป็นรอบแรก (ไม่มี `setup_done` ใน config) จะเห็นหน้า Setup ครั้งแรกก่อน: ตรวจโฟลเดอร์ เลือกธีมและภาษา แล้วกด "เริ่มใช้งาน"
3. ดู Intro `VINEWOOD` แล้วแอปจะเปิดหน้า Home
4. ระหว่าง Intro แอปจะเช็กอัปเดตเอง ถ้ามีเวอร์ชันใหม่ จะเห็นการ์ด "มีเวอร์ชันใหม่ X.Y.Z" + ปุ่ม **Update now** ต่อจาก Intro
5. ตรวจว่ายังไม่มีการดาวน์โหลดก่อนกด **Update now** แล้วจึงกดปุ่มเพื่อทดสอบดาวน์โหลด + ติดตั้งเงียบจริง (แอปจะปิดแล้วติดตั้งทับเอง)
6. ถ้าต้องการดูกรณีตรวจพบอัปเดตขณะใช้งานแอปอยู่ ให้เปิดแอปให้ขึ้น "ใช้เวอร์ชันล่าสุดแล้ว" ก่อน แล้วค่อยปล่อย release ใหม่ หรือกดปุ่มตรวจอัปเดตที่แถบด้านบน ควรเห็นแถบแจ้งเตือนด้านบน และปุ่ม Connect ถูกปิด

ถ้าไม่ต้องการติดตั้งทับเครื่อง ให้ข้ามข้อ 5 และตรวจแค่หน้า Setup, Intro และการ์ดแจ้งเตือน

## ทดสอบด้วย mock server (ไม่ต้องมี release จริง)

สคริปต์ `scripts/mock-update-server.mjs` จำลอง GitHub Releases API และไฟล์ติดตั้งให้ในเครื่อง
ค่าเริ่มต้นจะอ่านเวอร์ชันจาก `package.json` แล้วตั้งเวอร์ชัน mock เป็นเลขถัดไป (เช่น `1.0.0` → `1.0.1`)

1. เปิด Vite dev server (ถ้าใช้ debug exe):

   ```bash
   npm run dev
   ```

2. เปิด mock server ในอีกหน้าต่าง:

   ```bash
   npm run mock:update
   # ตัวเลือกเพิ่มเติม:
   # npm run mock:update -- --port 8799 --version 1.0.1
   # npm run mock:update -- --no-digest   (asset ไม่มี digest → ต้องถูกปฏิเสธ)
   # npm run mock:update -- --bad-name    (ชื่อไฟล์เป็น .msi → ต้องขึ้น error)
   ```

3. รัน launcher ชี้ไปที่ mock:

   ```bash
   # Git Bash
   VW_UPDATE_API_BASE=http://127.0.0.1:8799 ./target/debug/vw-launcher.exe
   ```

   ```powershell
   # PowerShell
   $env:VW_UPDATE_API_BASE = "http://127.0.0.1:8799"
   .\target\debug\vw-launcher.exe
   ```

4. ผลที่ควรเห็น:

   | กรณี | ผลที่คาดหวัง |
   | --- | --- |
   | ค่าเริ่มต้น | Intro แสดงการ์ด "มีเวอร์ชันใหม่ X.Y.Z" + ปุ่ม **Update now** (ไม่เริ่มติดตั้งเอง) |
   | `--no-digest` | กด Update now แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release asset has no sha256 digest` |
   | `--bad-name` | กด Update now แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release has no Windows setup asset` |
   | `--manifest-build 9999` | manifest ใน mock มี build 9999 → launcher ดาวน์โหลดและใช้ manifest ใหม่ |
   | `--no-manifest` | release ไม่มี manifest → launcher ใช้ manifest เดิมต่อ |
   | `--bad-manifest-digest` | hash ของ manifest ไม่ตรง → launcher ปฏิเสธและใช้ manifest เดิม |

   ถ้าต้องการทดสอบดาวน์โหลดกับ mock ให้กด **Update now** บนการ์ดใน Intro (หรือแถบแจ้งเตือนด้านบนเมื่ออยู่ในแอป): แอปจะดาวน์โหลดไฟล์ dummy,
   ตรวจ SHA-256, สั่งเปิดไฟล์ติดตั้งผ่าน PowerShell แล้วปิดตัวเอง
   ไฟล์ที่ดาวน์โหลดจะอยู่ที่ `%APPDATA%\VWLauncher\update\`

5. ตรวจ API ของ mock ตรง ๆ ด้วย:

   ```bash
   curl http://127.0.0.1:8799/repos/Gvx14/VW-Launcher/releases/latest
   ```

กด `Ctrl+C` เพื่อหยุด mock server

## หมายเหตุสำหรับผู้ดูแล

- **repo ปลายทาง**: ค่าเริ่มต้น `Gvx14/VW-Launcher` เปลี่ยนได้ที่ `update_repo` ใน
  `%APPDATA%\VWLauncher\config.json` หรือ env `VW_UPDATE_REPO=owner/name`
- **ตรวจ SHA-256**: แอปตรวจ checksum ทุกครั้งด้วย `digest` (`sha256:...`) ของ asset
  ถ้า release ไม่มี digest แอปจะปฏิเสธการอัปเดต
- **แอปเช็กตอนเปิด**: ตรวจเงียบ ๆ ระหว่าง Intro ไม่รบกวนถ้าไม่มีเน็ตหรือยังไม่มี release
- **ปุ่มตรวจเอง**: อยู่ที่แถบด้านบนของหน้าต่าง ข้างปุ่มสลับธีม พร้อมข้อความสถานะข้างปุ่ม
- **Setup ครั้งแรก**: เก็บสถานะใน `setup_done` ของ `config.json` ถ้าต้องการดูหน้า Setup อีกครั้ง ให้ตั้ง `setup_done` เป็น `false` หรือลบ `config.json`
- **ต้องปิดแอปก่อนติดตั้ง**: ตัวติดตั้งจะรอให้โปรเซสเดิมปิดก่อนแล้วจึงติดตั้งแบบเงียบ (`/VERYSILENT`)
- **ทดสอบกับ API จำลอง**: ตั้ง env `VW_UPDATE_API_BASE=http://127.0.0.1:8799` ชี้ไป server จำลองที่ตอบรูปแบบเดียวกับ GitHub API ได้
- **ถ้าต้องการให้ไฟล์ติดตั้งติดมากับ repo ด้วย**: อย่า commit ไฟล์ `.exe` ขึ้น source ให้แนบเฉพาะใน Releases
