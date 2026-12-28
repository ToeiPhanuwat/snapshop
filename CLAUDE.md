# Snapshop — คำสั่งสำหรับ Claude

## หลักการเขียนโค้ด (โหลดทุก session)
@SKILL.md

ถ้า SKILL.md ขัดกับ CLAUDE.md ส่วนตัวของผู้ใช้ ให้ใช้ CLAUDE.md ส่วนตัว — โดยเฉพาะข้อ "Push to the main line":
commit บน feature branch เท่านั้น ไม่ commit/push เข้า `main` ตรง การรวมเข้า main ทำผ่าน PR เมื่อผู้ใช้สั่ง

## ขั้นตอนทุกงาน
- เริ่ม session ใหม่: ก่อนเริ่มงานให้ pull `main` ทุกครั้ง (`git fetch origin` แล้วอัปเดต `main` ให้ตรง `origin/main`)
  ถ้ามีงานที่ยังไม่ commit ค้างอยู่ ให้ถามผู้ใช้ก่อน ห้ามทับหรือทิ้งงานนั้น
- ทำงานเสร็จ: รัน code review ระดับ medium (`/code-review medium`)
- เจอบัค (จาก review, เทสต์ หรือระหว่างทำงาน): ห้ามแก้ทันที ให้บอกว่าเป็นบัคอะไร เกิดเมื่อไร และเสนอแนวทางแก้
  แล้วรอผู้ใช้อนุมัติก่อนจึงแก้ (ข้อที่ไม่อนุมัติให้บันทึกไว้ใน WORKLOG)
- เทสต์, lint, build และ review ผ่านหมดแล้ว: commit แล้ว push feature branch ได้เลยโดยไม่ต้องถาม (ยังห้าม push เข้า `main`)

## รันเทสต์เมื่อไร แค่ไหน
- ระหว่างแก้: รันเฉพาะเทสต์ที่เกี่ยวข้อง
  (frontend `npx vitest run <ไฟล์หรือโฟลเดอร์>`, backend `./mvnw test -Dtest=<ชื่อคลาส>`)
- ก่อน push: รันเทสต์ทั้งชุดของฝั่งที่แก้
  (frontend `npx tsc --noEmit && npm run lint && npm test && npm run build`, backend `./mvnw verify`)
- ก่อนเปิด PR: รันครบทั้งสองฝั่งและ E2E หนึ่งรอบในเครื่อง ถ้ามี commit โค้ดเพิ่มหลังจากนั้น ให้รันครบอีกครั้งก่อน merge
- PIT / Stryker: รันเมื่อแก้ logic เฉพาะไฟล์ที่แก้
- งานที่แก้เฉพาะเอกสารหรือคอมเมนต์: ไม่ต้องรันเทสต์
- เทสต์ที่ล้มแบบสุ่ม: หาสาเหตุและเสนอแนวทางแก้ ห้ามรันซ้ำจนผ่านแล้วถือว่าจบ

## ข้อตกลงของโปรเจกต์
- Claude ไม่ใช้รหัสผ่านหรือคีย์ admin ของระบบ (ไม่เรียก `/api/admin/**` ด้วยรหัสผ่านจาก `.env`)
- ข้อมูลที่ Claude เตรียม (merge + แยกชนิดสินค้า) ให้วางเป็นไฟล์ CSV ใน `research/` (ไม่ commit) — admin อัปโหลด ดูพรีวิว และกดนำเข้าเองที่ `/admin/import`
- ไม่ยิงลิงก์ feed จริง (`FEED_URL`) ตอนพัฒนาหรือทดสอบ ใช้เซิร์ฟเวอร์จำลอง; เทสต์ต้องใช้โฟลเดอร์ feed ของตัวเอง ไม่ใช่ `feed-cache/`
- ไฟล์นำเข้าต้องมีชื่อสินค้าเต็ม (ระบบแยก name_prefix ที่ "Dr." เอง) รูปแบบคอลัมน์อยู่ใน README.md
- ไม่ทำ automation ที่พรางตัวเป็นคนบน Shopee
- Flow ข้อมูลตั้งแต่ F1/F2 ถึงเว็บ, การตัดสินใจและคำถามที่ยังเปิด: docs/DATA-FLOW.md
- ศัพท์ของโดเมน: docs/GLOSSARY.md · บันทึกงานทุกขั้นพร้อมเหตุผล: docs/WORKLOG.md

## คำสั่งที่ใช้บ่อย (Windows, Git Bash)
- Backend ต้องใช้ JDK 25 (JAVA_HOME ของเครื่องชี้ JDK 17):
  `cd backend && JAVA_HOME="/c/Program Files/Eclipse Adoptium/jdk-25.0.3.9-hotspot" ./mvnw verify`
  (เทสต์ใช้ Testcontainers ต้องเปิด Docker Desktop)
- CRAP: `python -I tools/crap.py target/site/jacoco/jacoco.xml` (ใน backend, หลัง verify)
- PIT: `./mvnw test-compile org.pitest:pitest-maven:mutationCoverage` (ใน backend)
- Frontend: `cd frontend && npm run lint && npm run build` — Next.js 16 มี breaking changes อ่าน `frontend/AGENTS.md` และ `node_modules/next/dist/docs` ก่อนเขียน
- เทสต์ frontend: `npm test` (Vitest ชั้น 1–3), `npm run mutation` (Stryker), E2E: `npm run e2e:down && npm run e2e:up && npm run e2e`
  (ต้องมี `.env.test` ที่ root และปิด stack dev ก่อน; รายละเอียดใน README "เทสต์ frontend")
  ปิด stack dev เองได้โดยไม่ต้องถาม: หยุดเฉพาะ container `snapshop-*` ที่รันอยู่ แล้วเปิดตัวเดิมกลับเมื่อ E2E จบ ห้ามลบ container หรือ volume ของ stack dev
- `npm install` บน Windows อาจทำให้ `package-lock.json` ขาดแพ็กเกจของ Linux (`npm ci` ใน Docker จะล้ม) — ถ้าเกิด
  ให้รัน `npm install --package-lock-only` ใน container `node:24-alpine` เพื่อเติมรายการที่ขาด
- รัน jar บนเครื่องนี้นอก Docker ต้องเพิ่ม `-Djdk.net.unixdomain.tmpdir=<โฟลเดอร์ที่เขียนได้>` ไม่เช่นนั้น Tomcat เปิด loopback ไม่ได้
- ทั้งระบบ: `docker compose --profile app up -d --build`
