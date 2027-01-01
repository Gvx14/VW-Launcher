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

Intro ไม่ได้เช็กอัปเดตระหว่างเล่น เมื่อแอนิเมชันจบ หน้าจอจะเปลี่ยนไปหน้าเช็กอัปเดต

### หน้าเช็กอัปเดตหลัง Intro

หลัง Intro แอปจะแสดงหน้า "กำลังตรวจอัปเดต" ก่อนเปิดหน้า Home ทุกครั้ง (component `UpdateScreen` ใน `src/components/update-screen.tsx`)

- พื้นหลังเป็น grid แบบเดียวกับหน้า Setup (component `AnimatedGridPattern`) การ์ดอยู่กึ่งกลางจอ
- กลางการ์ดเป็น `logo-mark.png` ของ launcher ที่ขยับตลอด (ลอย/หมุนเบา ๆ และแผ่นรองเปลี่ยนรูปทรง) พร้อมวงแหวน spinner หมุนรอบโลโก้ และไอคอน spinner ข้างข้อความ
- แอปเริ่มตรวจเวอร์ชันอัตโนมัติทันทีที่เข้าหน้า này (คำสั่ง `update_check`, ตรวจ `manifest.json` ด้วย `refresh_manifest`) ผู้ใช้ไม่ต้องกดเอง
- เมื่อตรวจได้คำตอบ แอปจะออกจากหน้านี้ทันที:
  - **ไม่มีอัปเดต:** เปิดหน้า Home ตามปกติ
  - **มีอัปเดต:** เปิดหน้า Home แล้วขึ้นหน้าต่างแจ้งเวอร์ชันใหม่ทันที
  - **ตรวจไม่สำเร็จ:** อยู่ที่หน้าเช็กต่อ แสดง "อัปเดตไม่สำเร็จ" พร้อมข้อความ error และปุ่ม **ลองใหม่** / **ข้ามไปก่อน** (ถ้าข้ามจะเข้า Home แล้วเห็นแถบ error "อัปเดตไม่สำเร็จ" ด้านบน)
- ระหว่างกำลังตรวจมีปุ่ม **ข้ามไปก่อน** ให้เข้าแอปได้ทันทีโดยไม่ต้องรอตรวจเสร็จ
- ระหว่างดาวน์โหลดอัปเดต หน้าจอเดียวกันนี้ถูกใช้แสดงสถานะ downloading (มีแถบเปอร์เซ็นต์) → verifying → installing แทนกล่องเดิม

### Alert แจ้งเวอร์ชันใหม่

เมื่อมีอัปเดตใหม่ แอปจะเปิดหน้าต่าง "มีเวอร์ชันใหม่ X.Y.Z" ขึ้นมาเองในหน้าแอป พร้อมข้อความว่าต้องอัปเดตก่อนจึงจะเข้าเซิร์ฟเวอร์ได้ และรายการ changelog ("มีอะไรใหม่") จาก release body ของ GitHub

- ปุ่ม **อัปเดตตอนนี้**: เริ่มดาวน์โหลดและติดตั้งทันที ระหว่างนั้นเห็นหน้า `UpdateScreen` เดียวกับหน้าเช็กอัปเดต แสดงขั้นตอนและเปอร์เซ็นต์ แล้วแอปจะปิด ติดตั้งเงียบ ๆ และเปิดใหม่
- ปุ่ม **ไว้ก่อน** (หรือปิดหน้าต่าง): ซ่อน alert ได้ แต่ปุ่ม Connect และปุ่ม Enter ในหน้า Home ยังถูกปิดจนกว่าจะอัปเดต พร้อมข้อความ "มีอัปเดตใหม่ ต้องอัปเดตก่อนจึงจะเข้าเซิร์ฟเวอร์ได้"
- ระหว่างที่มีอัปเดตค้างอยู่ (สถานะ available หรือ downloading) ปุ่ม Connect ในหน้า Home และปุ่ม Enter จะถูกปิดเสมอ
- ถ้าดาวน์โหลดหรือติดตั้งไม่สำเร็จ จะเห็นแถบ error "อัปเดตไม่สำเร็จ" ด้านบนของแอป
- ถ้าตัวติดตั้งทำงานล้มเหลวหลังแอปปิด สคริปต์จะคืนไฟล์ `.bak` กลับเป็นเวอร์ชันเดิม ลบไฟล์ `.bak` และไฟล์ `*-setup.exe` ในโฟลเดอร์ `update` (ถ้าคืนไฟล์ `.bak` ไม่สำเร็จ จะเก็บ `.bak` ไว้) เขียน marker `%APPDATA%\VWLauncher\update_failed.txt` แล้วเปิดแอปเดิมกลับมา ครั้งถัดไปที่เปิดแอปจะเห็นหน้าต่าง "อัปเดตไม่สำเร็จ" บอกเวอร์ชันที่ติดตั้งไม่สำเร็จและรหัสจากตัวติดตั้ง พร้อมปุ่ม **ลองใหม่** (ตรวจอัปเดตใหม่แล้วเปิด alert อีกครั้ง) และ **ปิด**
- แอปอ่าน marker โดยไม่ลบไฟล์ที่ถูกต้อง จึงไม่หายถ้า effect ทำงานซ้ำหรือแอปถูกปิดก่อนหน้าต่างขึ้น (คำสั่ง `update_failure` สำหรับอ่าน และ `clear_update_failure` สำหรับลบ)
- marker จะถูกลบในกรณีเหล่านี้:
  - ผู้ใช้กด **ปิด** หรือ **ลองใหม่** ในหน้าต่าง "อัปเดตไม่สำเร็จ"
  - เวอร์ชันใน marker เท่ากับเวอร์ชันที่ติดตั้งอยู่แล้ว (เช่น ผู้ใช้ติดตั้งอัปเดตเอง) แอปจะไม่แสดงหน้าต่างและล้าง marker ให้ทันที
  - marker มีรูปแบบเสีย เวอร์ชันว่าง หรืออ่านไฟล์ไม่ได้ (ไม่ใช่ UTF-8) แอปจะลบ marker ทิ้งและไม่แสดงหน้าต่าง

