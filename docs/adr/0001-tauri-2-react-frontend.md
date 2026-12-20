# ADR-0001: ใช้ Tauri 2 + React เป็น UI

- สถานะ: ยอมรับ
- วันที่: 2026-12-12

## บริบท

ต้องมี dashboard, status cards และกราฟ ส่วนตรรกะหนักต้องเป็น Rust เจ้าของโปรเจกต์ถนัด Rust
แต่ไม่ถนัด frontend และทำงานคนเดียว

## การตัดสินใจ

ใช้ Tauri 2 เป็น shell, React + TypeScript + Vite + Tailwind สำหรับหน้าจอ

## เหตุผล

- Tauri ให้ updater, single-instance, tray และ installer (.exe) พร้อมใช้
- WebView2 มีอยู่แล้วใน Windows 10/11 จึงไม่ต้องแพ็ก runtime เพิ่ม
- React มี component และตัวอย่างเยอะ ทำให้เจ้าของโปรเจกต์ไม่ต้องออกแบบทุกอย่างเอง
- Rust ยังเป็นที่อยู่ของตรรกะทั้งหมดผ่าน `vw-core`

## ทางเลือกที่ไม่เลือก

- **egui** — ทำ dashboard และกราฟให้สวยช้า และไม่ responsive
- **Slint** — เสถียร แต่ ecosystem ของ component เล็กและต้องเขียน markup ใหม่ทั้งหมด
- **Iced** — ต้องเขียน UI ด้วย Rust ทั้งหมด งานเยอะเกินสำหรับคนเดียว

## ผลที่ตามมา

- ต้องดูแลสองภาษาในโปรเจกต์เดียว
- ต้องมี Edge WebView2 บนเครื่องผู้เล่น (มีมาแล้วเกือบทุกเครื่อง)
