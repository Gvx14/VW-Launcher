# วิธีปล่อยเวอร์ชันใหม่ (GitHub Releases)

Launcher ตรวจเวอร์ชันใหม่จาก GitHub Releases ของ repo `Gvx14/VW-Launcher` โดยตรง ไม่มี server กลาง
ขั้นตอนทั้งหมดทำบน Windows

## สรุปสั้น (checklist)

1. ปิดแอป `vw-launcher.exe` ที่เปิดอยู่
2. bump เวอร์ชันเป็น `X.Y.Z` ให้ครบทุกไฟล์ (หัวข้อถัดไป)
3. รัน `npm run build:installer` (หรือ `powershell -File scripts/build-installer.ps1`)
4. ตรวจไฟล์ `target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe`
5. สร้าง release tag `vX.Y.Z` (published, ไม่ติ๊ก prerelease) แล้วแนบไฟล์ติดตั้ง
6. เปิด `https://api.github.com/repos/Gvx14/VW-Launcher/releases/latest` ตรวจว่าเห็น tag และ asset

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
target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe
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

## 4. สร้าง GitHub Release

ทำผ่านหน้าเว็บ GitHub ที่ `https://github.com/Gvx14/VW-Launcher/releases/new`:

- **Choose a tag**: พิมพ์ `vX.Y.Z` แล้วกด Create new tag on publish (เช่น `v1.0.1` — ต้องมี `v` นำหน้าได้)
- **Target**: `main`
- **Release title**: `VW Launcher X.Y.Z`
- **Description**: สรุปสิ่งที่เปลี่ยน (ตัวอย่างด้านล่าง)
- แนบไฟล์ `target/release/bundle/inno/VW.Launcher_X.Y.Z_x64-setup.exe`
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
gh release create v1.0.1 "target/release/bundle/inno/VW.Launcher_1.0.1_x64-setup.exe" \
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
sha256sum "target/release/bundle/inno/VW.Launcher_1.0.1_x64-setup.exe"
```

### ทดสอบในแอป

ถ้าเครื่องมีแอปเวอร์ชันเก่าอยู่:

1. เปิด Vite dev: `npm run dev`
2. เปิดแอปเวอร์ชันเก่า (หรือ build debug ก่อน bump) → ควรขึ้นแถบ "มีเวอร์ชันใหม่ X.Y.Z" + ปุ่ม "อัปเดตตอนนี้"
3. กดปุ่มเพื่อทดสอบดาวน์โหลด + ติดตั้งเงียบจริง (แอปจะปิดแล้วติดตั้งทับเอง)

ถ้าไม่ต้องการติดตั้งทับเครื่อง ให้ข้ามข้อ 3 และตรวจแค่แถบแจ้งเตือน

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
   | ค่าเริ่มต้น | แถบ "มีเวอร์ชันใหม่ X.Y.Z" + ปุ่ม "อัปเดตตอนนี้" |
   | `--no-digest` | กด "ตรวจอัปเดต" แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release asset has no sha256 digest` |
   | `--bad-name` | กด "ตรวจอัปเดต" แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release has no Windows setup asset` |

   ถ้าต้องการทดสอบดาวน์โหลดกับ mock ให้กด "อัปเดตตอนนี้": แอปจะดาวน์โหลดไฟล์ dummy,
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
- **แอปเช็กตอนเปิด**: ตรวจเงียบ ๆ ไม่รบกวนถ้าไม่มีเน็ตหรือยังไม่มี release
- **ปุ่มตรวจเอง**: อยู่ที่ โซนระบบ → แท็บไฟล์ → ปุ่ม "ตรวจอัปเดต" (มุมขวาล่าง)
- **ต้องปิดแอปก่อนติดตั้ง**: ตัวติดตั้งจะรอให้โปรเซสเดิมปิดก่อนแล้วจึงติดตั้งแบบเงียบ (`/VERYSILENT`)
- **ทดสอบกับ API จำลอง**: ตั้ง env `VW_UPDATE_API_BASE=http://127.0.0.1:8799` ชี้ไป server จำลองที่ตอบรูปแบบเดียวกับ GitHub API ได้
- **ถ้าต้องการให้ไฟล์ติดตั้งติดมากับ repo ด้วย**: อย่า commit ไฟล์ `.exe` ขึ้น source ให้แนบเฉพาะใน Releases