### Changelog หลังอัปเดต

หลังอัปเดตเสร็จและเปิดแอปเวอร์ชันใหม่ หน้าตรวจอัปเดตจะได้ release notes ของเวอร์ชันนั้นจาก GitHub (release body)

- แอปเก็บเวอร์ชันล่าสุดที่เคยเปิดใน `localStorage` คีย์ `vw-last-version`
- ถ้าเวอร์ชันปัจจุบันใหม่กว่าเวอร์ชันที่เก็บไว้ แอปจะเปิดหน้าต่าง "อัปเดตเป็นเวอร์ชัน X.Y.Z แล้ว" แสดง notes จาก GitHub ครั้งเดียว แล้วบันทึกเวอร์ชันใหม่
- เปิดแอปอีกครั้งด้วยเวอร์ชันเดิม จะไม่เห็น changelog ซ้ำ
- ถ้าไม่มีค่า `vw-last-version` เดิม (เช่น ผู้ใช้ที่อัปเดตจาก 1.2.4 ไป 1.2.5 หรือเพิ่งติดตั้งใหม่) แอปจะถือว่าเป็นเวอร์ชันใหม่และแสดง changelog ถ้า release ของเวอร์ชันนั้นมี notes; ถ้า notes ว่างจะไม่แสดงหน้าต่าง แต่ยังบันทึกเวอร์ชันไว้
- ถ้าเวอร์ชันที่บันทึกไว้ใหม่กว่าปัจจุบัน (เช่น ติดตั้งเวอร์ชันเก่าทับ) จะไม่แสดง changelog
- ถ้าการตรวจอัปเดตพลาด แอปจะยังไม่บันทึกเวอร์ชันใหม่ และจะแสดง changelog เมื่อตรวจสำเร็จในรอบถัดไป (เช่น กดปุ่มตรวจอัปเดตที่แถบด้านบน)

### ปุ่มตรวจอัปเดต

ปุ่มตรวจอัปเดตอยู่ในแถบด้านบนของหน้าต่าง ข้างปุ่มสลับธีม ข้อความสถานะ (เช่น "ใช้เวอร์ชันล่าสุดแล้ว" หรือ "มีเวอร์ชันใหม่ X.Y.Z") แสดงข้างปุ่ม

- ถ้าพบอัปเดตขณะใช้งานแอปอยู่ ข้อความและไอคอนเปลี่ยนเป็นสีเขียว และปุ่ม Connect ถูกปิดจนกว่าจะอัปเดต
- กดปุ่มนี้เพื่อตรวจอัปเดตเองหรือเริ่มดาวน์โหลดเมื่อมีอัปเดตค้างอยู่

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

- ตอนเปิดแอป (หน้าเช็กอัปเดตหลัง Intro) launcher จะอ่าน release ล่าสุดและมองหา asset ชื่อ `manifest.json` คู่กับการตรวจเวอร์ชัน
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
3. ดู Intro `VINEWOOD` จบ แล้วจะเห็นหน้าเช็กอัปเดต (พื้นหลัง grid แบบ Setup, โลโก้กับ spinner ขยับ)
4. ถ้าไม่มีอัปเดต แอปจะเปิดหน้า Home ถ้ามีเวอร์ชันใหม่ จะมีหน้าต่าง "มีเวอร์ชันใหม่ X.Y.Z" พร้อม notes จาก release body และปุ่ม **อัปเดตตอนนี้** / **ไว้ก่อน** และปุ่ม Connect ถูกปิด
5. ตรวจว่ายังไม่มีการดาวน์โหลดก่อนกด **อัปเดตตอนนี้** แล้วจึงกดปุ่มเพื่อทดสอบดาวน์โหลด + ติดตั้งเงียบจริง (เห็นหน้า `UpdateScreen` เดียวกันพร้อมเปอร์เซ็นต์ แล้วแอปจะปิดและติดตั้งทับเอง)
6. หลังเปิดแอปเวอร์ชันใหม่ ควรเห็นหน้าต่าง "อัปเดตเป็นเวอร์ชัน X.Y.Z แล้ว" พร้อม notes จาก GitHub ครั้งเดียว ปิดแล้วเปิดแอปซ้ำไม่ควรขึ้นอีก
7. ถ้าต้องการดู alert ตอนตรวจพบอัปเดตขณะใช้งานแอปอยู่ ให้เปิดแอปให้ขึ้น "ใช้เวอร์ชันล่าสุดแล้ว" ก่อน แล้วค่อยปล่อย release ใหม่ หรือกดปุ่มตรวจอัปเดตที่แถบด้านบน ควรเห็น alert "มีเวอร์ชันใหม่ X.Y.Z" และปุ่ม Connect ถูกปิด

