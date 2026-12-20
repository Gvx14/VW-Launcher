# ADR-0004: แจกเฉพาะ preset ของ ReShade ไม่แจกไบนารี

- สถานะ: ยอมรับ
- วันที่: 2026-12-12

## บริบท

เว็บไซต์ ReShade ระบุว่า "Do NOT share the binaries or shader files. Link users to this
website instead." การแพ็ก `dxgi.dll` ไว้ใน launcher จึงขัดเงื่อนไขผู้พัฒนา

นอกจากนี้ FiveM บล็อก ReShade 5.x เป็นค่าเริ่มต้น ต้องใส่ ID เฉพาะเครื่องใน
`CitizenFX.ini` หัวข้อ `[Addons]` เป็นบรรทัด `ReShade5=` และ ReShade 5.9.0 ถูกบล็อกถาวร

## การตัดสินใจ

- launcher แจกเฉพาะ preset `.ini` และรายการ effect ที่ต้องใช้
- launcher ไม่ดาวน์โหลดหรือแพ็กไบนารีของ ReShade เอง
- launcher ช่วยจัดไฟล์ใน `FiveM.app\plugins` และเติมบรรทัด `ReShade5=` ให้
  โดยอ่าน ID จาก log ของ FiveM

## เหตุผล

- ลดความเสี่ยงด้านลิขสิทธิ์
- ลดโอกาสที่ antivirus ฟ้อง launcher
- ค่าที่ FiveM ต้องการั้นผูกกับเครื่องผู้เล่น จึงต้องอ่านจาก log อยู่แล้ว

## ผลที่ตามมา

- ผู้เล่นยังต้องรันตัวติดตั้ง ReShade เองหนึ่งครั้ง
- ถ้าผู้เล่นใช้ FiveM Enhanced ต้องซ่อนฟีเจอร์นี้ เพราะ graphics mod ถูกบล็อกทั้งหมด