ถ้าไม่ต้องการติดตั้งทับเครื่อง ให้ข้ามข้อ 5 และตรวจแค่หน้า Setup, Intro, หน้าเช็กอัปเดต และ alert แจ้งเตือน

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
   | ค่าเริ่มต้น | หลัง Intro เห็นหน้าเช็กอัปเดต แล้วเปิดหน้า Home พร้อม alert "มีเวอร์ชันใหม่ X.Y.Z" และ notes จาก release body (ปุ่ม **อัปเดตตอนนี้** / **ไว้ก่อน**, ไม่เริ่มติดตั้งเอง) |
   | `--no-digest` | กด **อัปเดตตอนนี้** แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release asset has no sha256 digest` |
   | `--bad-name` | กด **อัปเดตตอนนี้** แล้วขึ้น "อัปเดตไม่สำเร็จ" พร้อมข้อความ `release has no Windows setup asset` |
   | `--manifest-build 9999` | manifest ใน mock มี build 9999 → launcher ดาวน์โหลดและใช้ manifest ใหม่ |
   | `--no-manifest` | release ไม่มี manifest → launcher ใช้ manifest เดิมต่อ |
   | `--bad-manifest-digest` | hash ของ manifest ไม่ตรง → launcher ปฏิเสธและใช้ manifest เดิม |

   ถ้าต้องการทดสอบดาวน์โหลดกับ mock ให้กด **อัปเดตตอนนี้** ใน alert (หรือปุ่มตรวจอัปเดตที่แถบด้านบนเมื่ออยู่ในแอป): แอปจะแสดงหน้า `UpdateScreen` เดียวกับหน้าเช็กอัปเดตพร้อมเปอร์เซ็นต์ แล้วดาวน์โหลดไฟล์ dummy,
   ตรวจ SHA-256, สั่งเปิดไฟล์ติดตั้งผ่าน PowerShell แล้วปิดตัวเอง
   ไฟล์ที่ดาวน์โหลดจะอยู่ที่ `%APPDATA%\VWLauncher\update\` และจะถูกลบเมื่อติดตั้งสำเร็จหรือล้มเหลว (กรณีล้มเหลว สคริปต์จะลบ `.bak` และไฟล์ `*-setup.exe` ในโฟลเดอร์ `update` ด้วย)
   หมายเหตุ: ไฟล์ dummy ของ mock ไม่ใช่ตัวติดตั้งจริง PowerShell จะเปิดไม่สำเร็จ สคริปต์จะคืนไฟล์ `.bak` ลบ `.bak` และไฟล์ `*-setup.exe` ในโฟลเดอร์ `update` เขียน marker `%APPDATA%\VWLauncher\update_failed.txt` แล้วเปิดแอปกลับมา พร้อมหน้าต่าง "อัปเดตไม่สำเร็จ" (รหัส `-1`) ไม่ใช่แค่ปิดตัวเอง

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
- **แอปเช็กตอนเปิด**: ตรวจอัตโนมัติที่หน้าเช็กอัปเดตหลัง Intro ถ้าตรวจไม่ได้ (เช่นไม่มีเน็ตหรือยังไม่มี release) แอปจะเข้า Home ต่อและขึ้นแถบ error "อัปเดตไม่สำเร็จ"
- **ปุ่มตรวจเอง**: อยู่ที่แถบด้านบนของหน้าต่าง ข้างปุ่มสลับธีม พร้อมข้อความสถานะข้างปุ่ม
- **Setup ครั้งแรก**: เก็บสถานะใน `setup_done` ของ `config.json` ถ้าต้องการดูหน้า Setup อีกครั้ง ให้ตั้ง `setup_done` เป็น `false` หรือลบ `config.json`
- **ต้องปิดแอปก่อนติดตั้ง**: ตัวติดตั้งจะรอให้โปรเซสเดิมปิดก่อนแล้วจึงติดตั้งแบบเงียบ (`/VERYSILENT`)
- **ทดสอบกับ API จำลอง**: ตั้ง env `VW_UPDATE_API_BASE=http://127.0.0.1:8799` ชี้ไป server จำลองที่ตอบรูปแบบเดียวกับ GitHub API ได้
- **ถ้าต้องการให้ไฟล์ติดตั้งติดมากับ repo ด้วย**: อย่า commit ไฟล์ `.exe` ขึ้น source ให้แนบเฉพาะใน Releases
