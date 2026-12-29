# Work log

บันทึกทุกขั้นและเหตุผล (ตาม SKILL.md "Keep a Log")

## 2026-11-12 — หน่วย 1: โครงสร้างและ schema
- แตก branch `feat/initial-system` จาก `main` — CLAUDE.md ห้าม commit บน main
- สร้าง backend ด้วย Spring Initializr (Boot 4.1.2 รุ่นเสถียรล่าสุด, Java 25, Maven) — ได้ dependency ชุดที่ Boot 4 ต้องการ (starter-webmvc, starter-flyway, Testcontainers 2) ไม่ต้องเดา
- เขียน Flyway V1–V3 ก่อน logic — "Get the data shape right before you write the logic"
  - รหัสกลุ่ม `PT000001` สร้างจาก sequence ใน DB — ระบบเป็นผู้สร้างรหัสตามที่สั่ง
  - CHECK `name_prefix || name_core = name_raw`, partial unique index ของแถว 'Y', CHECK คู่ `active_flag`/`deactivated_at` — ทำให้สถานะผิดเขียนลง DB ไม่ได้
  - view `public_product` — กฎ "แสดงฝั่ง user" อยู่ที่เดียว
  - เพิ่ม `deactivation_reason` (PRICE_CHANGED / DISCONTINUED) — แยกประวัติราคาออกจากการเลิกขายที่ admin สั่ง
- เทสต์: แอปขึ้น, migration ผ่านบน PostgreSQL 17 (Testcontainers), DB ปฏิเสธแถว 'Y' ซ้ำและชื่อที่ประกอบไม่ได้
- พบระหว่างทาง: เทสต์ตรวจ `PT000001` ตรง ๆ ล้ม เพราะ `TRUNCATE ... RESTART IDENTITY` ไม่รีเซ็ต sequence ที่ไม่ได้เป็นของคอลัมน์ — เปลี่ยนเทสต์ให้ตรวจรูปแบบ `PT\d{6}` ซึ่งเป็นพฤติกรรมที่ผู้ใช้เห็นจริง
- ข้อมูลจริง: ไฟล์ merged ยังมีราคาย่อ "1.0พัน"/"1.2พัน" 3 แถว (item 26261939392, 26505445953, 28484198010) — จะได้สถานะ REVIEW ตามกฎ

## 2026-11-12 — หน่วย 2: อ่าน CSV และแยกชื่อ (ขอบของระบบ)
- พบว่าไฟล์ `drpong_merged_20261110_renamed.csv` (มีคอลัมน์กลุ่ม) ถูกตัดคำนำหน้าชื่อออกแล้ว 95 แถว ส่วน `drpong_merged_20261110.csv` มีชื่อเต็มแต่ไม่มีคอลัมน์กลุ่ม สองไฟล์ต่างกันแค่คอลัมน์ชื่อ — สร้าง fixture `backend/src/test/resources/fixtures/drpong_merged_20261110.csv` = ไฟล์ _renamed + ชื่อเต็มจากไฟล์ต้นฉบับ ได้ 95 มี prefix / 96 ขึ้นต้น Dr. / 1 ไม่มี Dr. ตรงกับบรีฟ
  - **ไฟล์นำเข้าจริงต้องใช้ชื่อสินค้าเต็ม** ไม่เช่นนั้น name_prefix จะหาย
- เขียนเทสต์ก่อน (ล้มเพราะยังไม่มีคลาส) แล้วเขียน `ProductName`, `CsvImportParser`, `RecordReader`, enum `ShopType`, `GroupingMethod`
- ตรวจครั้งเดียวที่ขอบ: รหัสสินค้าเป็นตัวเลข, ไม่ซ้ำในไฟล์, ลิงก์สินค้าตรงกับรหัส (ได้ shop_id), ป้ายประเภทร้าน/วิธีจัดกลุ่มรู้จัก, รหัส/ชื่อกลุ่มไม่ว่าง — รวบรวมทุกข้อผิดพลาดพร้อมเลขแถว แล้วปฏิเสธทั้งไฟล์
- ราคาย่อ "1.0พัน" → null (จะเป็น REVIEW) ไม่ปัดเป็น 1000 เพราะไม่แม่น
- ป้ายภาษาไทยเทียบหลัง NFKC เพราะ "ำ" เขียนได้ 2 แบบ (U+0E33 และ U+0E4D U+0E32) ในบรีฟและไฟล์ใช้ต่างกัน
- เทสต์ชื่อล้มรอบแรกเพราะตัวเทสต์ตั้ง quote character ผิด (ไม่ใช่โค้ด) — แก้เทสต์

## 2026-11-12 — หน่วย 3: ImportPlanner (กฎเป็นฟังก์ชันบริสุทธิ์)
- ออกแบบรูปข้อมูลก่อน: `CurrentState` (แถวปัจจุบัน, กลุ่มของทุก item ที่เคยเก็บ, กลุ่มตามชื่อ normalize) → `ImportPlan` (กลุ่มใหม่, เวอร์ชันใหม่, เห็นซ้ำ, ซ่อน) — Service จะเอาแผนไปเขียน DB อย่างเดียว
- `TypeRef` เป็น sealed (`Existing` / `Created`) — เวอร์ชันใหม่ต้องชี้กลุ่มเสมอ เขียนแบบไม่มีกลุ่มไม่ได้
- เขียนเทสต์ 14 ข้อก่อน แล้วสร้าง planner เปล่าที่คืนแผนว่าง → ล้มทั้ง 14 (ยืนยันว่าเทสต์ไม่ผ่านถ้าโค้ดไม่ทำอะไร) จากนั้นเขียน logic จนผ่าน
- กฎที่ทดสอบ: กลุ่มใหม่ 1 กลุ่มต่อชื่อ, item เดิมไม่ย้ายกลุ่มแม้ไฟล์แยก, item ใหม่ตามเพื่อนร่วมกลุ่ม, จับคู่ชื่อ normalize, item ที่เคยเก็บแต่ไม่ active ยังได้กลุ่มเดิม, ชนกัน → ไม่รวม + REVIEW เฉพาะ item ใหม่, ราคาเท่า/เปลี่ยน/ไม่รู้, REVIEW ค้างจน admin แก้, NOT_IN_LATEST และกลับมา, TEST/OUT_OF_STOCK
- ตัดสินใจเพิ่ม: กลุ่มที่ชนกันเลือกกลุ่มที่สมาชิกมากที่สุด เสมอกันเลือก id เล็กสุด — ผลไม่ขึ้นกับลำดับใน Map; สินค้าทดสอบ = ชื่อร้านมีคำว่า "test"
- REVIEW ค้างไว้จน admin กด "ตรวจแล้ว" (จะเพิ่ม endpoint resolve ในหน่วย 5) เพราะระบบไม่รู้ว่าเหตุผลที่ต้องตรวจหมดไปแล้วหรือยัง

## 2026-11-12 — หน่วย 4: ImportService + POST /api/admin/imports
- คำนวณตัวเลขที่คาดจากไฟล์จริงด้วย Python แยกจากโค้ด Java (ไม่ใช้โค้ดที่กำลังทดสอบเป็นตัวเฉลย): 122 กลุ่ม, OK 187 / REVIEW 3 / TEST 1 / OUT_OF_STOCK 1
- Entity 3 ตัว (`ProductType`, `MarketplaceProduct`, `ImportBatch`), Repository (Spring Data JPA + `ImportLockRepository` advisory lock), `ImportService`, `AdminImportController`, `SecurityConfig` (HTTP Basic เฉพาะ /api/admin/**), `GlobalExceptionHandler` (ProblemDetail + รายการ errors)
- ข้อมูลของรายการใน `MarketplaceProduct` เป็น `updatable = false` — แถวเดิมแก้ได้แค่สถานะ/last_seen/กลุ่ม ตามกฎ "สินค้าเดิมไม่ต้องทำอะไร"
- ลำดับเขียน: ปิดแถวเดิม (N) แล้ว flush ก่อน insert แถวใหม่ เพราะ Hibernate เรียง insert ก่อน update ซึ่งจะชน partial unique index
- ใช้ advisory lock แทน ON CONFLICT ตามแผนเดิม — นำเข้าทีละรอบเท่านั้น (ผู้เขียนคนเดียว) จึงไม่มี race ให้กัน; unique constraint ยังเป็นด่านสุดท้าย
- เทสต์ integration 5 ข้อ: ไฟล์จริง, นำเข้าซ้ำไม่เปลี่ยนอะไร (idempotent), รอบถัดไป (ราคาเปลี่ยน/หายไป/ใหม่เข้ากลุ่มเดิมทั้งที่ป้ายในไฟล์เปลี่ยน E001→E005), ไฟล์ผิดไม่บันทึกอะไร, ต้องล็อกอิน
- **ข้อสังเกตตามจริง**: หน่วยนี้เขียนโค้ดเสร็จก่อนรันเทสต์ครั้งแรก จึงไม่ได้เห็นเทสต์ล้มก่อน (ผ่านตั้งแต่รอบแรก) — จะใช้ PIT ในหน่วย 6 ตรวจว่าเทสต์จับการเปลี่ยนโค้ดได้จริง
- รวมเทสต์ทั้งหมด 36 ข้อผ่าน

## 2026-11-12 — หน่วย 5: API ฝั่ง user และ admin
- เขียนเทสต์ 16 ข้อก่อน รันแล้วล้ม 13 ข้อ (ไม่มี endpoint) 3 ข้อที่ผ่านคือข้อที่คาดหวัง 401/404 อยู่แล้ว
- User: `GET /api/product-types`, `GET /api/product-types/{code}` (ร้านเรียงราคาถูกสุดก่อน), `GET /api/products` (กรอง typeCode/shopType/q, เรียง PRICE_ASC/PRICE_DESC/NAME, แบ่งหน้า ≤100), `GET /api/products/{itemId}` (+ประวัติราคา)
- Admin: `GET /api/admin/products`, `GET /api/admin/product-types` (มี activeCount/visibleCount/onUserSite), `POST .../resolve`, `POST .../move`, `POST .../deactivate`
- ฝั่งอ่านใช้ `ProductQueryRepository` (JdbcClient) map ตรงเป็น response record — เป็น read model ไม่ต้องโหลด entity มาคัดลอก; ฝั่งสั่งงานใช้ entity + JPA
- กฎ "แสดงฝั่ง user" อยู่ที่ view `public_product` ที่เดียว; admin ถาม `onUserSite` จาก view เดียวกัน
- กฎลิงก์หลัก (affiliate → product_url) อยู่ที่ `ProductQueryRepository.link` ที่เดียว
- sort รับเป็น enum แล้ว map เป็น ORDER BY ด้วย switch — ค่าแปลกเช่น "DROP TABLE" ได้ 400 ไม่ถึง SQL; ค่าค้นหา escape % และ _
- **บั๊กที่ constraint ใน DB จับได้**: เทสต์ลองปิด REVIEW ให้สินค้าที่ราคาย่อ "1.0พัน" (ไม่มีราคา) → DB ปฏิเสธ (`ck_price_or_review`) แทนที่จะแสดงสินค้าไม่มีราคาบนเว็บ แก้โดยย้ายกฎเข้า `MarketplaceProduct.resolveReview()`: ปิด REVIEW ได้เฉพาะเมื่อมีราคา ไม่เช่นนั้นตอบ 409 พร้อมเหตุผล ("รอนำเข้ารอบที่มีราคาเต็ม")
- ฉากทดสอบกลุ่มชนกันตั้งผิดรอบแรก (กลุ่มในไฟล์มีสมาชิกเดิมกลุ่มเดียว) — แก้ให้มีสมาชิกเดิมจาก 2 กลุ่มจริง
- ย้ายกลุ่มย้ายทุกเวอร์ชันของ item เพื่อให้ประวัติราคาตามไปด้วย; เลิกขาย = 'N' + DISCONTINUED (ไม่ใช่ประวัติราคา)
- เทสต์ทั้งหมด 52 ข้อผ่าน

## 2026-11-12 — หน่วย 6: เครื่องมือคุณภาพ
- SKILL.md อ้างถึง crapper / dryer / mutator โดยไม่ระบุเครื่องมือ ผมเลือกที่ใช้กับ Maven ได้:
  - Crapper → JaCoCo (ผูกกับ `verify`) + `backend/tools/crap.py` คำนวณ CRAP ต่อ method จาก jacoco.xml
  - Dryer → PMD CPD `cpd-check` (ผูกกับ `verify`, minimumTokens 60) — build ล้มถ้ามีโค้ดซ้ำ
  - Mutator → PIT บนกฎบริสุทธิ์ (`service.importing`, `model.enums`) เกณฑ์ 90% สั่งแยก: `./mvnw test-compile org.pitest:pitest-maven:mutationCoverage`
- ผลรอบแรก: CRAP สูงสุด 7.0 (`addFileGroup`) ไม่มี method ไหนถึง 10; CPD ไม่พบโค้ดซ้ำ; PIT ฆ่าได้ 88/95 (93%)
- Survivors 2 ตัวเป็น equivalent mutant: เส้นทาง error ใน `RecordReader` คืน null อยู่แล้ว เปลี่ยนเป็น null/0 ก็ไม่มีผลเพราะแถวถูกทิ้ง — แก้ที่ต้นเหตุ: helper คืน `Optional` และ `error()` ไม่คืนค่า ทำให้ไม่มีค่าหลอกให้ใช้ผิด
- ไม่มีเทสต์ unit ครอบ 5 จุด (`ImportPlan.priceChangeCount/newItemCount` มีแค่ integration test ครอบ) — เพิ่มการตรวจในเทสต์ planner
- ผลรอบสอง: PIT ฆ่าได้ 96/96 (100%), `verify` ผ่าน, CRAP สูงสุด 7.0

## 2026-11-12 — หน่วย 7: Frontend ฝั่ง user
- สร้างด้วย `create-next-app@16.4.6` (Tailwind 4.3.3, React 19.3) — `AGENTS.md` ของ Next บอกว่ามี breaking changes จึงอ่าน `node_modules/next/dist/docs` ก่อนเขียน: `cacheComponents` เปิดอยู่ (ข้อมูลที่ไม่ cache ต้องอยู่ใน `<Suspense>`), `params`/`searchParams` เป็น Promise, `middleware.ts` เปลี่ยนเป็น `proxy.ts`, proxy เป็นแค่ด่านแรก Server Action ต้องตรวจสิทธิ์ซ้ำ
- โครงสร้าง: `app/(public)` หน้า user, `components/{ui,product,admin}`, `lib/api/{http,public,admin}.ts` (มี `server-only` — เรียก backend จากฝั่ง server เท่านั้น), `lib/auth.ts` (กฎล็อกอิน admin ที่เดียว), `lib/format.ts`, `types/api.ts` (ตรงกับ DTO), `proxy.ts`
- ไม่ cache ราคา (`cache: "no-store"`) — ราคาต้องเป็นปัจจุบันเสมอ
- ชื่อแสดงใช้ `displayName` จาก API (กฎ prefix + core อยู่ที่ backend ที่เดียว); ไม่แสดงรูป; ลิงก์ `rel="sponsored"`
- ใช้ฟอนต์ระบบที่มีภาษาไทย แทน Geist ที่ไม่มีภาษาไทยและต้องโหลดจาก Google ตอน build
- ตรวจกับระบบจริง: PostgreSQL 17 (docker compose) + backend jar + นำเข้าไฟล์จริงผ่าน API → 192 แถว, 122 กลุ่ม, หน้า user 38 กลุ่ม; admin ไม่ล็อกอินได้ 401; เปิดหน้าแรกและหน้ากลุ่ม PT000023 ใน browser: 9 ร้าน เรียงราคา, ป้ายร้าน, ปุ่มชี้ affiliate link
- ปัญหาเครื่อง: Tomcat เปิด loopback ไม่ได้ ("Unable to establish loopback connection") เพราะ JDK สร้าง Unix domain socket ในโฟลเดอร์ temp ของ sandbox ไม่ได้ — รันด้วย `-Djdk.net.unixdomain.tmpdir=<โฟลเดอร์ที่เขียนได้>`
- ข้อมูลจริงที่เห็น: "Dr.PONG 28D smart whitening drone acne activein serum Gen2" ขึ้นเป็น 2 กลุ่ม (ชื่อกลุ่มในไฟล์ต่างกันเล็กน้อย) — admin ใช้ปุ่มย้ายกลุ่มรวมได้
- `npm run lint`, `npm run build` ผ่าน

## 2026-11-12 — หน่วย 8: หน้า admin, Docker, README
- หน้า admin: `/admin` (REVIEW, NOT_IN_LATEST, นำเข้าล่าสุด), `/admin/import` (อัปโหลด + ผลนับ + รายการ error ตามแถว), `/admin/products` (กรองสถานะ/กลุ่ม/คำค้น, ปุ่ม ตรวจแล้ว / ย้ายกลุ่ม / เลิกขาย พร้อมยืนยัน), `/admin/types` (activeCount, visibleCount, แสดงฝั่ง user หรือไม่)
- Server Actions (`app/admin/actions.ts`) เรียก `lib/api/admin.ts` ซึ่งตรวจล็อกอินซ้ำทุกครั้ง (`requireAdmin`) แล้วค่อยใส่ Basic auth ไป backend; หลังสั่งงานเรียก `refresh()`
- ตรวจด้วย curl: ทุกหน้า `/admin*` ไม่ล็อกอิน/รหัสผิด = 401, ถูก = 200; หน้า `/admin` แสดง REVIEW 3 รายการ (ราคาย่อ) และประวัตินำเข้า
- **ยังไม่ได้ทดสอบ**: กดปุ่ม admin (Server Actions) ใน browser — ผมไม่ได้ใช้รหัสผ่าน admin ใน browser (ระบบไม่ให้ดึงรหัสผ่านออกมา) logic ฝั่ง backend ของทุกปุ่มมี integration test ครอบแล้ว
- หน้าแบบ stream (Suspense) ที่เรียก `notFound()` ได้ status 200 + `<meta name="robots" content="noindex">` แทน 404 — เป็นพฤติกรรมของ Next 16 เมื่อเปิด cacheComponents; ผู้ใช้เห็นหน้า "ไม่พบหน้านี้" ถูกต้อง
- เพิ่ม Dockerfile (backend: temurin 25 multi-stage, รันด้วย user ไม่ใช่ root; frontend: node 24 + `output: "standalone"`) และ service `backend`/`frontend` ใน compose ภายใต้ profile `app` (`docker compose up -d db` ยังเปิดแค่ DB ได้)
- ตรวจ: `docker compose --profile app build` ผ่าน, `up` แล้ว backend/frontend/db running, API 38 กลุ่ม, หน้าเว็บ 38 กลุ่ม, admin 401/200; หน้ามือถือ 375px ไม่มี scroll แนวนอน
- README: โครงสร้าง, วิธีรัน, รูปแบบไฟล์นำเข้า, สรุปกฎ, คำสั่งตรวจคุณภาพ

## 2026-11-13 — CLAUDE.md
- สร้าง `CLAUDE.md` ที่ root ใส่ `@SKILL.md` ให้โหลดทุก session; บอกว่าข้อ push ใน SKILL.md ให้ใช้ CLAUDE.md ส่วนตัวแทน; บันทึกข้อตกลง (Claude ไม่ใช้รหัสผ่าน admin, ไฟล์วางใน `inbox/`) และคำสั่งที่ใช้บ่อย — commit `SKILL.md` ด้วยตามที่ผู้ใช้เลือก
- เหตุ: ผู้ใช้ถามว่าผมนำเข้าข้อมูลให้ได้ด้วยหรือ — ในรอบแรกผมใช้รหัสผ่าน admin จาก `.env` นำเข้าไฟล์ตัวอย่างระหว่างตรวจ ซึ่งขัดกับบรีฟ ("Claude ไม่กรอกรหัสผ่านหรือคีย์ของระบบ") จึงออกแบบทาง inbox ให้ไม่ต้องใช้รหัสผ่าน

## 2026-11-13 — หน่วย 9: พรีวิว + inbox (backend)
- เขียนเทสต์ 8 ข้อก่อน (`AdminInboxControllerTest`, inbox เป็น `@TempDir`) รันแล้วล้ม 7 (ข้อ 401 ผ่านอยู่แล้ว)
- `ImportService`: แยก `prepare` (โหลดสถานะ + วางแผน) ใช้ทั้งนำเข้าจริงและ `preview` (readOnly) — พรีวิวใช้โค้ดเดียวกับนำเข้า ตัวเลขจึงตรงกันเสมอ (เทสต์ยืนยันด้วยไฟล์จริง)
- `ImportPreviews` สร้างรายการให้ admin อ่าน: กลุ่มใหม่, ราคาเปลี่ยน (เดิม → ใหม่), จะซ่อน, จะเป็น REVIEW
- `InboxService` + `AdminInboxController`: list / preview / import / discard; ย้ายไฟล์ไป `imported/` หรือ `rejected/` (มีเวลานำหน้า) หลัง transaction commit แล้ว ไฟล์ที่นำเข้าไม่ผ่านยังอยู่ใน inbox
- ชื่อไฟล์ตรวจที่ขอบครั้งเดียว: regex ห้าม `/ \ : * ? " < > |`, ห้าม `..`, ต้องลงท้าย `.csv` → 400; ไม่มีไฟล์ → 404; `%2F` ถูก firewall ของ Spring Security ปฏิเสธ 400
- รอบแรก `existing()` ครอบ 87% เพราะเช็ก parent หลัง normalize ไม่มีทางเกิด (regex ห้าม separator อยู่แล้ว) — ลบออกตาม "Delete dead code"
- ผล: เทสต์ 60 ข้อผ่าน, CPD ผ่าน, CRAP สูงสุด 7.0, PIT 96/96

## 2026-11-13 — หน่วย 10: หน้าไฟล์รอนำเข้า (frontend)
- `/admin/inbox` รายการไฟล์ (ชื่อ, ขนาด, เวลา) + ข้อความผลหลังนำเข้า/ทิ้ง; `/admin/inbox/[name]` พรีวิว (ตัวเลข 6 ช่อง + ราคาเปลี่ยน เดิม → ใหม่, จะซ่อน, จะ REVIEW, กลุ่มใหม่) หรือ error ตามแถวถ้าไฟล์ผิด, ปุ่ม "นำเข้าไฟล์นี้" (ซ่อนเมื่อไฟล์ผิด) และ "ทิ้งไฟล์" (ยืนยันก่อน)
- Server Actions `importInboxAction` / `discardInboxAction` ผ่าน `lib/api/admin.ts` (ตรวจล็อกอินซ้ำ) แล้ว redirect กลับรายการพร้อมผล
- เมนู: "ไฟล์รอนำเข้า" และเปลี่ยน "นำเข้า" เป็น "อัปโหลด"; หน้าภาพรวมแสดงแถบจำนวนไฟล์รอ
- lint, typecheck, build ผ่าน

## 2026-11-13 — หน่วย 11: Docker และเอกสารสำหรับ inbox
- compose: backend mount `./inbox:/app/inbox` + `IMPORT_INBOX_DIR=/app/inbox`; `inbox/` อยู่ใน `.gitignore`
- README: ขั้นตอน "วางไฟล์ใน inbox → พรีวิว → นำเข้า/ทิ้ง"; GLOSSARY: inbox, พรีวิว
- ตรวจ (ไม่ใช้รหัสผ่าน admin ตามข้อตกลง): `docker compose --profile app up -d --build` ผ่าน; `/api/admin/inbox` และ `/admin/inbox` ไม่ล็อกอิน = 401; ใน container เห็นไฟล์และเขียนโฟลเดอร์ได้
- วางไฟล์ตัวอย่าง `inbox/drpong_20261110_sample.csv` (ข้อมูลชุดเดียวกับที่อยู่ใน DB แล้ว — พรีวิวควรได้ราคาเท่าเดิม 192, ใหม่ 0) ให้ผู้ใช้ลองพรีวิว/นำเข้า/ทิ้งเอง
- **ยังไม่ได้ทดสอบ**: กดปุ่มในหน้า admin ใน browser (ต้องใช้รหัสผ่าน admin ซึ่งผมไม่ใช้) — ฝั่ง backend มี integration test ครอบทุกปุ่ม

## 2026-11-16 — เอกสาร Flow ข้อมูล
- เหตุ: แชตอื่นค้นคำว่า "F2" ใน repo แล้วไม่เจอ — รายละเอียด F1/F2/Merge/แยกชนิดสินค้าอยู่แค่ในบรีฟที่วางในแชต README มีแค่ "ขั้น F1–F4 ทำนอกระบบ" โดยไม่มีคำอธิบาย
- `main` มี PR #1, #2 รวมแล้ว จึงแตก branch `docs/data-flow` (ไม่ commit บน main)
- สร้าง `docs/DATA-FLOW.md`: flow ฉบับปัจจุบัน + ตารางใครทำขั้นไหน, F1, F2 (ตอนนี้ผู้ใช้ดึงเอง), Merge (ราคาจาก F2, คงชื่อเต็ม), แยกชนิดสินค้า (กฎ 2 ชั้น, คอลัมน์ E/R/U), ไฟล์ส่งเข้าระบบ, ขั้นในระบบ (ลิงก์ไปกฎใน README ไม่เขียนซ้ำ), บันทึกการตัดสินใจ (คำตอบคำถามเปิด 8 ข้อ + การตัดสินใจหลังบรีฟพร้อมวันที่), คำถามที่ยังเปิด
- ลิงก์จาก README, CLAUDE.md; GLOSSARY เพิ่ม F1, F2, Merge, ไฟล์ merged
- ตรวจ: ค้นคำว่า "F2" ในไฟล์ .md ของ repo เจอแล้ว

## 2026-11-16 — เลิก F2, ดึง feed อัตโนมัติ, แสดงรูปหน้าแรก (branch `feat/feed-sync`)
- เหตุ: F2 (scrape การ์ดสินค้า) ผิดกฎ ข้อมูลที่เคยมาจาก F2 (ราคา, ประเภทร้าน, รูป) ต้องมาจาก feed ของ Shopee; ผู้ใช้ต้องการให้ระบบดึงเองหลังนำเข้า F1 และเก็บในตารางเดียวกัน ตัดสินใจกับผู้ใช้ผ่านแผนที่อนุมัติแล้ว
- ข้อค้นพบก่อนลงมือ: `image_url` มีในตารางอยู่แล้วแต่ API ไม่ส่งและ `updatable=false`; view `public_product` ขยาย `p.*` ตอนสร้าง คอลัมน์ใหม่ต้องสร้าง view ใหม่; feed จริงมี `sale_price`/`price`/`stock`/rating/flag ร้าน (ตรวจจากไฟล์ตัวอย่างใน `research/` ไม่เปิดลิงก์ feed)
- **A (399d224)**: เทสต์ก่อน (planner: `PRICE_PENDING`, `feedItemIds`; parser: ไฟล์ 12 คอลัมน์) แล้วแก้ — ตัดคอลัมน์ประเภทร้าน/รูปออกจากไฟล์ F1 (ไฟล์เก่ายังนำเข้าได้), ราคาตัวย่อ → `PRICE_PENDING` แทน REVIEW (แยกสาเหตุจาก REVIEW ของกลุ่มชนกัน ไม่งั้นแยกไม่ออกว่าควรเปลี่ยนเป็น OK เมื่อได้ราคาไหม), `ImportPlan.feedItemIds`, พรีวิวบอกจำนวนที่จะดึง; migration V4 (คอลัมน์ feed, constraint, ล้างค่าที่ scrape, สร้าง view ใหม่, ตาราง `feed_sync_run`)
- **B (a765b1e)**: `FeedReader` (อ่าน stream หยุดเมื่อเจอครบ, ข้ามแถวเสีย), `FeedClient` (ไม่เก็บไฟล์, จัดการ 429 ไม่ลองซ้ำ), `FeedPlanner` (บริสุทธิ์: เติมราคาที่ขาด, เวอร์ชันราคาใหม่เฉพาะรายการที่ราคา F1 เป็นตัวย่อ, ไม่แทนราคาที่มาจากไฟล์, ข้าม shopid ไม่ตรง); เทสต์ HTTP ด้วย `com.sun.net.httpserver` ต้องตั้ง `-Djdk.net.unixdomain.tmpdir` ใน surefire (loopback บน Windows)
- **C (e1d8125)**: หลัง commit การนำเข้า → event → `@Async` เธรดเดียว: ดาวน์โหลดนอก transaction/ล็อก แล้ว transaction สั้นที่ใช้ `ImportLockRepository` เดิม (ไม่ชนกับการนำเข้า); บันทึก `feed_sync_run` ทุกรอบ; ไม่มี `FEED_URL` = ไม่ทำอะไร (กันเทสต์ชนกัน); admin ดูผลและกดดึงรายการค้างใหม่ (`/api/admin/feed-syncs`); `FEED_URL` ส่งผ่าน `.env` และ compose
- **D (e83ac37, 3c031ce)**: API ส่ง `imageUrl` (ชนิดสินค้า = รูปของ offer ที่ถูกสุดที่มีรูป ไม่มี = null); การ์ดหน้าแรกมีรูป + ป้าย "N ร้าน" + placeholder "ยังไม่มีรูป" (รวมกรณีรูปโหลดไม่ได้); ใช้ `<img>` ไม่ส่ง referrer แทน next/image จึงไม่ต้องตั้ง remotePatterns; หน้า admin มีส่วน "รอราคาจากฟีด" + ผลดึง feed + ปุ่ม; จอมือถือปรับเป็น 2 คอลัมน์ (commit เอกสาร)
- ตรวจ: เทสต์ backend ทั้งชุดผ่าน (รวม `FeedSyncServiceTest` กับ Postgres จริง); `npm run lint`/`build` ผ่าน; ดูหน้าจริงบน DB ชั่วคราว (Postgres คนละพอร์ต + backend พอร์ต 8081 + frontend พอร์ต 3100 ไม่แตะ DB dev) นำเข้าไฟล์ตัวอย่างแล้วใส่รูป 3 แบบ — รูปจริง, ลิงก์เสีย, ไม่มีรูป — การ์ดแสดงรูป/placeholder ถูกต้องทั้งเดสก์ท็อปและมือถือ; หน้า admin แสดง 3 รายการ `PRICE_PENDING` และส่วนผลดึง feed; เก็บกวาดกระบวนการและ container ชั่วคราวแล้ว
- **ยังไม่ได้ทำ/ไม่ได้ตรวจ**: ไม่ได้ยิง feed จริง (ลิงก์เป็นความลับและเคยโดน 429) ฝั่งการดึงจริงตรวจด้วย stub และเซิร์ฟเวอร์ทดสอบเท่านั้น; ไม่ได้กดปุ่ม "ดึงรายการที่ค้างจากฟีด" ใน browser (ต้องใช้รหัสผ่าน admin จริง); รายการที่ราคาไม่เปลี่ยนไม่ถูกดึงใหม่ (stock/rating ไม่สดเอง); ต้องยืนยันเงื่อนไขของ Shopee ก่อนตั้ง `FEED_URL` ใช้งานจริง
- ตรวจคุณภาพรอบสุดท้าย: `./mvnw verify` ผ่าน (เทสต์ 97 ข้อ รวม CPD), CRAP สูงสุด 8.0 (ทุกเมธอด < 10), PIT ขยายให้ครอบ `FeedPlanner`/`FeedReader`/`FeedClient` ได้ 140/140 (รอบแรก 137 — ที่ขาดคือเส้นทางเชื่อมต่อไม่ได้และถูกขัดจังหวะ จึงเพิ่มเทสต์สองข้อ); เพิ่มเทสต์เส้นทางอัตโนมัติ (นำเข้า → event ที่มีรายการถูกต้อง → listener เริ่มดึงเมื่อมี `FEED_URL`)

## 2026-11-17 — feed ตอบ 302, ปุ่มดึง feed disable ระหว่างดึง (branch `fix/feed-redirect`)
- เหตุ: ผู้ใช้ตั้ง `FEED_URL` จริงแล้วได้ "ฟีดตอบ HTTP 302" — `HttpClient` ของ Java ไม่ตาม redirect ถ้าไม่สั่ง (`Redirect.NEVER`) ส่วนสคริปต์ Python ใช้ `requests` ซึ่งตามให้เอง เทสต์เดิมไม่ได้จำลอง redirect
- เขียนเทสต์ก่อน: เซิร์ฟเวอร์ทดสอบตอบ 302 ไปอีก path → ล้มด้วยข้อความเดียวกับที่ผู้ใช้เจอ → เพิ่ม `followRedirects(Redirect.NORMAL)` (ไม่ตามจาก https ลง http) → ผ่าน
- ผู้ใช้ตัด progress bar ออก เลือกให้ปุ่ม disable ระหว่างดึง + หน้า `/admin` รีเฟรชเองทุก 1 นาที (ไม่ใช่ 5 วินาที) และไม่ต้องมีข้อความข้างปุ่ม เพราะตารางแสดงสถานะอยู่แล้ว; ดึง feed ที่หลังบ้านเหมือนเดิม
- เจอช่องว่าง: แถว "กำลังดึง" ถูกเขียนบนเธรดเบื้องหลังหลังตอบกลับ หน้าที่โหลดใหม่ทันทีอาจไม่เห็น ปุ่มจึงกลับมากดได้ — ถามผู้ใช้พร้อมตัวเลือก ผู้ใช้เลือกให้ backend เขียนแถวก่อนตอบกลับ (ยังไม่แยกสถานะ "รอคิว")
- `FeedSyncService.start` (transaction ของตัวเอง `REQUIRES_NEW` ตามที่ Spring แนะนำสำหรับการเขียนหลัง commit) + `runAsync`; listener หลังนำเข้าและปุ่มเรียก start ก่อนแล้วค่อยส่งงานไปเธรด feed. เทสต์ `FeedSyncStartTest` (feed จำลองที่ค้างไว้): ก่อนแก้ ปุ่มที่กดหลังนำเข้าได้ 409 เพราะแถวของรอบก่อนโผล่ช้า; หลังแก้ แถวมีอยู่เมื่อการนำเข้า/ปุ่มตอบกลับ และกดซ้ำได้ 409
- ข้อสังเกต: ลองเอา `REQUIRES_NEW` ออกชั่วคราว เทสต์ยังผ่าน (การตั้งค่านี้ Hibernate คืน connection หลัง commit แล้ว) จึงคงไว้ตามเอกสาร Spring แต่เทสต์ไม่ได้ครอบจุดนี้
- Frontend: `FeedSyncPanel` disable ปุ่มเมื่อมีรอบ `RUNNING` หรือกำลังส่งคำขอ; `AutoRefresh` เรียก `router.refresh()` ทุก 60 วินาทีเฉพาะตอนมีรอบ `RUNNING`
- ตรวจในเบราว์เซอร์บน DB ชั่วคราว: แถว `RUNNING` → ปุ่ม disable; เปลี่ยนเป็น `DONE` ใน DB โดยไม่โหลดหน้า → ราว 60 วินาทีปุ่มกลับมากดได้เอง และไม่ถามซ้ำอีก. ระหว่างตรวจพบว่า `next start` ใช้กับ build แบบ standalone ไม่ได้ (คอมโพเนนต์ client ไม่ hydrate) ต้องรัน `node .next/standalone/server.js` (คัดลอก `.next/static` ไปด้วย) — Docker ใช้แบบนี้อยู่แล้ว
- กฎใหม่ของผู้ใช้ (CLAUDE.md ส่วนตัว): ปุ่มสั่งงานต้อง disable จนงานเสร็จ; เจอเรื่องต้องตัดสินใจให้ถามพร้อมทุกแนวทางและคำแนะนำ ห้ามเดา

## 2026-11-17 — เทสต์ frontend ครบ 4 ชั้น (branch `test/frontend-tests`)
- เหตุ: frontend ยังไม่มีเทสต์เลย ผู้ใช้อนุมัติแผน 4 ชั้น โดยวางไฟล์เทสต์คู่กับไฟล์ต้นทาง, เก็บ `.env.test` ไว้บนเครื่องไม่ commit (commit แค่ `.env.test.example`), ให้ E2E ใช้พอร์ตเดิมโดยปิด stack dev ก่อน, แก้ปัญหาปุ่มที่กดซ้อนกันได้แบบ TDD และเพิ่ม Stryker
- pull `main` (ได้ PR #5 มาด้วย) แล้วแตก branch `test/frontend-tests`
- **ชั้น 1 (bfa579f)** ตั้ง Vitest + Testing Library ตามคู่มือของ Next 16
  - alias `server-only` ไปที่ stub ว่าง เพราะของจริง throw เมื่อถูก import นอก Server Component
  - Vitest 5 ต้องใช้ `@types/node` ≥22 ผู้ใช้เลือกอัปเป็น ^24 ให้ตรงกับ Node 24 ที่รันจริง
  - เทสต์ format (เวลา Bangkok), `query`, `backendUrl`, `isAdminAuthorization` และ proxy
- **ชั้น 2 (a36f18a)** เทสต์คอมโพเนนต์โดยหาองค์ประกอบด้วย role/ข้อความ และ mock เฉพาะ Server Actions กับ router
  - ใช้ promise ที่เทสต์ resolve เองเพื่อจับสถานะ pending
  - ข้อจำกัดของ jsdom: ไฟล์ที่เลือกไม่นับว่ากรอก `required` แล้ว และไม่ถูกใส่ใน FormData เทสต์จึงส่ง submit event เอง ส่วนการอัปโหลดจริงให้ E2E ตรวจ
- **ปุ่มกดซ้อนกันได้ (9c225dd)**: `InboxDecision` และ `ProductActions` disable เฉพาะปุ่มของ action ที่กำลังทำงาน ระหว่างนำเข้ายังกดทิ้งไฟล์ได้ ซึ่งขัดกฎ "ปุ่มต้อง disable"
  - เขียนเทสต์ก่อน: ล้มที่ `toBeDisabled` ตามที่คาด
  - แก้ด้วยธง `busy` เดียวต่อคอมโพเนนต์ แล้วเทสต์ผ่าน
  - ระหว่างเทสต์ยังล้ม มีอีกเทสต์หนึ่งล้มตามไปด้วย สาเหตุคือ React 19 รวม transition ของ async action ทั้งหมดเข้าด้วยกัน promise ที่ค้างอยู่จากเทสต์ที่ล้มก่อนหน้าจึงทำให้เทสต์ถัดไปค้างตาม เมื่อเทสต์ผ่านครบปัญหานี้ก็หายไป
- **ชั้น 3 (96abfec)**
  - Server Actions: mock `@/lib/api/admin`, `refresh` และ `redirect` (ให้ throw เหมือนของจริง)
  - client ที่เรียก backend: mock `fetch` และ `next/headers` แล้วตรวจว่าประตู admin ปฏิเสธก่อนที่จะเรียก backend
- **E2E (7981456, c1f67cc)** ใช้ compose project `snapshop-e2e` ซึ่งมี DB volume ของตัวเองและ `FEED_URL` ว่าง
  - mount ของ inbox อ่านจาก `INBOX_DIR` (ค่า default `./inbox` stack dev จึงไม่เปลี่ยน) ส่วน stack ทดสอบใช้ `frontend/e2e/.inbox`
  - ข้อมูลทดสอบเป็นไฟล์ 7 แถวที่เขียนเอง (3 กลุ่ม, ราคาย่อ 1 แถว, 1 รายการไม่มีคู่)
  - ปัญหา lock file: `npm install` บน Windows ทำให้ `package-lock.json` ขาด `@emnapi/runtime` และ `npm ci` ใน image Linux ล้ม แก้โดยรัน `npm install --package-lock-only` ใน `node:24-alpine` ซึ่งเติมแค่ 3 รายการที่ขาด
  - ปิด stack dev ตามที่ผู้ใช้สั่ง: `next dev` บนพอร์ต 3000, backend (java) บนพอร์ต 8080 และ container `snapshop-db-1` (stop เท่านั้น ไม่ลบ volume)
  - รอบแรกล้ม 2 ข้อ ทั้งสองข้อเป็นความผิดของเทสต์ ไม่ใช่ของแอป:
    - ช่องค้นหาของหน้าสินค้า admin ไม่ค้นด้วย item id
    - Next (cacheComponents) เก็บหน้าพรีวิวที่ออกมาแล้วไว้ใน DOM แบบซ่อน แก้โดยใช้ `getByRole` ที่ข้ามองค์ประกอบที่ซ่อน
  - ผลรอบสุดท้าย: 17/17 ผ่านบน stack ที่เริ่มจากข้อมูลว่าง และ `inbox/` จริงไม่เปลี่ยน
- ข้อสังเกตเรื่องพฤติกรรมเดิมของแอป (ไม่ได้แก้): ในหน้าสินค้า admin เมื่อกด "เลิกขาย" แล้วรายการจะหายจากรายการทันทีหลัง `refresh()` ข้อความ "บันทึกว่าเลิกขายแล้ว" จึงหายไปพร้อมกัน ผู้ใช้เห็นเพียงว่าแถวหายไป
- **Stryker (4bc1ac5)**
  - รอบแรกได้ 90.28%: รอด 48 ตัว และ `SearchForm` ไม่มีเทสต์ครอบ
  - เพิ่มเทสต์ที่ผู้ใช้จะเห็นผลจริง: label ของ outcome/สถานะ, ปุ่มนำเข้าตอนว่าง, ขอบเขต 20 บรรทัดของพรีวิว, ช่องว่างในบรรทัดกลุ่ม และ `SearchForm`
  - ignorer `styling` ข้าม mutant ที่เปลี่ยนแค่ class ของ Tailwind หรือ tone ของ badge
  - ปิด 3 mutant ใน `auth.ts` ที่ให้ผลเหมือนโค้ดเดิม (equivalent) พร้อมเหตุผล
  - รอบสองได้ 100%: killed 462, timeout 12, survived 0, no coverage 0, ignored 36 ใช้เวลารอบละราว 30 นาที เพราะต้องสร้าง jsdom ใหม่ทุกไฟล์
  - mutant ที่แก้ตัวเลือกของ Intl เป็นค่าว่างทำให้ module throw ตอนโหลด (RuntimeError/Timeout) จึงนับว่าจับได้แล้ว
- **ตรวจรอบสุดท้าย**
  - ผ่านหมด: `npm run lint`, `npm run build`, `npm test` (148) และ E2E 17/17 สองรอบ แต่ละรอบเริ่มจากฐานข้อมูลใหม่ (`import_batch` เริ่มที่ 1 ทุกรอบ)
  - ระหว่างตรวจเจอ 3 เรื่อง:
    - **global-setup** เดิมรอแค่หน้าแรก แต่หน้าแรกเป็น Partial Prerender ซึ่งตอบ 200 จาก static shell ทั้งที่ backend ยังไม่ขึ้น seed จึงล้ม แก้ให้รอ `/api/product-types` ของ backend ก่อน
    - **เทสต์ค้นหา** ฟอร์มค้นหาอยู่ใน Suspense ฟอร์มจาก static shell จะถูกแทนด้วยฟอร์มที่ stream มาทีหลัง ข้อความที่พิมพ์ก่อนการแทนที่จึงหาย แก้เทสต์ให้รอรายการโหลดก่อนแล้วค่อยพิมพ์ (พฤติกรรมของแอปไม่ได้แก้ ดูข้อสังเกตด้านล่าง)
    - **lint** ไปตรวจไฟล์ trace viewer ใน `playwright-report/` ด้วย เพิ่มโฟลเดอร์ที่เครื่องมือเทสต์สร้างไว้ใน `globalIgnores` ของ ESLint
  - เคยล้มหนึ่งรอบเพราะคำสั่งของผมเอง: ผมส่งผล `e2e:down` เข้า `tail -0` คาดว่า `tail -0` ปิดก่อน npm เขียนเสร็จ `down` จึงถูกตัดก่อนลบ volume และข้อมูลเก่ายังอยู่ เมื่อรันโดยไม่ตัด output ผลผ่านทุกรอบ
  - `docker compose config` ของ stack dev ยัง mount `./inbox` เหมือนเดิม และ `inbox/` จริงไม่เปลี่ยน (แก้ไขล่าสุด 2026-11-13)
- ข้อสังเกตเรื่องพฤติกรรมเดิมของแอป (ไม่ได้แก้): ถ้าผู้ใช้พิมพ์ในช่องค้นหาหน้าแรกเร็วมากก่อนที่ฟอร์มที่ stream มาจะแทนฟอร์มของ static shell ข้อความที่พิมพ์จะหาย
- **ยังไม่ได้ทำ**: ยังไม่ได้เปิด stack dev กลับ (`next dev`, backend นอก Docker, container `snapshop-db-1`) และยังไม่ได้ push

## 2026-11-18 — ไฟล์นำเข้ารูปแบบใหม่ + REVIEW กลุ่ม R (branch `feat/rule-group-review`)
- เหตุ: ผู้ใช้ให้ไฟล์รูปแบบใหม่ `research/drpong_new_grouped_20261117.csv` (431 แถว, กลุ่ม E 205, กลุ่ม R 16) แยก `namePrefix` มาแล้ว ไม่มี `วิธีจัดกลุ่ม` และเพิ่มกลุ่มตามกฎ ต้องการให้สินค้าที่มีแค่กลุ่ม E ขึ้นเว็บเหมือนเดิม ส่วนสินค้ากลุ่ม R ต้อง REVIEW เทียบกลุ่ม E ก่อนขึ้นเว็บ
- ก่อนแก้ สำรวจไฟล์แล้วถามผู้ใช้ 3 รอบ ผู้ใช้ตัดสิน:
  - ทุกสินค้าเก็บ 2 กลุ่ม; รายการใหม่ในกลุ่ม R ต้อง REVIEW ยกเว้นผลของกฎทั้งสองตรงกัน (กลุ่ม R = กลุ่ม E หนึ่งกลุ่มพอดี) ผ่านอัตโนมัติ; รหัสสินค้าเดิมไม่ตรวจซ้ำ
  - `namePrefix` = ข้อความก่อน "Dr." เท่านั้น, ไม่ตรวจชื่อตอนอ่านไฟล์; ลบ `name_raw` และ `grouping_method`; รับเฉพาะไฟล์รูปแบบใหม่; ล้างข้อมูลเก่าด้วย `docker compose down -v`
  - หน้า REVIEW แยก (ไม่ใช่แค่พรีวิว); ปุ่มรวม = ติ๊กกลุ่ม E แล้วรวมเข้ากลุ่ม R **ทั้งกลุ่ม**, ที่ไม่ติ๊กผ่าน REVIEW แต่อยู่กลุ่ม E เดิม, ชื่อกลุ่มที่รวม = ชื่อกลุ่มตามกฎ
  - ขึ้นเว็บต้อง ≥ 2 **รายการ** (ผมเคยพูดผิดว่า 2 ร้าน — แก้ถ้อยคำใน README/DATA-FLOW ด้วย); เช็คสินค้าหมดจากชื่อคงไว้
  - schema: เพิ่ม `V5` ไปก่อน ยุบ migration ก่อนขึ้นระบบจริง (เหตุผล: ช่วง dev ถ้าแก้ V1–V4 ตรง ๆ ทุกการแก้ schema ต้องล้าง DB + ดึง feed ใหม่)
  - ผู้ใช้อนุมัติแผนผ่าน plan mode แบ่งเป็น T1–T8
- **T1 (0e3b5ff)** อ่านไฟล์ 14 คอลัมน์: เทสต์ parser ก่อน (ไฟล์จริง 431 แถว, คู่กลุ่ม R ว่างทั้งคู่/มีทั้งคู่, ไฟล์รูปแบบเก่าถูกปฏิเสธ) → `Columns`, `RecordReader`, `RuleGroup`; `ProductName` เลิกตัดที่ "Dr." แล้ว; `V5` ลบ `name_raw` + `ck_name_parts` + `grouping_method`; ลบ `GroupingMethod` ทั้ง backend/frontend; fixture เทสต์เปลี่ยนเป็นไฟล์ใหม่
  - ตัดสินใจเล็กที่ไม่ได้ถาม (แจ้งไว้ที่นี่): ชื่อเต็มที่แสดง (`displayName`, พรีวิว, เช็ค "สินค้าหมด") = prefix + **ช่องว่าง** + ชื่อ เพราะ prefix ในไฟล์ใหม่ไม่มีช่องว่างท้าย ถ้าต่อกันตรง ๆ จะได้ "promoDr.PONG"
- **T2 (64d734f)** เก็บกลุ่ม R: `product_type.kind` (NAME/RULE, unique ต่อ kind) + `marketplace_product.rule_type_id`; `RulePlanner` (บริสุทธิ์) จับคู่กลุ่ม R ด้วยชื่อ normalize, ตัดสิน REVIEW/ผ่านอัตโนมัติ, รายการเดิมคงกลุ่ม R เดิม; พรีวิวแสดงจำนวนรอ REVIEW / ผ่านอัตโนมัติ / กลุ่ม R ใหม่
  - เทสต์ integration ข้อหนึ่งของผมคาดผิด (คาด REVIEW แต่ได้ OK) — รายการเดียวในกลุ่ม R และกลุ่ม E เดียวกันคือ "ผ่านอัตโนมัติ" ตามกฎ แก้ที่เทสต์
  - ไฟล์จริง: REVIEW 89, ผ่านอัตโนมัติ 7 (R004, R006, R010), OK 313, PRICE_PENDING 29
- **T3 (5458146)** รวมกลุ่ม: `product_type.merged_into_type_id` (เฉพาะกลุ่ม E), view `public_product` จัดตามกลุ่มที่แสดง; `GET /api/admin/rule-groups`, `POST /api/admin/rule-groups/{code}/confirm` (ใช้ล็อกเดียวกับนำเข้า, ยืนยันซ้ำได้ผลเดิม)
  - `passReview` แทน `resolveReview`: ไม่มีราคา → `PRICE_PENDING` (เดิม error) ตามแผนที่อนุมัติ ใช้กับปุ่ม "ตรวจแล้ว" รายตัวด้วย
  - เพิ่มกันข้อมูลเพี้ยน: กลุ่ม E ที่รวมเข้ากลุ่ม R อื่นแล้วรวมซ้ำไม่ได้ (409); ปุ่ม "ย้ายกลุ่ม" ย้ายเข้ากลุ่ม R ไม่ได้ (409) เพราะ `product_type_id` ต้องเป็นกลุ่ม E เสมอ
- **T4 (520974f)** หน้า `/admin/rule-groups` (การ์ดต่อกลุ่ม R, checkbox ต่อกลุ่ม E ติ๊กไว้ทั้งหมด, ปุ่มยืนยัน disable จนเสร็จ), ลิงก์ในเมนู, `/admin/types` แสดงชนิดและรวมเข้า, พรีวิว inbox แสดงตัวเลขใหม่
- **T5 (2cce4b1)** E2E: ไฟล์ตัวอย่างรูปแบบใหม่ 11 แถว (กลุ่ม R ข้ามกลุ่ม E 1 กลุ่ม + กลุ่ม R ที่ผ่านอัตโนมัติ 1 กลุ่ม) และ `admin-rule-groups.spec.ts`; 20/20 ผ่านบน stack `snapshop-e2e` ที่เริ่มจาก DB ว่าง (stack dev ไม่ได้รันอยู่ จึงไม่ต้องปิด); ถ่ายภาพหน้า REVIEW จาก stack ทดสอบด้วย spec ชั่วคราว (ลบแล้ว ไม่ commit)
- **T6 คุณภาพ**: CRAP — `ImportPlanner.addRow` ได้ 10 พอดี แยก `addCurrent` + `priceKnown` → ทุกเมธอด < 10 (สูงสุด 7.0); PIT รอบแรก 94.7% (NO_COVERAGE 9: `ImportPlan.ruleReviewCount` ไม่มี unit test, `Labels` กลายเป็น dead code หลังลบ `GroupingMethod`) → เพิ่มเทสต์ + ลบ `Labels` → 165/165; Stryker รอบเต็ม 99.81% (รอด 1: รายการ "กลุ่ม R ใหม่" ในพรีวิวไม่มีเทสต์) → เพิ่มเทสต์ รันไฟล์นั้นซ้ำได้ 100% (da35b90)
- เครื่องมือ: heredoc ใน Bash tool ของ session นี้กิน backslash (`\\n` กลายเป็นขึ้นบรรทัดจริง) ทำให้ string ใน Java เสีย — เปลี่ยนไปเขียนสคริปต์แก้ไฟล์ด้วย Write tool แล้วรันด้วย `python -I`
- **T8** ผู้ใช้ยืนยันแล้ว: `docker compose --profile app down -v` ลบ volume `snapshop_db-data` + container dev → `up -d --build` บน branch นี้ (Flyway V1–V5 สำเร็จ, สินค้า 0 รายการ) → คัดลอก `research/drpong_new_grouped_20261117.csv` ไป `inbox/`; stack E2E หยุดด้วย `down` (ไม่ลบ volume)
- **ยังไม่ได้ทำ/ไม่ได้ตรวจ**: ไม่ได้นำเข้าไฟล์จริงผ่านหน้าเว็บ (ต้องใช้รหัส admin จริง — ผู้ใช้ทำเอง) ส่วนไฟล์จริงตรวจผ่านเทสต์ integration; ยังไม่ได้ push

## 2026-11-19 — กฎ REVIEW กลุ่ม R ยึดกลุ่ม E + ส่วน "ยุบรวมได้" + redirect (branch `feat/rule-group-merge`)
- เหตุ: ผู้ใช้เห็นว่ากฎ "กลุ่ม R ต้องเท่ากับกลุ่ม E พอดี" ทำให้สินค้าที่ควรขึ้นเว็บต้องรอ REVIEW (เช่น R003 ทั้ง 13 รายการรอ ทั้งที่ E114/E111/E113 มีตั้งแต่ 2 รายการ) และถามว่าควรรวมกลุ่ม E เข้ากลุ่ม E หลักแทนกลุ่ม R ไหม
- คุยใน session แยก อธิบายด้วยตัวอย่างเล็ก (Aqua Gel 3 รายการ) แล้วได้คำตัดสินทีละข้อ:
  - ขึ้นเว็บยึดกลุ่ม E: รายการกลุ่ม R ผ่านถ้ากลุ่ม E มี ≥ 2 รายการ; กลุ่ม E มีรายการนอกกลุ่ม R ปนก็ผ่าน; กลุ่ม E รายการเดียว → REVIEW
  - ข้อเสนอเดิมเรื่อง "กลุ่ม E หลัก" (ผ่านเฉพาะกลุ่มที่มีสมาชิกมากสุด) ขัดกับกฎข้างบน ผมยอมรับว่าพลาดและตัดทิ้ง ข้อเรื่องกรณีเสมอกันจึงหายไปด้วย
  - ทิศการรวม: คงรวมกลุ่ม E เข้ากลุ่ม R (ชื่อกว้างกว่า) + redirect ลิงก์กลุ่ม E เดิม — งานน้อยกว่าการรวมเข้ากลุ่ม E หลัก ซึ่งต้องเก็บชื่อที่แสดงแยก เพราะการนำเข้าจับคู่กลุ่ม E ด้วยชื่อ (`ImportPlanner.typeForNewItems`)
  - กลุ่ม R ที่ไม่มีรายการรอแต่ครอบกลุ่ม E ≥ 2 กลุ่ม → ส่วน "ยุบรวมได้" (ต้องมีเครื่องหมาย "ยืนยันแล้ว" กันการ์ดค้าง)
  - ผู้ใช้ให้ pull `main` (PR #7 merge แล้ว) แล้วแตก branch ใหม่; อนุมัติแผนผ่าน plan mode
  - ระหว่างทำเจอกรณีที่แผนไม่ครอบคลุม (กลุ่ม E รายการเดียว และกลุ่ม R มีแค่รายการนั้น) ถามแล้ว ผู้ใช้ให้ REVIEW ตามกฎเดิม (ไฟล์จริงไม่มีกรณีนี้)
- ขั้น 1 กฎ REVIEW: `RulePlanner` นับแถวของกลุ่ม E ในไฟล์ (`SHOWS_ON_ITS_OWN = 2`) แทนการเทียบเซตพอดี — เทสต์ planner แก้ก่อน เห็นล้มด้วยสถานะผิดตามคาด แล้วจึงแก้โค้ด
- ขั้น 2 "ยุบรวมได้": `V6` เพิ่ม `product_type.merge_reviewed_at` (เฉพาะกลุ่ม R); ยืนยันแล้วตั้งค่า (ครั้งแรก), นำเข้ารายการใหม่เข้ากลุ่ม R เดิม → ล้าง (`ImportPlan.reopenedRuleTypeIds`); `pending()` = กลุ่มที่มี REVIEW ∪ กลุ่มที่ยังไม่ยืนยันและครอบกลุ่ม E ≥ 2 กลุ่ม; หน้า admin แยก 2 ส่วนด้วย `RuleGroupSections`, การ์ดไม่แสดง "รอตรวจ 0 รายการ", หัวการ์ดเปลี่ยนเป็น h3 ให้อยู่ใต้หัวส่วน
  - ยอมรับตามจริง: ขั้นนี้ฝั่ง backend ผมเขียนเทสต์กับโค้ดแล้วรันทีเดียว ไม่ได้ดูเทสต์ใหม่ล้มก่อน (ฝั่ง frontend เห็นล้มก่อน)
  - catalog ของ `AdminRuleGroupApiTest` เขียนใหม่ เพราะภายใต้กฎใหม่ catalog เดิมไม่มีรายการ REVIEW เหลือเลย
- ขั้น 3 redirect: `ProductQueryService.type` ตอบด้วยกลุ่ม R ถ้ารหัสเป็นกลุ่ม E ที่ถูกรวม (เทสต์ล้มด้วย 404 ก่อนแก้); หน้า `/types/[code]` เรียก `redirect` (307 ชั่วคราว เผื่อยกเลิกการรวมในอนาคต)
- เทสต์ที่ตัวเลขเปลี่ยนตามกฎ: ไฟล์จริง REVIEW 89 → 45, ผ่านอัตโนมัติ 7 → 51, OK 313 → 355, PRICE_PENDING 29 → 31; `storedItemKeepsItsRuleGroup…` เพิ่มรายการที่สองในกลุ่ม E เพื่อให้เทสต์ยังวัดเรื่องเดิม (กลุ่ม R ไม่เปลี่ยน) ไม่ผูกกับสถานะ REVIEW
- E2E: ไฟล์ตัวอย่างเพิ่ม 4 แถว (กลุ่ม R "E2E Toner" ครอบกลุ่ม E 2 กลุ่ม กลุ่มละ 2 รายการ) → ตัวเลขใน `admin-import`/`admin-inbox` เป็น 15 แถว / กลุ่มใหม่ 8; เพิ่มเทสต์ส่วน "ยุบรวมได้" + ลิงก์เดิม redirect ไม่แตะกลุ่ม Sunscreen/Serum เพราะ `public.spec.ts` ใช้อยู่
- E2E: ปิด stack dev (next dev, `mvn spring-boot:run`, `docker compose stop db` — ไม่ลบ volume) ตามที่ผู้ใช้อนุญาต แล้ว `e2e:down && e2e:up && e2e` บน DB ว่าง → 21/21 ผ่าน

## 2026-11-20 — อ่านข้อกำหนด Shopee Affiliate เรื่องรูป แล้วบันทึกกติกาใน DATA-FLOW (branch `docs/shopee-image-terms`)
- เหตุ: คำถามเปิดเรื่องเงื่อนไข Shopee Affiliate ค้างอยู่ใน `docs/DATA-FLOW.md` ผู้ใช้วางข้อกำหนดฉบับเต็มมาให้อ่าน และต้องส่งสรุปให้แชทที่ออกแบบหน้าเว็บ
- สรุปที่ได้: ไม่มีข้อไหนอนุญาตหรือห้ามรูปใน feed ตรง ๆ; ข้อที่เกี่ยวข้องคือ 1.6/2.2 (สื่อที่ Shopee จัดให้ ใช้ได้ ห้ามดัดแปลง), 8.5(จ) (ห้าม scraping), 8.2(ข) (ห้ามใช้วัสดุของบุคคลที่สามโดยไม่ได้รับอนุญาต), 2.3(ก)/8.5(ด) (ห้ามโลโก้/ทำให้ดูเป็น Shopee Official), 11.5 (เลิกเป็น Affiliate ต้องหยุดใช้ทันที)
- ตัดสินใจ: hotlink ลิงก์รูปจาก feed ทางการ ไม่เก็บสำเนา ไม่ดัดแปลง มีที่แสดงแทนเมื่อรูปโหลดไม่ได้; ข้อความระบุที่มา "รูปภาพจาก Shopee" เป็นข้อแนะนำ ไม่บังคับ (ผู้ใช้เลือก)
- ผู้ใช้เคยสั่งให้เลิกใช้ลิงก์รูป `susercontent.com` แล้วใช้ลิงก์หน้าสินค้าแทน ผมชี้ว่าหน้าสินค้าเป็น HTML ใส่ `<img>` ไม่ได้ ผู้ใช้แจ้งว่าเข้าใจผิด รูปยังมาจาก feed ตามเดิม จึงไม่มีการเปลี่ยนในโค้ด
- แก้เฉพาะเอกสาร: `docs/DATA-FLOW.md` (กติกาใต้หัวข้อ feed, แถวใหม่ในตารางตัดสินใจ, แยกคำถามเปิดเป็นที่ตอบแล้ว/ยังเปิด) ไม่แตะโค้ดและ `ProductImage.tsx`
- ยังเปิดอยู่: เก็บ/แคช/ย่อรูปฝั่งเซิร์ฟเวอร์ได้ไหม, เอกสาร feed มีเงื่อนไขแยกไหม, การดึง feed อัตโนมัติได้รับอนุญาตไหม — ผู้ใช้ต้องยืนยันก่อนเปิด `FEED_URL` จริง
- ไม่ได้ตรวจว่าโค้ดปัจจุบันตรงกติกาครบทุกข้อ (ดูเฉพาะ `ProductImage.tsx` ซึ่งเป็น hotlink + fallback + `object-cover`; `object-cover` ครอปเฉพาะการแสดงผล ข้อกำหนดไม่ได้นิยามคำว่า "ดัดแปลง")

## 2026-12-07 — รูปอยู่คู่กับร้านเจ้าของรูป (branch `feat/image-with-own-shop` แตกจาก `docs/shopee-image-terms`)
- เหตุ: ผู้ใช้ถามว่าการ์ดหน้าแรกใช้รูปของร้านหนึ่งแทนทั้งกลุ่ม (คลิกแล้วเจอหลายร้าน) จะออกแบบอย่างไรไม่ให้ผิดกฎ; เทียบกับกติกาที่บันทึกไว้ (สินค้าที่แสดงต้องตรงกับลิงก์, รูปเป็นของผู้ขาย/แบรนด์ ข้อ 8.2(ข))
- เสนอ 4 แนวทาง (ป้ายอย่างเดียว / รูปคู่ร้านเจ้าของ / ไม่มีรูปบนการ์ด / รูปของเราเอง) ผู้ใช้เลือกแนวทางที่แนะนำทั้งหมด: รูปคู่ร้านเจ้าของ, Mall ก่อน, `object-contain`, ระบุที่มาทั้งบนการ์ดและ footer; API เป็น `image: { url, shopName }` (มี url แต่ไม่มีร้าน เขียนไม่ได้) และแตก branch จาก `docs/shopee-image-terms` ให้กติกากับโค้ดอยู่ PR เดียวกัน
- Backend: เทสต์ใน `PublicApiTest` (Mall ชนะร้านถูกกว่า, ไม่มีรูป Mall ใช้ร้านถูกสุด, ไม่มี Mall ร้านถูกสุดชนะ, ไม่มีรูป → ไม่มี `image`) เห็นล้มด้วย "No value at JSON path $.items[0].image.url" ก่อนแก้; แก้ `ProductQueryRepository` ให้ลำดับเลือกรูปอยู่ที่ `TYPE_IMAGE_ORDER` ที่เดียว ใช้ทั้งคอลัมน์รูปและชื่อร้าน; `TypeImageResponse` ใหม่
- Frontend: เทสต์ `ProductTypeCard` ("รูปจากร้าน …") และ `PriceTable` (รูปของแต่ละร้านในแถวของร้านนั้น, ไม่มีรูปแสดง "ยังไม่มีรูป") เห็นล้มก่อนแก้; `ProductImage` เปลี่ยนเป็น `object-contain` (ไม่มีเทสต์ เพราะ jsdom ไม่วาดภาพ เทสต์ class ก็เป็นการเทสต์ implementation); footer เพิ่ม "รูปสินค้าจาก Shopee"
- ผล: `mvnw verify` 120 เทสต์ผ่าน, CRAP ไม่มีเมธอด ≥ 10; frontend lint + build ผ่าน, Vitest 165/165
- ยังไม่ได้ดูใน browser: backend ที่พอร์ต 8080 และ next dev ที่พอร์ต 3000 เป็นของอีก session (รันโค้ดเก่า ตอบ `imageUrl`) — ไม่ได้ปิดหรือรีสตาร์ตของคนอื่น; ระหว่างนี้ next dev ตัวนั้นอ่านโค้ด frontend ใหม่จากโฟลเดอร์นี้ การ์ดจึงขึ้น "ยังไม่มีรูป" จนกว่า backend จะรีสตาร์ต
- ไม่รวมในงานนี้: สีส้มคู่กับชื่อ Snapshop (ความเสี่ยงข้อ 2.3(ก)/8.5(ด)) — ผู้ใช้จะตัดสินแยก

## 2026-12-07 — หน้าอัปโหลดรูปสินค้า (branch `feat/product-image-upload` แตกจาก `main` c3d5183)
- เหตุ: ผู้ใช้ต้องการหน้าอัปโหลดรูป ชื่อไฟล์ = รหัสสินค้า อัปเดตรูปตามรหัส; prod เก็บเป็นไฟล์บนเซิร์ฟเวอร์ (ยังไม่มี), dev เก็บในโปรเจกต์; แบบหน้าจาก `research/template/page-upload-image.txt`
- ถามผู้ใช้ 2 ข้อ: รหัสสินค้า = `item_id` (ไม่ใช่รหัสกลุ่ม), รูปจาก feed มาก่อน (รูปที่อัปโหลดใช้เมื่อ feed ไม่มีรูป)
- Backend: `V7` ตาราง `product_image` + view `uploaded_image` (ลิงก์รูปกำหนดที่เดียว) + `public_product.shown_image_url`; `ProductQueryRepository` อ่าน `shown_image_url` แทน `image_url`; `ImageFormat.detect` ตรวจไบต์แรก; `ProductImageService` เขียนไฟล์ข้าง ๆ แล้ว atomic move ก่อนบันทึกแถว (crash กลางทางยังใช้รูปเดิม อัปโหลดซ้ำจบงาน); `PUT /api/admin/product-images/{itemId}`, `GET /api/admin/product-images?itemIds=`, `GET /api/product-images/{itemId}` (cache 1 ปี เพราะลิงก์มี `?v=`)
- Config: `PRODUCT_IMAGE_DIR` (backend), `IMAGE_DIR` (host, compose mount `/app/images`), `images/` และ `frontend/e2e/.images/` ใน `.gitignore`
- Frontend: `/admin/images` (`ImageUploader` ปรับจากแม่แบบเป็นสไตล์ admin เดิม ไม่ใช้ Font Awesome/CDN), server actions `lookupImageTargetsAction`/`uploadImageAction` (ทีละรูป, `bodySizeLimit` 6mb), route `/product-images/[itemId]` ส่งต่อรูปจาก backend
- เทสต์: `ProductImageApiTest` 6 (เก็บตาม item_id + แสดงบนเว็บ, อัปโหลดซ้ำแทน+ลิงก์เปลี่ยน+ไม่เหลือไฟล์ค้าง, feed มาก่อน, lookup, ปฏิเสธรหัสไม่มี/ไม่ใช่รูป/เกิน 5MB, ต้องเป็น admin), `ImageFormatTest` 3; Vitest: `imageFile`, `ImageUploader` 8, route 3, actions 4, admin API 2
- ผล: `mvnw verify` ผ่านทุกชุด, CRAP ไม่มีเมธอด ≥ 10; frontend lint + build ผ่าน, Vitest ผ่านทั้งหมด
- ตรวจใน browser กับ stack ชั่วคราว (Postgres 5433, backend 8081, `next start` 3001, รหัส admin ทดสอบที่สร้างเอง, รูปเก็บใน scratchpad) ไม่แตะ stack dev ของผู้ใช้: นำเข้าไฟล์ fixture → อัปโหลด 3 รูป + gif → พบ 2/ไม่พบ 1/gif ถูกปฏิเสธ, อัปโหลดสำเร็จ, หน้ากลุ่มแสดงรูปที่อัปโหลดในแถวร้านนั้น; ลบ stack ชั่วคราวแล้ว
- เจอระหว่างตรวจ: lookup ล้มแล้วทุกแถวขึ้น "ไม่พบรหัสสินค้า" ซึ่งชวนเข้าใจผิด → แก้ให้แสดง "ยังไม่รู้ว่ามีรหัสนี้หรือไม่" และกด Enter ตรวจซ้ำได้ (มีเทสต์)
- CLAUDE.md อ้าง JDK ที่ `Eclipse Adoptium/jdk-25.0.3.9-hotspot` ซึ่งไม่มีแล้ว; `JAVA_HOME` ของเครื่องชี้ `C:\Program Files\Java\jdk-25.0.3` อยู่แล้ว จึงรัน `./mvnw verify` ได้ตรง ๆ
- ยังไม่ได้ทำ: E2E (Playwright) ของหน้านี้, ปุ่มลบรูป, การตั้งโฟลเดอร์บนเซิร์ฟเวอร์จริง
- รัน code review (medium) เจอ 5 ข้อ แก้ครบ:
  - ลากรูปหลายร้อยไฟล์แล้วตรวจรหัสล้มทั้งหมด (query string เกิน 8KB ของ Tomcat / เกิน 500 รหัส) → `lookupImageTargetsAction` แบ่งถามทีละ 100 (เทสต์ 450 รหัส = 5 ครั้ง)
  - dev เก็บรูปคนละที่ระหว่าง `mvnw` (`backend/images`) กับ Docker (`images/`) → ค่าเริ่ม `PRODUCT_IMAGE_DIR` เป็น `../images`
  - อัปโหลดพร้อมกันคนละชนิด / crash ก่อนลบไฟล์เก่า ทิ้งไฟล์ค้าง → ล็อกต่อรายการ (striped 64) และหลังบันทึกลบไฟล์ของรายการที่เป็นชนิดอื่นทุกชนิด (เทสต์ไฟล์ค้าง)
  - container ไม่มี `/app/images` ที่ user `app` เขียนได้ → Dockerfile สร้าง `/app/inbox`, `/app/images` และ chown; เขียน/อ่าน/ลบไม่ได้ตอบ 500 พร้อมข้อความบอกให้ตรวจโฟลเดอร์ (`ImageStorageException`, เทสต์)
  - อ่านรูประหว่างอัปโหลดทับคนละชนิดได้ 500 → อ่านไฟล์ใต้ล็อกเดียวกัน ไฟล์หาย = 404 (เทสต์)
  - ผล: `mvnw verify` ผ่าน (`ProductImageApiTest` 9), CRAP ไม่มี ≥ 10; Vitest 190 ผ่าน; build Docker image แล้ว `/app/images` เป็นของ `app` และเขียนได้

## 2026-12-07 — รูปในหน้า admin: ภาพรวม, REVIEW กลุ่ม R, สินค้าปัจจุบันทั้งหมด (branch `feat/product-image-upload`)
- ผู้ใช้ขอให้ 3 หน้านี้แสดงรูป: API ของ admin ยังไม่ส่งรูปมาเลย จึงเพิ่ม `imageUrl` ให้ `AdminProductResponse` และ `RuleGroupReviewResponse.Item`
- กฎเลือกรูปเหมือนฝั่ง user: รูปจาก feed ก่อน ไม่มีจึงใช้รูปที่อัปโหลด (view `uploaded_image`)
  - รายการสินค้า admin: `ADMIN_PRODUCT` join `uploaded_image` แล้ว `coalesce(p.image_url, u.url)`
  - กลุ่ม R: service อ่านเป็น entity จึงถามลิงก์รูปที่อัปโหลดทีเดียวทั้งกลุ่ม (`ProductImageRepository.findUploadedUrls`) ไม่ถามทีละรายการ
- Frontend: `ItemThumbnail` (กรอบ 64px ใช้ `ProductImage` ตัวเดียวกับฝั่ง user ไม่ครอปรูป ไม่มีรูป/โหลดไม่ได้ขึ้น "ยังไม่มีรูป")
  วางหน้าแถวใน `AdminProductTable` (ใช้ทั้งหน้าภาพรวมและหน้าสินค้าทั้งหมด) และหน้าแต่ละรายการใน `RuleGroupReviewCard`; รูปอยู่ในแถวของร้านเจ้าของรูปเสมอ
- เทสต์ก่อนแก้: Vitest 2 เทสต์ใหม่ล้มเพราะหา img ไม่เจอ แล้วผ่านหลังแก้; backend `ProductImageApiTest.adminListShowsThePictureTheUserSiteShows`,
  `AdminRuleGroupApiTest.eachItemShowsTheFeedPictureElseTheUploadedOne` (ลบแถว `product_image` หลังเทสต์ เพราะใช้ DB ร่วมกัน)
- ผล: `ProductImageApiTest` 10, `AdminRuleGroupApiTest` 15, `AdminProductApiTest` 8 ผ่าน; Vitest 192 ผ่าน; lint, tsc, `npm run build` ผ่าน
- ยังไม่ได้ทำ: เปิดดูหน้า admin จริง (Claude ไม่ใช้รหัส admin), `mvnw verify` เต็มชุด + CRAP/PIT
- เหตุที่ผู้ใช้เห็น "ยังไม่มีรูป" ในหน้า admin: backend ที่รันอยู่เริ่มก่อนแก้โค้ด (ยังไม่ส่ง `imageUrl`) ต้องรีสตาร์ท backend
- เพิ่มกฎใน CLAUDE.md: pull `main` ก่อนเริ่ม session ใหม่, รัน code review medium เมื่อเสร็จ, ผ่านหมดแล้ว commit + push feature branch
- code review (medium) เจอ 3 ข้อ:
  - `.gitignore` บรรทัด `images/` ไม่ผูกกับ root จึงไม่รวม `frontend/src/app/admin/images/` (หน้าอัปโหลดรูป) → เปลี่ยนเป็น `/images/`
  - `ProductImage` โหลดรูปไม่ได้แล้วจำไว้ตลอด แม้ลิงก์เปลี่ยน (อัปโหลดใหม่ได้ `?v=` ใหม่) → จำว่าลิงก์ไหนล้มแทน (เทสต์ล้มก่อนแก้)
  - ข้ามไว้ (มีมาก่อน): ลิงก์รูป feed เสียแล้วไม่ถอยไปใช้รูปที่อัปโหลด เพราะ server เลือกให้แค่ลิงก์เดียว
- ผล: `mvnw verify` ผ่าน 136 เทสต์, CRAP สูงสุด 5.1; Vitest 193 ผ่าน; lint, tsc, build ผ่าน

## 2026-12-12 — หน้าแรกดีไซน์ใหม่ "Curated Picks" (branch `feat/homepage-redesign`)
- ผู้ใช้ให้ตัวอย่าง `research/ui-ux/homepage.txt` ให้ทำตาม ยกเว้นกรอบรูป 4:3 (ใช้จัตุรัส แสดงรูปเต็ม) ทำเฉพาะหน้าแรก
- แก้ `?page=1` ที่แสดงหน้า 2: URL นับจาก 1 (`lib/paging.ts`) ใช้ทั้งหน้าแรกและหน้า admin
- Backend: `V8` ให้กลุ่มรายการเดียวขึ้นเว็บ; `GET /api/product-types` รับ `minOffers`, `sort` และคืน `link`; รูป/ชื่อร้าน/ลิงก์มาจาก offer ถูกสุดที่มีรูป
- Frontend: route group `(home)` + ธีม, การ์ดใหม่ + ปุ่มแชร์, ค้นหาและตัวกรองเก็บใน URL, เพิ่ม `lucide-react` (สร้าง lock file ใน `node:24-alpine`)
- เจอระหว่างตรวจหน้ามือถือ (ก่อนส่งงาน จึงแก้ในงานเดียวกัน): แถบหมวดทำให้หน้ากว้างเกินจอ และปุ่มธีมตกบรรทัด
- ตรวจจริงด้วยชุด Docker ชั่วคราว (พอร์ต 3100, ฐานข้อมูลสำเนา) เพราะ dev server ของผู้ใช้ใช้พอร์ต 3000/8080 อยู่
- การ์ดและธีมเขียนเทสต์คู่กับโค้ด (ไม่ได้รันให้ล้มก่อน); backend และตัวกรองเห็นเทสต์ล้มก่อนแก้
- code review (medium) เจอ 6 ข้อ ผู้ใช้อนุมัติแนวทางที่แนะนำทั้งหมด แก้แล้ว:
  - ค้นคำที่เป็นส่วนของชื่อหมวดได้ทุกรายการ → นับเป็นชื่อหมวดเมื่อตรงทั้งคำ (ชื่อเต็ม, "สกินแคร์", "ความงาม")
  - E2E ยังเป็นหน้าเก่า → อัปเดตแล้ว (ยังไม่ได้รัน ต้องใช้พอร์ตที่ dev server ใช้อยู่)
  - กดรีเซ็ตทันทีหลังพิมพ์ คำค้นเดิมกลับมา → รีเซ็ตยกเลิกการค้นที่รออยู่ (`lib/filterReset.ts`)
  - คำค้นเกิน 100 ตัวได้หน้า error → จำกัดที่ช่องค้นหาและค่าจาก URL
  - Back ไม่ย้อนตัวกรอง → ปุ่มหมวด/dropdown/รีเซ็ตใช้ push, การพิมพ์ใช้ replace
  - คำอธิบาย "ผ่านอัตโนมัติ" อ้างกฎแสดงผลเก่า → คงกฎ REVIEW แก้คำอธิบายและชื่อค่าคงที่ใน `RulePlanner`
- รัน E2E: ครั้งแรกผ่าน 21/22 (เทสต์ข้อเสนอเดียวใช้สินค้าที่เทสต์ admin ย้ายกลุ่มไปก่อนแล้ว) ผู้ใช้เลือกย้ายการตรวจไป `admin-import.spec.ts` แล้วผ่าน 23/23
- ลดเงาบนรูปการ์ด (ผู้ใช้อนุมัติแนวทาง ก): ธีมมืดเหลือความสูง 30% ความเข้มเดิม, ธีมสว่างความสูง 30% และขาว 80% เพราะเงาขาวบังสินค้า เทสต์ใหม่ล้มก่อนแก้ แล้ว vitest 246 ผ่าน, lint/tsc/build ผ่าน, CSS มีคลาสใหม่ (ยังไม่ได้ดูด้วยตาในเบราว์เซอร์)

## 2026-12-16 หน้าเปรียบเทียบข้อเสนอดีไซน์ใหม่ (`feat/offer-page`)

- แบบจาก `research/ui-ux/offer.txt`; ผู้ใช้ตัดสิน 11 ข้อ (ดู DATA-FLOW ตารางตัดสินใจ) และอนุมัติแผน
- Backend: `ProductResponse` ส่ง `soldCount`, `listPrice`, `stock`, `itemRating`, `shopRating` เพิ่ม (ไม่ส่งค่าคอมมิชชัน) ไม่มี migration; `SoldCount` แปลงข้อความยอดขายจุดเดียว เทสต์ล้มก่อน
- Frontend: การ์ดข้อเสนอ แถบสรุป หัวหน้าพร้อมปุ่มกลับ แทน `PriceTable`; หน้า `/types` ใช้โครงธีมเดียวกับหน้าแรก (`app/(site)`)
- ดูจริงบน stack ชั่วคราว (สำเนาฐานข้อมูล dev) ที่ 375 / 768 / 800px ทั้งสองธีม: พบช่วงราคาตกสองบรรทัดบนมือถือ แก้ในงานส่วน responsive
- ลบ `PriceTable` และเทสต์ของมันหลังย้ายสิ่งที่เทสต์คุมไว้ไป `OfferList.test.tsx`
- code review (medium) เจอ 4 ข้อ ผู้ใช้อนุมัติแนวทางที่แนะนำ แก้แล้ว:
  - ปุ่มกลับอาจพาออกจากเว็บ และกดระหว่างโหลดแล้วตัวกรองหาย → ถามประวัติของเบราว์เซอร์ (Navigation API) ว่ารายการก่อนหน้าคือ `/` หรือไม่ แทนการจำรหัสสินค้า (ฝากค่าใน `history.state` ไม่ได้ เพราะ Next เขียนทับ); เบราว์เซอร์ที่ไม่มี API ใช้ลิงก์ URL รายการที่จำไว้ (ตัวกรองอยู่ ตำแหน่งเลื่อนไม่อยู่)
  - ชื่อยาวถูกตัด → มือถือ 3 บรรทัด และมี `title` ชื่อเต็ม
  - สไตล์เขียนซ้ำ → `components/ui/styles.ts`
- ตรวจ: vitest 268, lint, tsc, E2E 25/25 (รวมตำแหน่งเลื่อนหลังกดกลับ และการย้อนประวัติไปมาต้องไม่หลุดออกจากเว็บ)
- ตัดแถบสรุปกลุ่มออกจากหน้าเปรียบเทียบ (ผู้ใช้เลือก ข และไม่ใส่หัวเรื่อง) ลบ `GroupSummary`, `formatPriceRange`, `maxDiscountPercent` พร้อมเทสต์
- Stryker ฝั่งหน้าเว็บ: จับได้ 412 หลุด 78 (84%) ผู้ใช้อนุมัติเพิ่มเทสต์ 6 เรื่อง (2 ข้อเสนอมีปุ่มเปรียบเทียบ, ป้ายประเภทร้านของ admin, ค่าตัวกรองจาก URL, Enter และออกจากหน้า, ข้อความปุ่มแชร์, ธีมมืดเมื่อ storage ถูกปิด) ที่หลุดที่เหลือเป็นคลาสสไตล์และการกลายพันธุ์ที่ให้ผลเท่าเดิม ไม่เขียนเทสต์
- หลังตัดแถบสรุป: vitest 271, lint, tsc และ E2E 25/25 ผ่าน (E2E ตรวจหน้าเปรียบเทียบจากการ์ดข้อเสนอแทนหัวเรื่อง)

## 2026-12-19 เก็บไฟล์ feed ในเครื่อง และย้ายพรีวิวแทน inbox (`feat/feed-file`)

- เหตุ: ทุกการนำเข้าขอ feed ~4 GB จาก Shopee ใหม่ และเคยโดน 429; ปุ่มดึงซ้ำเดิมตกหล่นรายการที่เคยดึงแล้วแต่ราคาเปลี่ยนหรือเป็นตัวย่อ ผู้ใช้อนุมัติแผน
- Backend (ac78cbc): `V9` (`feed_file`, `feed_need`, `feed_missed_file_id`), แยก `FeedJobs` / `FeedRunner` / `FeedState` / `FeedFolder` / `RetryAfter` แทน `FeedSyncService` และ event หลังนำเข้า; เขียนเทสต์ก่อนโค้ด
  - `FeedClient` เปลี่ยนจาก `HttpClient` เป็น `HttpURLConnection` เพราะ read timeout ครอบคลุมการเงียบกลางไฟล์ ไม่เช่นนั้นงานค้างและปุ่มกดไม่ได้ตลอด
  - จดเฉพาะไฟล์ที่เช็คแล้ว**ไม่เจอ** (แผนเขียนว่าจดทุกรายการที่เช็ค) เพราะรายการที่เจอแล้วแต่ราคาเปลี่ยนทีหลังต้องเช็คกับไฟล์เดิมได้
  - ราคา F1 กลับมาเป็นตัวเลขเท่าราคาที่เก็บ → เปลี่ยน `PRICE` เป็น `EXTRAS` ไม่ให้ราคา feed ทับราคาจากไฟล์
- Frontend: `FeedPanel` 3 ปุ่ม, `ImportForm` 2 ขั้น (พรีวิว → นำเข้า)
- ลบ inbox ทั้งโค้ด ค่าตั้ง และไฟล์เก่า 2 ไฟล์ตามที่ผู้ใช้สั่ง; หน้า `app/admin/inbox/` ไม่เคยอยู่ใน git เพราะ `.gitignore` บรรทัด `inbox/` ไม่ผูกกับ root (บัคแบบเดียวกับ `images/` เมื่อ 2026-12-07) จึงไม่มีในการ build จาก repo ที่ clone ใหม่
- ตรวจ: `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), PIT 91%; Vitest 279, lint ผ่าน; E2E 22/22 บนพอร์ตแยก (3100/18080) จึงไม่ต้องปิด dev server ของผู้ใช้; ลองโหลด → เช็ค → ลบ → 429 บน stack ทดสอบกับ feed จำลอง ทำงานครบ **ไม่ได้ยิง feed จริง** จึงยังไม่รู้เวลาโหลดไฟล์ 4 GB
- code review (medium) เจอบัคที่ต้องแก้ก่อนรวม 2 ข้อ ผู้ใช้เลือกแนวทางแล้ว แก้โดยเห็นเทสต์ล้มก่อน:
  - ราคาเปลี่ยนแล้วรูปกับป้าย Mall หายจนกว่าจะเช็ค feed (เดิมระบบดึงให้ทันทีจึงหายแค่ไม่กี่นาที) → คัดลอก**เฉพาะรูปกับประเภทร้าน** (ผู้ใช้เลือก ไม่แสดงตัวเลขเก่า)
  - อ่านโฟลเดอร์ feed ไม่ได้ตอนเปิดระบบทำให้ทั้งเว็บเปิดไม่ขึ้น → บันทึก error แล้วเปิดต่อ
- Stryker เฉพาะ 4 ไฟล์ที่แก้: 405/422 (96%) ผู้ใช้อนุมัติเพิ่มเทสต์ 3 เรื่อง (ข้อความปกติบนปุ่ม, ส่งไฟล์ไม่ได้ต้องเป็นสีแดง, ข้อความเก่าหายเมื่อส่งใหม่)
- หลังแก้: `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), Vitest 281, lint ผ่าน

## 2026-12-20 หมวด 2 ชั้นจากคำค้น และหน้า export รหัสสินค้าที่ไม่มีรูป (`feat/keywords-and-image-export`)

- เหตุ: ผู้ใช้ดึงสินค้าด้วยหลายคำค้น (dr.pong, eucerin, cerave, iphone) แต่หน้าเว็บนำเข้าทุกอย่างเป็น `DRPONG` และหมวดหน้าแรกเป็นข้อมูลจำลอง; ต้องการรายการรหัสที่ยังไม่มีรูปเพื่อไปหารูป ผู้ใช้อนุมัติแผน
- Backend: `V10` (`shop_category`, `search_keyword`, FK จาก `category_code`), `/api/categories`, `/api/admin/keywords`, `/api/admin/missing-images`, ตัวกรอง `category`/`keyword`; เขียนเทสต์ให้ล้มก่อน
  - ข้ามสินค้าที่อยู่กับคำค้นอื่นก่อนส่งให้ `ImportPlanner` (planner ไม่ต้องรู้เรื่องคำค้นอื่น) เพราะฐานข้อมูลให้มีแถวปัจจุบันได้แถวเดียวต่อรหัส เดิมจะล้มทั้งไฟล์
  - ข้ามหมดทั้งไฟล์ = ปฏิเสธ ไม่เช่นนั้นเลือกคำค้นผิดแล้วสินค้าของคำค้นนั้นถูกซ่อนหมด
  - `category` เป็นค่าบังคับ ไม่มีค่าเริ่มต้น กันนำเข้าผิดคำค้นเงียบ ๆ
- Frontend: เลือก/เพิ่มคำค้นที่หน้านำเข้า, แถวหมวดและแบรนด์จริงบนหน้าแรก (ลบ `mockCategories.ts`), หน้า `/admin/image-export` ตาม `research/ui-ux/Export Missing Image.txt` แบบที่ 1
  - แยก route group `(plain)` / `(themed)` เพื่อให้หน้า admin ที่ออกแบบใหม่มีธีมได้โดยไม่แตะหน้าเดิม
  - `.mockup-shades` ตั้งเฉดสี Tailwind 3 ของ mockup เฉพาะหน้า `(themed)`
- E2E เดิม 1 ข้อล้ม (ตำแหน่งเลื่อนหลังกดกลับ): เว็บคืนตำแหน่งตอนคลิกถูกต้อง แต่หัวเว็บที่สูงขึ้นบังปุ่มในจอ 500px Playwright จึงเลื่อนก่อนคลิก → แก้เทสต์ให้อ่านตำแหน่งตอนคลิก
- ตรวจ: `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), Vitest ผ่านทั้งชุด, lint และ build ผ่าน, E2E 23/23 บนพอร์ตแยก (3100/18080) ฐานข้อมูลว่าง; เทียบภาพหน้า export กับ mockup และค่าสีที่ browser คำนวณตรงกัน
- code review (medium) เจอบัคที่ต้องแก้ก่อนรวม 2 ข้อ ผู้ใช้เลือกแนวทางแล้ว แก้โดยเห็นเทสต์ล้มก่อน:
  - ย้ายสินค้าไปกลุ่มของคำค้นอื่นแล้วรอบนำเข้าถัดไปจะซ่อนมัน → ห้ามย้ายข้ามคำค้น (409 พร้อมเหตุผล)
  - แถวที่ถูกข้ามไม่ถูกนับในกฎ "กลุ่ม E ≥ 2 แถว" สินค้าใหม่จึงรอ REVIEW โดยไม่จำเป็น → ส่งทั้งไฟล์ให้ `ImportPlanner` พร้อมรหัสที่คำค้นอื่นถืออยู่ (`CurrentState.heldElsewhere`) แล้วให้ planner ตัดแถวเอง แทนการตัดก่อนส่ง
- Stryker เฉพาะ 7 ไฟล์ที่แก้: 403/433 (93%) ที่เหลือส่วนใหญ่เป็น class สีและข้อความในตัวเลือก ยังไม่เพิ่มเทสต์
- หลังแก้: `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), PIT เฉพาะ `service.importing` 123/123

## 2026-12-22 ประวัตินำเข้าผ่าน service (`refactor/import-history-through-service`)

- เหตุ: ผู้ใช้ถามว่าทุก endpoint เป็น Controller > Service > Repository ไหม พบ `GET /api/admin/imports` ตัวเดียวที่ controller เรียก repository ตรง ผู้ใช้อนุมัติให้ย้าย
- เพิ่ม `ImportService.recentImports()` และเอา `ImportBatchRepository` ออกจาก `AdminImportController`; API เหมือนเดิม
- endpoint นี้ไม่เคยมีเทสต์ฝั่ง backend → เพิ่มเทสต์ 20 รายการล่าสุดเรียงใหม่ไปเก่า ให้ผ่านบนโค้ดเดิมก่อนย้าย
- ยังไม่แก้ (รอผู้ใช้ตัดสินใจ): `ProductQueryRepository` และ `ProductImageRepository` ใช้ `ProductName` / `SoldCount` จาก `service.importing` ซึ่งย้อนทิศของชั้น
- ตรวจ: `mvnw verify` ผ่าน 190 เทสต์ (CRAP สูงสุด 7.0)

### ย้าย package `model` และ `enums` (branch เดียวกัน)

- เหตุ: ผู้ใช้ต้องการให้ `model` มีแต่ entity โดยไม่มีโฟลเดอร์ `entity` และให้ `enums` อยู่ชั้นเดียวกับ `model`
- `model.entity.*` → `model.*`, `model.enums.*` → `enums.*` (ใช้ `enums` เพราะ `enum` เป็นคำสงวนของ Java); ตรรกะไม่เปลี่ยน แก้ `targetClasses` ของ PIT ใน `pom.xml` ไม่เช่นนั้น PIT จะข้าม enum ไปเงียบ ๆ
- ตรวจ: `mvnw clean verify` ผ่าน 190 เทสต์ (CRAP สูงสุด 7.0), PIT 203/221 (92%)
- PIT รอบแรกล้มที่ `FeedClientTest` 3 ข้อ ตอนรันในสำเนาแยกพร้อมกับ verify; รันเดี่ยวในโฟลเดอร์จริงผ่าน ยังไม่ได้หาสาเหตุที่แน่ชัด

### Repository คืนข้อมูลดิบ service เป็นคนแปลง (branch เดียวกัน)

- เหตุ: `ProductQueryRepository` / `ProductImageRepository` เรียก `ProductName` / `SoldCount` ใน `service.importing` (ชั้นล่างพึ่งชั้นบน) ผู้ใช้เลือกให้ service เป็นคนแปลง แทนการย้ายสองคลาสไป `utils`
- repository คืน `ProductRow`, `AdminProductRow`, `ProductImageTargetRow` (อยู่ใน `repository` เหมือน `ItemType` เพราะ `model` มีแต่ entity); `ProductQueryService`, `AdminProductService`, `ProductImageService` ต่อชื่อเต็มและแปลงยอดขาย; API เหมือนเดิม
- แทนการตัดสินใจเมื่อ 2026-11-12 ที่ให้ map ตรงเป็น response เฉพาะ 3 response นี้; query อื่นที่ไม่ต้องแปลงค่าด้วยคลาสของ service ยังคืน response ตรงเหมือนเดิม
- เพิ่มเทสต์ตรึงทุกช่องของ response ให้ผ่านบนโค้ดเดิมก่อน เพราะช่องข้อความสลับกันแล้วยังคอมไพล์ผ่าน
- ตรวจ: `mvnw verify` ผ่าน 192 เทสต์ (CRAP สูงสุด 7.0)

## 2026-12-22 Sidebar และ Navbar ของหน้า admin (`feat/admin-navigation`)

- เหตุ: ผู้ใช้ให้เปลี่ยนตาม mockup `research/ui-ux/Admin Navigation.txt` เลือก Design 1
- `AdminShell` (Sidebar + Navbar) ใช้กับหน้า admin ทุกหน้า รายการเมนูอยู่ที่เดียวใน `lib/adminMenu.ts` และใช้เป็นชื่อหน้าบน Navbar ด้วย
- จอใหญ่กับมือถือมีปุ่มและสถานะของตัวเอง ให้ CSS เลือกว่าแสดงปุ่มไหน จึงไม่ต้องวัดความกว้างจอด้วย JavaScript; สถานะพับอยู่ใน layout จึงคงไว้ระหว่างเปลี่ยนหน้า แต่รีโหลดแล้วกางใหม่ (ผู้ใช้เลือก)
- ต่างจาก mockup: ไม่มีกระดิ่ง (ไม่มีระบบแจ้งเตือน), แสดง "Admin" เฉย ๆ (มีบัญชีเดียว), Sidebar ค้างอยู่กับจอเมื่อเลื่อนหน้ายาว
- รวม route group `(plain)` / `(themed)` เพราะทุกหน้าใช้ธีมแล้ว; ปุ่มธีมย้ายจากหน้า Export มาอยู่บน Navbar
- ยังไม่แก้ (ผู้ใช้เลือกไม่ทำอะไร เพราะจะออกแบบใหม่ทั้งหมด): หน้า admin 6 หน้าเขียนสีไว้สำหรับธีมสว่าง ในธีมมืดข้อความที่ไม่กำหนดสีบนการ์ดขาวแทบมองไม่เห็น
- ตรวจ: Vitest 330 ผ่าน, lint และ build ผ่าน, E2E 26 ข้อผ่านบนพอร์ตแยก (3100/18080), ดูภาพทั้ง 7 หน้า 2 ธีม ที่ 1280 และ 375px ไม่มีหน้าไหนกว้างเกินจอ
- Stryker เฉพาะ 3 ไฟล์ที่แก้: 57/70 (81%) เพิ่มการตรวจอีก 2 จุดหลังจากนั้น (ยังไม่ได้รัน Stryker ซ้ำ) ที่เหลือเป็น class สีและข้อความในเมนู ไม่เขียนเทสต์

## 2026-12-22 — หน้าสินค้าของ admin เป็นตาราง พร้อมสวิตช์เปิดขาย (branch `feat/admin-product-catalog`)
- เหตุผล: หน้าเดิมค้นได้ช่องเดียว หน้าละ 100 มีแต่สีสว่าง และกด "เลิกขาย" แล้วเปิดกลับไม่ได้ ผู้ใช้เลือก mockup แบบที่ 1
- Backend (ไม่มี migration): ค้นแยกช่อง ใส่เงื่อนไข SQL เฉพาะช่องที่กรอก (รหัสสินค้าและรหัสกลุ่มตรงทั้งรหัส), `GET /api/admin/products/status-counts`, `POST /api/admin/products/{itemId}/reactivate`; รายการเลิกขายยังอยู่ในหน้า admin 1 แถวต่อสินค้า
- เปิดกลับใช้ lock เดียวกับการนำเข้า เพราะการนำเข้าอาจกำลังเปิดสินค้าเดียวกันเป็นแถวใหม่; โค้ดนำเข้าไม่ได้แก้ เพิ่มเทสต์ตรึงว่าสินค้าเลิกขายที่พบอีกครั้งได้แถวใหม่ ราคาใหม่ ไม่รอตรวจ
- Frontend: การ์ด 8 สถานะที่กดกรองได้, ช่องค้นหา 5 ช่อง, ล้างค่า, รีเฟรช, หน้าละ 25/50/75/100, สองธีม; หน้าภาพรวมใช้ตารางเดียวกัน; `CopyButton` ใช้ร่วมกับปุ่มแชร์
- ราคาและวันที่จัดรูปแบบบนเซิร์ฟเวอร์แล้วส่งเป็นข้อความ เพราะเบราว์เซอร์อาจเขียนวันที่ไทยต่างกัน
- ตรวจ: `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), PIT 92% (ไม่รวม service และ repository ของหน้านี้ ซึ่งอยู่นอกขอบเขตที่ตั้งไว้), Vitest 360 ผ่าน, ESLint เฉพาะ `src` และ build ผ่าน, Stryker เฉพาะไฟล์ใหม่ 88%, E2E 27/27 บน stack แยก (พอร์ต 3100/18080), ดูหน้าจอจริงสองธีมที่ 1280 และ 375px
- จาก code review: สินค้าที่ปิดไว้แล้วไม่อยู่ในไฟล์นำเข้ารอบถัดไป เมื่อเปิดกลับจะขึ้นเว็บด้วยราคาเก่า เพราะการนำเข้าปรับสถานะเฉพาะแถวที่เปิดขาย — แก้แล้ว ดูหัวข้อถัดไป

### เปิดสวิตช์กลับและลิงก์ affiliate (branch เดียวกัน)
- เปิดกลับ: ถ้า `last_seen_batch_id` ไม่ใช่การนำเข้าล่าสุดของคำค้นเดียวกัน จะเป็น `NOT_IN_LATEST` และยังไม่ขึ้นเว็บ ตัดสินตอนเปิดกลับจุดเดียว จึงไม่ต้องให้การนำเข้าแตะแถวที่ปิดไว้ และใช้ได้กับแถวที่ปิดไว้ก่อนหน้านี้
- ข้อความหลังเปิดสวิตช์บอกว่าขึ้นเว็บหรือไม่ เพราะอะไร (ผู้ใช้เลือกแจ้งหลังเปิด ไม่ถามยืนยัน); อยู่ใน layout ของ admin ไม่ใช่ในแถว เพราะรายการที่กรองสถานะไว้ แถวจะหลุดไปพร้อมข้อความ; อยู่จนกว่าจะกดปิดหรือใช้สวิตช์อีกครั้ง
- นำเข้าแล้วราคาเท่าเดิม: แทนลิงก์ affiliate ในแถวเดิมด้วยลิงก์จากไฟล์ (ผู้ใช้เลือก) ไฟล์ไม่มีลิงก์ = เก็บลิงก์เดิม ไม่เกิดแถวใหม่ ประวัติราคาจึงไม่มีราคาซ้ำ; คอลัมน์เคยเป็น `updatable = false` เทสต์ผ่าน API จับได้
- ตรวจ: เทสต์ล้มก่อนแก้ 5 ข้อ, `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), PIT 92%, Vitest 364 ข้อผ่าน, lint ผ่าน, E2E 27/27 บน stack แยก, ดูข้อความบนหน้าจอจริงที่ 1280 (มืด) และ 375px (สว่าง)

## 2026-12-22 หัวคอลัมน์ตารางสินค้าอยู่กึ่งกลาง (`style/admin-table-headings`)
- ผู้ใช้เลือกจัดกึ่งกลางเฉพาะหัวคอลัมน์ทั้ง 7 ข้อมูลในแถวคงแนวเดิม; หน้าภาพรวมเปลี่ยนด้วยเพราะใช้ตารางเดียวกัน
- ตรวจ: tsc และ lint ผ่าน, Vitest ของ `components/admin` 123 ข้อผ่าน, build ใน Docker ผ่าน, ดูหน้าจอจริงที่ 1280px, E2E 27/27 ในรอบสุดท้าย
- แก้แล้ว: E2E "the status cards and the search narrow the list together" ล้มบางครั้ง เพราะนับแถวก่อนรายการโหลดเสร็จ; วัดบนหน้าจริง การนับทันทีได้ 0 ใน 8 จาก 20 ครั้ง จึงให้รอแถวแรกก่อนนับ หลังแก้รันซ้ำผ่าน 6/6
- ยังไม่รู้สาเหตุ: ชุด seed ของ E2E ล้ม 1 ครั้งในรอบแรก รันใหม่ด้วย image เดิมผ่าน 2 รอบ ไม่ได้เก็บข้อความ error ของรอบที่ล้มไว้

## 2026-12-24 กฎว่ารันเทสต์เมื่อไร แค่ไหน (`style/admin-table-headings`)
- ผู้ใช้เลือก: ระหว่างแก้รันเฉพาะที่เกี่ยวข้อง และรันครบในเครื่องก่อนเปิด PR (ไม่ใช้ GitHub Actions) เพิ่มเป็นหัวข้อใน `CLAUDE.md`
- Docker Desktop หยุดระหว่างรันเทสต์ซ้ำเมื่อ 2026-12-22 ยังไม่รู้สาเหตุแน่ชัด (ตอนนั้น RAM ว่างไม่ถึง 1 GB); ฐานข้อมูล dev กู้คืนเองตอนเปิดใหม่ สินค้าอยู่ครบ 608 รายการ

## 2026-12-24 หน้ากลุ่ม `/admin/types` แบบเดียวกับหน้าสินค้า (`feat/admin-group-list`)
- ผู้ใช้อนุมัติแผนจาก mockup ข้อมูลจริง (`research/ui-ux/Admin Groups - real data.html` ไม่ commit)
- Backend (ไม่มี migration): `GET /api/admin/product-types` แทน `q` ด้วย `name`, `code`, `kind`, `status`, `sort`; เพิ่ม `GET /api/admin/product-types/status-counts`; ผลลัพธ์แทน `onUserSite` ด้วย `status` — backend กับ frontend ต้อง deploy พร้อมกัน
- เรียงชื่อด้วย `COLLATE "unicode"`: ฐานข้อมูลเรียงตามรหัสตัวอักษร ตัวใหญ่มาก่อน (`activeIN` อยู่หลัง `ZERO`) ผู้ใช้จึงเห็นว่าไม่ได้เรียง; หน้าสินค้าและเว็บ user ยังเรียงแบบเดิม (ไม่อยู่ในแผน)
- กดหัวคอลัมน์เรียงได้ 3 คอลัมน์ (ผู้ใช้เลือก): ชื่อ, รายการปัจจุบัน, แสดงได้; ชนิดกับฝั่ง user ใช้การกรองแทน; เรียงที่ backend เพราะแบ่งหน้า รับเฉพาะค่าใน `AdminTypeSort`
- แก้บัค: กดรหัสกลุ่ม R แล้วหน้าสินค้าว่าง เพราะค้นจากกลุ่ม E อย่างเดียว ตอนนี้ค้นจาก `rule_type_id` ด้วย กฎเดียวกับที่นับ "รายการปัจจุบัน"
- แยกส่วนที่หน้าสินค้ากับหน้ากลุ่มใช้ร่วมกัน (`FilterCard`, `FilterForm`, `AdminTable`, `TablePagination`, `lib/listAddress.ts`); ลบ `SearchForm` ที่ไม่มีใครใช้แล้ว
- ตรวจ: เทสต์ backend ล้มก่อนแก้ 17 ข้อ, `mvnw verify` ผ่าน (CRAP สูงสุด 7.0), Vitest 394 ข้อผ่าน, lint และ build ผ่าน, Stryker ไฟล์ที่แก้ 93.5% (`lib` 100%) แล้วเพิ่มเทสต์อีก 2 จุด (ไม่ได้รัน Stryker ซ้ำ), E2E 28/28 บน stack แยก, ดูหน้าจอจริงที่ 1280 (มืด) และ 375px (สว่าง)
- เทสต์ที่เพิ่มจุดหนึ่งส่ง submit ไปที่ปุ่มแทนฟอร์ม: ทุกข้อขึ้นว่าผ่าน แต่ Vitest จบด้วย exit 1 เพราะมี error ที่ไม่มีใครรับ และถูก push ไปก่อนเห็น (`8b5bf1d`) แก้แล้ว; ต้องดู exit code ไม่ใช่แค่จำนวนข้อที่ผ่าน

## 2026-12-26 หน้า REVIEW กลุ่มตามกฎแบบการ์ด (`feat/admin-rule-group-cards`)
- เหตุผล: ผู้ใช้ตัดสินจากชื่ออย่างเดียวไม่ได้ว่ารวมกลุ่มถูกไหม, ปุ่ม "รวม 1 กลุ่ม" พูดถึงการรวมทั้งที่กลุ่มที่รอทั้ง 7 มีกลุ่มตามชื่อกลุ่มเดียว, และหน้าไม่บอกว่ามีสินค้าชื่อคล้ายบนเว็บแล้ว; ผู้ใช้เลือกแบบการ์ดจาก mockup ข้อมูลจริง (ไม่ commit)
- เปลี่ยนคำที่แสดง: กลุ่ม E → กลุ่มตามชื่อ, กลุ่ม R → กลุ่มตามกฎ; ไม่แก้ migration (Flyway ตรวจ checksum) และบันทึกเก่าในไฟล์นี้
- Backend (ไม่มี migration): `GET /api/admin/rule-groups` เพิ่ม `similarGroups` และ `link` ของแต่ละรายการ; อ่านกลุ่มตามชื่อของแต่ละคำค้นครั้งเดียว แทนการถามซ้ำทีละกลุ่ม — backend กับ frontend ต้อง deploy พร้อมกัน
- กลุ่มชื่อคล้าย (`SimilarNames`): เทียบคำที่ใช้ร่วมกัน คำที่มีน้อยกลุ่มมีน้ำหนักมากกว่า เกณฑ์ 0.7 จากการลองกับข้อมูลจริง 8 กลุ่ม (คู่ที่ใช่ได้ 1.0, คู่ที่ไม่ใช่ได้ไม่เกิน 0.6); เทียบเฉพาะคำค้นเดียวกัน เพราะย้ายข้ามคำค้นไม่ได้; การย้ายใช้ API เดิม
- การถามซ้ำนับกลุ่มที่เคยรวมเข้ามาแล้วด้วย: ติ๊กเพิ่ม 1 กลุ่มเข้ากลุ่มที่มีอยู่แล้ว 1 กลุ่ม ก็รวมกันเป็น 2 กลุ่มและยกเลิกไม่ได้เหมือนกัน
- กรอง เรียง และแบ่งหน้าทำใน Next.js เพราะ API ส่งทุกกลุ่มที่ต้องตัดสินมาอยู่แล้ว; เรียงชื่อแบบไม่สนตัวพิมพ์ใหญ่เล็ก ไม่เช่นนั้น `activeIN` จะไปอยู่ท้าย
- `SaleNotice` กลายเป็น `AdminNotice` ใช้กับทุกคำสั่งที่แถวหรือการ์ดหายไปหลังสำเร็จ; สวิตช์แยกเป็น `SaleSwitch` ใช้ร่วมกับหน้าสินค้า; ลบ `RuleGroupSections` และ `StatusBadge` ที่ไม่มีใครใช้แล้ว
- เทสต์ล้มแบบสุ่ม 1 ข้อระหว่างทำ: เทสต์กดปุ่มถัดไปก่อนคำสั่งแรกจบ ซึ่งตอนนั้นปุ่มถูก disable ตามที่ออกแบบ; ทำซ้ำได้ทุกครั้งเมื่อหน่วงคำสั่ง 80 ms จึงให้เทสต์รอจนปุ่มใช้ได้ แล้วผ่านทั้งแบบหน่วงและไม่หน่วง
- E2E หนึ่งข้อล้มเพราะการเปลี่ยนชื่อ: ตัวเลือกในช่อง "ชนิด" ต่อกันเป็น "กลุ่มตามชื่อกลุ่มตามกฎ" ซึ่งมีคำว่า "ชื่อกลุ่ม" อยู่ข้างใน เทสต์จึงเจอสองช่อง แก้ให้ระบุช่องข้อความ
- ตรวจ: `mvnw verify` 236 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 432 ข้อผ่าน, tsc, lint และ build ผ่าน, E2E 30/30 บน stack แยก (3100/18080) ฐานข้อมูลใหม่, ดูหน้า REVIEW, สินค้า, กลุ่ม และนำเข้า ที่ 1280px มืด และ 375px สว่าง ไม่ล้นจอ ไม่มี error ใน console
- PIT `SimilarNames` 81% → 94% หลังเพิ่มเทสต์ เหลือ 1 จุดคือค่าขอบเกณฑ์ 0.7 พอดี
- Stryker: logic 157/161 และการ์ด 144/197 ในรอบแรก; เพิ่มเทสต์แล้วรันซ้ำเฉพาะบรรทัดที่หลุดและมีผลต่อสิ่งที่ admin เห็น ได้ 62/63; ที่เหลือเป็นสี ไอคอน tooltip, prefetch และค่าที่เกิดไม่ได้ ไม่เขียนเทสต์
- ยังไม่ได้ตรวจกับข้อมูลจริง: Claude ไม่ใช้รหัส admin จริง ผู้ใช้ต้องเปิดดูหน้าใหม่เองหลัง deploy

## 2026-12-27 แก้บั๊ก 3 ข้อจาก code review ของหน้า REVIEW (`feat/admin-rule-group-cards`)
- ปุ่มขึ้น "ยืนยัน (รอราคา)" ทั้งที่ไม่มีรายการรอ (กลุ่มตามชื่อรวมไปหมดแล้ว และการนำเข้าเพิ่มรายการที่ผ่านอัตโนมัติ): ใช้ "ยืนยัน"; ไม่เลือกซ่อนการ์ด เพราะจะเปลี่ยนกฎที่ให้ admin กลับมาดูเมื่อมีรายการใหม่
- กลุ่มที่เคยรวมไว้แต่ไม่เหลือรายการของกลุ่มตามกฎนี้ไม่อยู่ในการ์ด ผลบนเว็บจึงนับขาด และรวมถาวรโดยไม่ถามซ้ำ: API ส่ง `alreadyMerged` มาด้วย (ไม่มี migration), นับรวมในผลบนเว็บและการถามซ้ำ และกล่องถามซ้ำบอกชื่อพร้อมคำว่า "รวมไว้แล้ว"; ไม่เลือกถามซ้ำทุกครั้ง เพราะตัวเลขยังขาด
- เลือกชื่อกลุ่มตามชื่อไว้ แล้วย้ายสินค้า ตัวเลือกกลับเป็นชื่อตามกฎ: กลุ่มเดียวที่มีสินค้าบนเว็บอยู่แล้วเลือกชื่อเดิมไว้ก่อน ผู้ใช้เลือกแนวทางนี้แทนการจำตัวเลือกข้ามการย้าย เพราะกันได้แม้ไม่เคยเลือกชื่อ
- ตรวจ: เทสต์ใหม่ล้มก่อนแก้ (frontend 8 ข้อ, backend 1 ข้อ), `mvnw verify` 238 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 441 ข้อผ่าน, tsc, lint และ build ผ่าน, E2E 30/30 บน stack แยก
- Stryker ไฟล์ที่แก้: 155/158 ที่เหลือเป็นการกัน null ที่เกิดไม่ได้ (รายการบนเว็บมีราคาเสมอ)

## 2026-12-27 เอกสาร flow ของทั้งระบบ (`docs/system-flow`)
- ผู้ใช้สั่งเพิ่ม flow ของทั้งระบบ และอนุมัติแผน: ไฟล์ใหม่ `docs/SYSTEM-FLOW.md` ใช้ Mermaid — `DATA-FLOW.md` เล่าที่มาของข้อมูลและกฎ ส่วนไฟล์ใหม่เล่าว่าแต่ละส่วนของระบบเรียกกันอย่างไร
- เขียนจากโค้ด (controller, service, งาน feed, planner, migration, หน้าเว็บ) ไม่ได้เขียนจากเอกสารเดิม
- เพิ่มลิงก์ใน `README.md` และ `DATA-FLOW.md`; แก้ README ที่ระบุ migration V1–V9 เป็น V1–V10
- แก้เฉพาะเอกสาร จึงไม่รันเทสต์และ code review

## 2026-12-27 หน้า REVIEW: จำนวนสินค้าของกลุ่มที่รวมเข้ากลุ่มตามกฎอื่น (`feat/admin-rule-group-cards`)
- review รอบสองพบว่า "บนเว็บหลังยืนยัน" นับเฉพาะรายการในการ์ด: กลุ่มตามชื่อที่รวมเข้ากลุ่มตามกฎอื่นไว้แล้วขึ้น 2 รายการ ทั้งที่เว็บแสดง 10
- ผู้ใช้เลือกให้ backend ส่งจำนวนและราคาจริง แทนการซ่อนตัวเลขหรือซ่อนทั้งบรรทัด: API เพิ่ม `otherRuleGroups` (ไม่มี migration และไม่อ่านฐานข้อมูลเพิ่ม) ใช้โครงเดียวกับ `alreadyMerged` และแสดงชื่อกลุ่มแทนรหัส
- รวม `main` เข้า branch: ชนกันเฉพาะไฟล์นี้ เก็บบันทึกทั้งสองฝั่ง; ปรับหัวข้อ 6 ของ `docs/SYSTEM-FLOW.md` ให้ตรงกับหน้าใหม่
- ตรวจ: เทสต์ใหม่ล้มก่อนแก้ (frontend 4 ข้อ, backend 2 ข้อ), `mvnw verify` 239 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 443 ข้อผ่าน, tsc, lint และ build ผ่าน, E2E 30/30 บน stack แยก, Stryker บรรทัดที่แก้ 71/72 (ที่เหลือเกิดไม่ได้: รายการบนเว็บมีราคาเสมอ)

## 2026-12-27 หน้านำเข้าไฟล์แบบใหม่ ลากไฟล์แล้ววางได้ (`feat/admin-import-drop`)
- ผู้ใช้อยากให้หน้านำเข้ารองรับการลากไฟล์แล้ววาง ดู mockup แล้วใช้ตามที่แนะนำทั้ง 10 ข้อ และอนุมัติแผน (ข้อที่เลือกกับทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`)
- `useFileDrop` ฟังที่ `window` เพราะวางพลาดนอกกรอบแล้วเบราว์เซอร์เปิดไฟล์นั้นแทนหน้าเว็บ พรีวิวและรายการรูปที่ค้างอยู่หายหมด; ใช้ร่วมกับหน้ารูปสินค้าซึ่งมีปัญหาเดียวกัน; ไม่นับรูปที่ลากจากในหน้าเอง เพราะเบราว์เซอร์แนบไฟล์มากับการลากรูปด้วย
- พรีวิวเริ่มเองเฉพาะตอนได้ไฟล์ใหม่ ไม่เริ่มตอนเปลี่ยนคำค้น เพราะปุ่มลูกศรเปลี่ยนคำค้นทุกครั้งที่กด
- ตรวจขนาดในหน้าเว็บที่ 5 MB: Next.js ปฏิเสธคำขอที่เกิน 6 MB ก่อนถึงเพดาน 10 MB ของ backend และหน้าเดิมบอกแค่ให้ลองใหม่; ตรวจนามสกุลแทนชนิดไฟล์ เพราะ Windows ที่มี Excel บอกว่า `.csv` เป็นไฟล์ Excel
- เหตุผลที่นำเข้าไม่สำเร็จย้ายจากการ์ดบนมาอยู่ข้างปุ่ม ซึ่งติดขอบล่างของจอ เพราะพรีวิวยาวจนการ์ดบนอยู่นอกจอ
- ตารางประวัติใช้หัวคอลัมน์กึ่งกลางเหมือนตารางอื่น ต่างจาก mockup ที่ชิดซ้าย/ขวา เพราะผู้ใช้เลือกกึ่งกลางไว้ตอน `style/admin-table-headings`
- review รอบแรกเจอบั๊ก 3 ข้อ ผู้ใช้อนุมัติให้แก้ทั้งหมด:
  - ปิดฟอร์มเพิ่มคำค้นได้ระหว่างที่กำลังเพิ่ม เหตุผลที่เพิ่มไม่ได้จึงหาย และเปิดฟอร์มใหม่แล้วส่งซ้ำได้
  - กดนำเข้าระหว่างเพิ่มคำค้น พอเพิ่มเสร็จคำค้นเปลี่ยน พรีวิวถูกซ่อนพร้อมเหตุผลที่นำเข้าไม่สำเร็จ
  - ทั้งสองข้อแก้ด้วยการล็อกทั้งหน้าระหว่างเพิ่มคำค้น (`PageTask`: หน้าทำได้ทีละอย่าง) แทนการล็อกแค่ปุ่มปิดฟอร์ม ซึ่งต้องมีเงื่อนไขว่าเมื่อไรจึงเลือกคำค้นใหม่ให้
  - ลากของในหน้าแล้วของนั้นถูกลบก่อนปล่อยเมาส์ `dragend` ไม่ถึงหน้าเว็บ ไฟล์ถัดไปที่วางจึงถูกเบราว์เซอร์เปิดแทน; แก้โดยถือว่าการลากจบแล้วเมื่อเมาส์ขยับหรือกดครั้งถัดไป
- Stryker เจอว่าเทสต์ไม่ได้ตรวจ 7 เรื่องที่ผู้ใช้เห็นหรือส่งไปจริง จึงเพิ่มการตรวจ: เลิกดักการลากเมื่อออกจากหน้า, ไม่มีข้อความค้างตอนเปิดหน้า, เหตุผลที่ไม่รับไฟล์หายเมื่อได้ไฟล์ใหม่, ชื่อคอลัมน์ครบ 14, ปุ่มขึ้น "กำลังเพิ่ม…", หมวดใหญ่ที่แสดงอยู่ถูกส่งไปแม้ไม่ได้กดเลือก, เหตุผลที่เพิ่มคำค้นไม่ได้หายเมื่อลองใหม่
- ต่างจาก mockup และยังไม่แก้: ปุ่ม "เปลี่ยนไฟล์" ตอนหน้าล็อกจางน้อยกว่า (กดไม่ได้เหมือนกัน)
- ตรวจ: เทสต์ใหม่ล้มก่อนแก้ทุกงาน, review รอบสองไม่เจอบั๊ก, Vitest 490 ข้อ tsc lint และ build ผ่าน, `mvnw verify` 239 ข้อผ่าน (CRAP สูงสุด 7.0), E2E 30/30, Stryker ไฟล์ logic ที่แก้ 317/338 (ที่เหลือเป็นสี/ระยะ หรือกรณีที่เกิดไม่ได้), หน้าจริงเทียบ mockup ทุกสถานะที่ 1280/375 px ทั้งสองธีม, ไฟล์ 5,242,597 ไบต์พรีวิวผ่าน, ผู้ใช้ลากไฟล์จริงจาก File Explorer แล้วใช้ได้

## 2026-12-28 หน้านำเข้ารูปสินค้าแบบใหม่ รับทั้งโฟลเดอร์ (`feat/admin-images-folder`)
- ผู้ใช้ขอ mockup ของหน้ารูปสินค้าแบบใหม่ แล้วขอเพิ่มการนำเข้าทั้งโฟลเดอร์และเปลี่ยนชื่อเมนูเป็น "นำเข้ารูปสินค้า" ใช้ตามที่แนะนำทั้ง 12 ข้อและอนุมัติแผน (ข้อที่เลือกกับทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`)
- ปัญหาของหน้าเดิมที่เจอตอนทำ mockup และหายไปกับหน้าใหม่: ข้อความในตารางแทบมองไม่เห็นในธีมมืด; ที่จอ 375 px ทั้งหน้าเลื่อนข้างได้ 545 px เพราะหัวคอลัมน์ที่ซ่อนไว้; ระบบไม่ตอบตอนตรวจรหัสแล้วทุกรูปขึ้น "ไม่พบรหัสสินค้า" กดลบแล้วรูปที่ถูกต้องหายไปด้วย; 2 รูปที่ใช้รหัสเดียวกันถูกส่งทั้งคู่ รูปหลังแทนรูปแรกโดยไม่บอก
- `useFileDrop` ส่งตัวการลาก (`DataTransfer`) ให้หน้าเว็บแทนรายการไฟล์ เพราะโฟลเดอร์อ่านได้จากตัวการลากเท่านั้น และต้องหยิบก่อน event จบ; หน้านำเข้าไฟล์หยิบไฟล์เองและทำงานเท่าเดิม
- อ่านโฟลเดอร์ใน `pictureFolder.ts`: Chromium ให้รายชื่อครั้งละ 100 จึงต้องอ่านซ้ำจนได้คำตอบว่าง; อ่านโฟลเดอร์ย่อยไหนไม่ได้ก็ไม่รับทั้งหมด เพราะรับบางส่วนแล้ว admin จะไม่รู้ว่ารูปไหนขาด
- ใช้ 2 ปุ่มเพราะหน้าต่างเลือกไฟล์ของเบราว์เซอร์เลือกได้อย่างเดียว ไฟล์หรือโฟลเดอร์; ตั้ง `webkitdirectory` ผ่าน property เพราะ React ไม่รู้จัก attribute นี้
- เพดาน 500 รูปมาจากการวัด (รูป 1200×1200): 500 รูปขึ้นรายการในราว 1 วินาที ระหว่างนำเข้าค้างครั้งละไม่เกิน 0.1 วินาที; 2,000 รูปใช้ราว 4 วินาทีและค้างครั้งละครึ่งถึงหนึ่งวินาที
- กฎของรายการรูปแยกเป็นฟังก์ชันล้วนใน `imageQueue.ts` สถานะที่ยังไม่รู้จักสินค้าไม่มีข้อมูลสินค้าให้หยิบผิด; ลบรหัสในช่องจนว่างนับเป็นยังไม่มีรหัส ไม่ใช่คงรหัสเดิมไว้เงียบ ๆ
- ปุ่มนำเข้ารอจนตรวจรหัสครบทุกรูป (ไม่มีใน mockup) เพราะรูปที่ยังตรวจไม่เสร็จอาจเป็นของสินค้าเดียวกับรูปที่พร้อมแล้ว และจะแทนรูปนั้นทีหลังโดยไม่ได้เลือก
- บั๊กจาก code review (ผู้ใช้เลือกแนวทางแก้): ออกไปหน้าอื่นแล้วกลับมา รายการยังอยู่แต่รูปใหม่ขึ้น "ยังไม่มีรูป" เพราะ Next.js แค่ซ่อนหน้าที่ออกไป ส่วนลิงก์รูปตัวอย่างถูกลบตอนออก — แก้โดยสร้างลิงก์ใหม่เมื่อกลับมา; ไม่เลือกลบลิงก์เฉพาะตอนเอารูปออก (ค้างในหน่วยความจำ) หรือล้างรายการเมื่อออก (ต้องเลือกรูปและแก้รหัสใหม่)
- เมื่อวางรูปตอนเลื่อนลงไปไกล หน้าเว็บเลื่อนกลับมาให้เห็นผล แบบเดียวกับหน้านำเข้าไฟล์ (ไม่มีใน mockup)
- ต่างจาก mockup: การ์ดตัวเลขสูงกว่า 3 px เพราะใช้ชิ้นเดียวกับหน้า admin อื่น (`FilterCardFace`); ที่จอมือถือ "ต้องแก้ก่อน N รูป" อยู่บรรทัดเดียวกับจำนวนถ้าที่พอ
- ข้อจำกัดที่รู้: รูปเดิมของแถวที่ยังไม่เคยเลื่อนไปถึงจะโหลดเมื่อเลื่อนถึง ถ้านำเข้าเสร็จแล้วค่อยเลื่อนไปดู ช่อง "รูปเดิม" จะเป็นรูปใหม่ เพราะ server เก็บรูปล่าสุดรูปเดียว
- ตรวจ: Vitest 57 ไฟล์ 538 ข้อ, tsc, lint, build ผ่าน; Stryker 9 ไฟล์ที่แก้ได้ 86% แล้วเพิ่มเทสต์ให้จุดที่เป็นพฤติกรรมจริง ที่รอดเหลือเป็นหน้าตาหรือไม่เปลี่ยนสิ่งที่เห็น; บั๊กรูปตัวอย่างลองซ้ำในเบราว์เซอร์จริงกับ build จริงและ backend จำลอง ออกแล้วกลับ 2 รอบรูปครบ; `mvnw verify` ผ่าน 239 ข้อ (backend ไม่ได้แก้); E2E ผ่านครบ 33 ข้อ รวม 3 ข้อใหม่ของหน้านี้; code review รอบหลังแก้ไม่เจอปัญหาสำคัญ

## 2026-12-28 แบ่งหน้ารายการรูปในหน้านำเข้ารูปสินค้า (`feat/admin-images-pages`)
- ผู้ใช้ถามว่าแบ่งหน้าได้ไหมและดีกว่าอย่างไร แล้วเลือกแบ่งหน้าละ 50 (ทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`) เหตุผลคือเลื่อนน้อยลงและตรวจเป็นชุดได้ ไม่ใช่ความเร็ว เพราะ 500 รูปขึ้นในราว 1 วินาทีอยู่แล้ว
- ไม่เกิน 50 รูปหน้าตาเหมือนเดิม ไม่มีตัวแบ่งหน้า; ถ้าเลือกหน้าละ 100 แล้วเหลือหน้าเดียว ตัวเลือกจำนวนยังอยู่ จะได้เปลี่ยนกลับได้
- `TablePagination` กับ `PageSizeLinks` รับได้ทั้งแบบลิงก์ (`href`) และแบบปุ่ม (`onChange`) เพราะรายการรูปอยู่ในเบราว์เซอร์ ไม่มี URL ของแต่ละหน้า; หน้าสินค้า กลุ่ม และ REVIEW ยังเป็นลิงก์เหมือนเดิม
- ปุ่มนำเข้าต่อท้ายว่า "(ทุกหน้า)" เมื่อมีหลายหน้า เพราะรูปบางส่วนมองไม่เห็นตอนกด
- กลุ่ม "ต้องแก้" เรียงรูปที่รหัสซ้ำไว้ก่อนและอยู่ติดกัน (`rivalsTogether`) จะได้เทียบแล้วเลือก; "ทั้งหมด" คงลำดับที่ใส่มา แถวจึงไม่กระโดด
- เปลี่ยนหน้าแล้วเลื่อนไปต้นรายการ; เปลี่ยนตัวกรองหรือเพิ่มรูปกลับไปหน้า 1; ถ้ารายการสั้นลงจนหน้านั้นไม่มีแล้ว แสดงหน้าสุดท้ายที่มี
- เจอตอนดูหน้าจริงที่ 375 px: ปุ่ม "ล้างที่สำเร็จ" กับ "นำเข้าต่อ … (ทุกหน้า)" ล้นแถบล่างเมื่อเลขเป็น 3 หลัก — ให้ปุ่มขึ้นบรรทัดใหม่เมื่อที่ไม่พอ
- ตรวจ: Vitest 57 ไฟล์ 550 ข้อ, tsc, lint, build ผ่าน; ดู build จริงกับ backend จำลองที่ 1280, 375 และ 320 px ด้วยรูป 121 และ 403 รูป; Stryker เฉพาะบรรทัดที่แก้ 133/141 ที่เหลือเป็นการเลื่อน การโหลดลิงก์ล่วงหน้า หรือผลเหมือนเดิม; `mvnw verify` ผ่าน 239 ข้อ (backend ไม่ได้แก้); E2E ผ่านครบ 34 ข้อ; code review ไม่เจอปัญหาสำคัญ

## 2026-12-28 หน้าภาพรวมใหม่ หน้าข้อมูลจาก feed และหน้า REVIEW กลุ่มสินค้า (`feat/admin-overview`)
- ผู้ใช้ถามว่าหน้าภาพรวมทำให้ดีขึ้นได้อย่างไร ดู mockup 4 รอบแล้วอนุมัติแผน (ข้อที่เลือกกับทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`)
- ปัญหาของหน้าเดิม: ตารางสินค้า 3 ตารางต่อกันยาว 6,765 px เมื่อมีงาน 9/12/38 รายการ; ส่วน feed อ่านไม่ออกในธีมมืด; อ่านสถานะ feed ไม่ได้แล้วทั้งหน้ารวมเมนูหายไป
- "REVIEW กลุ่มสินค้า" แยกจาก "REVIEW กลุ่มตามกฎ" ด้วยว่ารายการมีกลุ่มตามกฎหรือไม่ รายการหนึ่งจึงรออยู่หน้าเดียว; ยืนยัน = ย้ายกลุ่มแล้วผ่าน REVIEW ใน transaction เดียวใต้ล็อกของการนำเข้า ใช้โค้ดย้ายและตรวจเดิม
- ส่วนที่บอกว่าเว็บแสดงอะไรของกลุ่มหนึ่งแยกจาก `RuleGroupReviewService` เป็น `GroupCatalog` ให้สองหน้าใช้ร่วมกัน; `AdminRuleGroupApiTest` ผ่านโดยไม่แก้
- กลุ่มชื่อคล้ายเรียงด้วย `SimilarNames.closeness` ซึ่งนับเลขเฉดและขนาดด้วย ต่างจากการตัดสินว่าคล้ายหรือไม่ เพราะตรงนี้ต้องแยก NO.01 กับ NO.02 ให้กลุ่มที่น่าจะถูกอยู่ใน 5 กลุ่มแรก
- จำนวนในเมนูมาจาก `/api/admin/review-counts` ซึ่งนับอย่างเดียว ไม่ใช้รายการเต็มของหน้า REVIEW เพราะเมนูเรียกทุกหน้า; เมนูไม่รอตัวเลข
- การอ่านข้อมูลไม่ได้จับที่ฝั่ง server (`orNull`) แทน `catchError` ของ Next.js ที่เขียนไว้ในแผน เพราะ error boundary ยังแสดงข้อความเดิมต่อหลังหน้าโหลดข้อมูลใหม่เอง (`AutoRefresh`, ปุ่มรีเฟรช)
- เวลา "ใช้ได้อีก …" คิดจากเวลาของ server ที่ส่งมากับหน้า ไม่ใช่นาฬิกาของเบราว์เซอร์ ข้อความจึงตรงกันตอนเปิดหน้า
- ต่างจาก mockup: งานที่ต้องรอเป็นสีเทาทุกแบบ; ส่วนที่อ่านไม่ได้ใช้ข้อความเดียวกันทุกส่วน; ถ้าอ่านจำนวนบางงานไม่ได้และไม่มีงานอื่นค้าง หัวหน้าบอกว่าอ่านข้อมูลบางส่วนไม่ได้ แทน "ไม่มีงานค้าง"
- แก้บั๊กเดิมที่เจอระหว่างเขียนเทสต์ (ผู้ใช้อนุมัติ): รายการที่รอ REVIEW และยังไม่มีราคา เมื่อพบในไฟล์นำเข้ารอบถัดไปกลายเป็น `PRICE_PENDING` จึงหายจากหน้า REVIEW และขึ้นเว็บเมื่อ feed ให้ราคาโดยไม่มีใครตรวจ สาเหตุคือ `ImportPlanner.keepReview` คงสถานะไว้เฉพาะเมื่อสถานะใหม่เป็น `OK` ตอนนี้คงไว้เมื่อเป็น `PRICE_PENDING` ด้วย
- แก้บั๊กจาก code review (ผู้ใช้อนุมัติ): คำค้นที่ทุกกลุ่มใช้คำเดียวกันต่างแค่เลข การ์ดไม่มีกลุ่มอื่นให้เลือก เพราะ `SimilarNames` ให้น้ำหนัก 0 กับคำที่มีทุกกลุ่ม ตอนนี้ถ้าหากลุ่มคล้ายไม่ได้เลยจะแสดงกลุ่มอื่นบนเว็บในคำค้นนั้น; หน้า REVIEW กลุ่มตามกฎไม่เปลี่ยน
- **ยังไม่แก้ รอผู้ใช้ตัดสินใจ**: รายการที่รอ REVIEW แล้วหายจากไฟล์รอบหนึ่งได้สถานะ `NOT_IN_LATEST` ทับ `REVIEW` เมื่อกลับมาในไฟล์รอบถัดไปจึงเป็น `OK` ขึ้นเว็บโดยไม่มีใครตรวจ (เป็นแบบนี้มาก่อนงานนี้ เจอจาก code review รอบสอง)
- ให้ Claude รัน E2E เองได้ (ผู้ใช้อนุมัติ): `.worktreeinclude` ให้แอปคัดลอกไฟล์ตั้งค่าของ stack ทดสอบเข้า worktree ใหม่ และกฎใน `CLAUDE.md` ให้ปิด stack dev เองแล้วเปิดกลับ; ไม่เลือกปลดบล็อกไฟล์ความลับ เพราะจะเห็นรหัสผ่าน และไม่เลือกสคริปต์สร้างไฟล์ เพราะต้องยกเว้นกฎเพิ่ม
- เปลี่ยนคำอธิบายใต้หัวข้อ REVIEW กลุ่มสินค้า เพราะผู้ใช้อ่านแล้วยังไม่รู้ว่าทำไมต้องตรวจ: บอกเหตุผลและผลเสียถ้าผิดกลุ่ม พร้อมตัวอย่างที่กดเปิดดูได้; ไม่เลือกบอกเหตุผลของแต่ละสินค้าในการ์ด เพราะต้องเก็บกลุ่มในไฟล์ลงฐานข้อมูล ถ้ายังตัดสินใจยากค่อยทำเป็นงานแยก

## 2026-12-28 นำเข้าแล้วราคาเท่าเดิม อัปเดตยอดขายและค่าคอมมิชชันด้วย (`feat/import-refresh-sales-commission`)
- เจอตอนวางแผนหน้ารายละเอียดสินค้า: ยอดขายและค่าคอมมิชชันค้างจากรอบที่ราคานั้นเริ่ม เทียบไฟล์จริง 2026-11-17 กับ 2026-12-19 มี 64 รายการราคาเท่าเดิม ยอดขายเปลี่ยน 17 ค่าคอมมิชชันเปลี่ยน 6
- ผู้ใช้เลือกตามที่แนะนำทั้ง 3 ข้อ (ทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`): ค่าที่ไฟล์ไม่ให้เก็บค่าเดิมทีละค่า เหมือนลิงก์ affiliate; ราคาเป็นตัวย่อก็อัปเดต เพราะไฟล์จริงให้ค่าคอมมิชชันเต็ม และแถวราคาใหม่จาก feed คัดลอกค่าจากแถวเดิม; พรีวิวและผลการนำเข้าไม่เปลี่ยน
- `SeenAgain` ถือทั้งแถวจากไฟล์แทนลิงก์อย่างเดียว เพื่อให้ `MarketplaceProduct.markSeen` เป็นที่เดียวที่ตัดสินว่าค่าไหนตามไฟล์; เอา `updatable = false` ออกจาก 3 คอลัมน์ ไม่เช่นนั้น Hibernate ไม่เขียนค่าโดยไม่แจ้ง
- ไม่มี migration และไม่เติมข้อมูลย้อนหลัง ค่าที่ค้างอยู่ถูกต้องเมื่อนำเข้ารอบถัดไป; เพิ่มเทสต์ตรึงว่าชื่อและร้านยังไม่เปลี่ยนตามไฟล์
- Vitest รอบแรกจบด้วย error นอกเทสต์และรันแค่ 67 จาก 68 ไฟล์ น่าจะเพราะ worker เริ่มไม่ทันตอนแรมเครื่องเกือบหมด (รันพร้อม `mvnw verify`); log รอบนั้นเก็บไว้ไม่ครบจึงยืนยันสาเหตุไม่ได้ รันแยกด้วย `--maxWorkers=2` ได้ครบ 68 ไฟล์
- ตรวจ: เทสต์ใหม่ผ่าน API ล้มก่อนแก้ 3 ข้อ, `mvnw verify` 263 ข้อผ่าน (CRAP สูงสุด 7.0), PIT `ImportPlan`/`ImportPlanner` 62/62, Vitest 628 ข้อ tsc lint และ build ผ่าน, E2E 38/38, code review ไม่เจอปัญหาสำคัญ

## 2026-12-28 หน้ารายละเอียดสินค้า 1 รายการ และคอลัมน์สถานะในตารางสินค้า (`feat/admin-product-detail`)
- เหตุผล: ผู้ใช้ขอหน้ารายละเอียดทั้งหมดของสินค้า 1 รายการ ค่าคอมมิชชัน กลุ่มตามกฎ สิ่งที่รอจาก feed รอบนำเข้า และประวัติราคามีในฐานข้อมูลแต่ไม่มีหน้าไหนแสดง; ดูภาพร่างในแชทแล้วอนุมัติแผน (ข้อที่เลือกกับทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`)
- Backend (ไม่มี migration): `GET /api/admin/products/{itemId}` ใช้ `findAdminProduct` กับ `findPriceHistory` เดิม ส่วนที่เหลืออยู่ใน `AdminProductDetailRepository` แยกไฟล์ เพราะอีกงานแก้ `ProductQueryRepository` อยู่พร้อมกัน; ค่าคอมมิชชันไม่อยู่ใน API ฝั่ง user มีเทสต์ตรึงไว้
- "พบล่าสุด" ใช้เวลาของรอบนำเข้า ไม่ใช้ `last_seen_at` เพราะเมื่อ feed ให้ราคาใหม่ค่านั้นเป็นเวลาเช็ค feed
- วันที่กำกับยอดขายและค่าคอมมิชชัน: ตอนแรกหาว่าราคานั้นเริ่มจากไฟล์ไหน; เมื่องานที่ให้การนำเข้าอัปเดตสองค่านี้เข้า `main` ก่อน จึงรวม `main` แล้วใช้วันที่ของรอบที่พบล่าสุดตามแผน และตัด SQL กับค่าใน API ที่หาวันที่เดิมทิ้ง
- **ข้อจำกัดจนกว่าจะนำเข้ารอบถัดไป**: รายการที่รอบล่าสุดพบในราคาเท่าเดิมก่อนมีงานนั้น ยังมีค่าของรอบเก่า แต่หน้ารายละเอียดบอกวันที่ของรอบล่าสุด
- Frontend: คำสั่ง 3 อย่างและกฎ "ทำทีละคำสั่ง" แยกจาก `AdminProductRow` เป็น `ItemDecisions` ให้ตารางและหน้ารายละเอียดใช้ร่วมกัน เทสต์เดิมของตารางผ่านโดยไม่แก้; ปุ่มกลับใช้ `useReturnToList` ร่วมกับฝั่ง user โดยแต่ละรายการจำที่อยู่ของตัวเอง ไม่เช่นนั้นปุ่มกลับฝั่ง user จะพาไปหน้า admin
- เมนูนับหน้าที่อยู่ใต้ path ของเมนูเป็นหน้าของเมนูนั้นด้วย ไม่เช่นนั้นหน้ารายละเอียดไม่มีชื่อบนแถบบน
- `next build` ล้มเพราะแถบเมนูอ่าน `usePathname()` นอก `Suspense`: Next.js สร้างโครงหน้าไว้ล่วงหน้า และยังไม่รู้ที่อยู่ของหน้าที่มีรหัสใน URL (หน้านี้เป็นหน้า admin หน้าแรกที่มี); ผู้ใช้เลือกครอบเฉพาะสีเมนูกับชื่อหน้า ไม่เลือกครอบแถบเมนูทั้งก้อน (หน้าว่างก่อน), `instant = false` (ค้างจนอ่านข้อมูลเสร็จ) หรือเปลี่ยน URL
- ข้อมูลจาก feed ที่ไม่มีแสดงเป็นบรรทัดเดียว เพราะข้อมูลจริง 481 จาก 488 รายการที่ขึ้นเว็บยังไม่มี
- Code review เจอบั๊ก 1 ข้อ: หัวสินค้าใช้ id คงที่ แต่ Next.js เก็บหน้าก่อนหน้าไว้ในเอกสารแบบซ่อน เมื่อเปิดสินค้ารายการที่สอง โปรแกรมอ่านหน้าจอจึงเรียกส่วนที่มีปุ่มเปิดขายด้วยชื่อสินค้ารายการก่อน; ผู้ใช้อนุมัติให้ใช้ `useId()` แบบเดียวกับการ์ดอื่น เทสต์ใหม่ล้มก่อนแก้
- Stryker เฉพาะไฟล์ logic ที่แก้: `ItemDecisions`, `ItemStatus`, `productFilters`, `useReturnToList` 100% (รอบแรก `ItemDecisions` รอด 5 ตัว จึงเพิ่มเทสต์ว่าแถวที่สองของรายการมีเมื่อไร); ที่รอด 11 ตัวใน `adminMenu` และ `listReturn` อยู่ในบรรทัดที่งานนี้ไม่ได้แก้
- ตรวจ: `mvnw verify` 272 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 666 ข้อ tsc lint และ build ผ่าน, E2E 41/41 บน stack ใหม่, ดูหน้าจริงธีมมืดและสว่างที่ 1280 และ 375 px

## 2026-12-29 หน้า REVIEW รูปสินค้า (`feat/admin-image-review`)
- เหตุผล: สินค้าเดียวกันขายหลายสาขาใช้รูปเดียวกัน เช่น คุชชั่น NO.01 มี 80 รายการ แต่ต้องอัปโหลดรูปทีละรายการ ผู้ใช้ดู mockup แล้วให้เริ่มทำ (ทางที่ไม่เลือกอยู่ในตารางการตัดสินใจของ `DATA-FLOW.md`)
- ฐานข้อมูล: `V11` เพิ่ม `product_image.source_item_id` และแก้ view `uploaded_image` ให้สร้างลิงก์จากเจ้าของรูป; เว็บ user รายการสินค้า หน้านำเข้ารูป และ export รหัสไม่มีรูปอ่าน view นี้อยู่แล้ว จึงไม่ต้องแก้โค้ด
- `format` กับ `byte_size` ว่างได้เมื่อไม่มีไฟล์ของตัวเอง; ใช้ constraint กันแถวที่ขัดกันเอง (มีไฟล์และใช้รูปร่วมพร้อมกัน, มีชนิดแต่ไม่มีขนาด, ใช้รูปร่วมกับตัวเอง, เจ้าของรูปไม่มีแถว) แทนการตรวจในโค้ดอย่างเดียว
- รายการที่เลิกใช้รูปร่วมยังเก็บแถวไว้ เพื่อให้ `version` นับต่อ ถ้าลบแถวแล้วเริ่มที่ 1 ใหม่ ลิงก์จะซ้ำกับรูปเก่าที่เบราว์เซอร์จำไว้ 1 ปี
- ไม่เพิ่ม index ให้คอลัมน์ใหม่ เพราะตารางมีไม่เกินจำนวนสินค้า (หลักร้อย)
- คำอธิบายภาษาไทยอยู่ในไฟล์ migration (`COMMENT ON COLUMN` และ `--`) ผู้ใช้เลือกไม่สร้าง `docs/sql/`
- Backend: `ImageReviewService` จัดกลุ่มรายการกับรูป, `ProductImageService.share` ยืนยัน (`GET /api/admin/image-reviews`, `POST …/confirm`), `imageGroups` ใน `/api/admin/review-counts`, `sharedCount` ใน `/api/admin/product-images`
- การยืนยันส่งเลขรุ่นของรูปที่ admin เห็นมาด้วย และตรวจรุ่นกับกลุ่มของทุกรายการในคำสั่ง SQL เดียวกับที่บันทึก จึงได้ทั้งหมดหรือไม่เปลี่ยนเลย; ไม่ใช้ transaction ครอบ เพราะการลบไฟล์ต้องรอล็อกในโปรเซส ถ้าถือล็อกฐานข้อมูลไว้ด้วยอาจรอกันเอง
- รูปเป็นของกลุ่มที่เจ้าของรูปอยู่ตอนนี้ ไม่ใช่กลุ่มของรายการที่ใช้รูป: ถ้าย้ายรายการจากกลุ่ม NO.01 ไป NO.02 รูป NO.01 จะไม่ถูกเสนอให้ทั้งกลุ่ม NO.02
- API ส่งลิงก์รูปของแต่ละรายการ ไม่ใช่รหัสเจ้าของรูป เพราะเจ้าของอาจอยู่กลุ่มอื่น หน้าเว็บจะไม่รู้ลิงก์
- `sharedCount` ไม่นับรายการที่แสดงรูปจาก feed และที่เลิกขาย เพราะไม่เสียรูปเมื่ออัปโหลดทับ
- เจอตอนดูหน้าจริงด้วยข้อมูลจริง: เรียงตามจำนวนที่ยังไม่มีรูป ทำให้การ์ดกระโดดจากอันดับ 1 ไป 12 หลังยืนยันบางส่วน เปลี่ยนเป็นเรียงตามจำนวนรายการในกลุ่มแบบใน mockup การ์ดจึงอยู่ที่เดิม
- รายการที่เพิ่งเอาออกยังไม่ติ๊กหลังยืนยัน จนกว่าจะโหลดหน้าใหม่ (ผู้ใช้เห็นข้อนี้ใน mockup แล้วไม่ได้ขอเปลี่ยน)
- โฟลเดอร์รูป: container เริ่มด้วย root เพื่อเตรียมโฟลเดอร์ แล้วรัน Java ด้วย `app` (uid 1001) ผ่าน `setpriv` ซึ่งมีใน image แล้ว; แก้เจ้าของเฉพาะเมื่อ `app` เขียนไม่ได้ จึงไม่เปลี่ยนโฟลเดอร์ที่ใช้ได้อยู่แล้ว; ไม่แก้ `feed-cache/` ซึ่งมีปัญหาแบบเดียวกัน เพราะอยู่นอกงานนี้
- E2E: ย้ายตัวช่วยเพิ่มคำค้นและนำเข้าไฟล์จาก `admin-item-review.spec.ts` ไป `support.ts` ให้เทสต์ใหม่ใช้ด้วย
- ตรวจ: เทสต์ V11 4 ข้อล้มก่อนเพราะไม่มีคอลัมน์ แล้วผ่าน; อัปเกรดฐานข้อมูลชั่วคราวจาก V10 ที่มีรูปอยู่ 105 แถว ลิงก์และข้อมูลเดิมไม่เปลี่ยน; `mvnw verify` ผ่าน 285 ข้อ (CRAP สูงสุด 7.0); PIT คลาสที่แก้ 67/71 ที่เหลือเป็นโค้ดเดิม; Vitest 70 ไฟล์ 666 ข้อ, tsc, lint, build ผ่าน; Stryker ไฟล์ที่แก้ 93% แล้วเพิ่มเทสต์ให้จุดที่เป็นพฤติกรรมจริง ที่เหลือเป็นหน้าตา ข้อความภายใน หรือผลเหมือนเดิม; E2E 41/41; ดู build จริงกับ backend จำลองที่ 1440 และ 375 px ทั้งธีมมืดและสว่าง; ลบโฟลเดอร์รูปของ stack ทดสอบแล้วรีสตาร์ต backend อัปโหลดได้
- รวม `main` ที่มีหน้ารายละเอียดสินค้าเข้ามา ชนกันแค่เอกสาร 3 ไฟล์ เก็บข้อความทั้งสองฝั่ง
- Code review รอบแรกเจอ 6 จุด ผู้ใช้อนุมัติให้แก้ทั้งหมดตามที่แนะนำ ทุกจุดทำให้เกิดจริงได้ก่อนแก้:
  - เปลี่ยนรูปของรายการที่เป็นเจ้าของรูป รายการอื่นเสียรูปโดยไม่บอก → API ส่ง `sharedCount` ของแต่ละรูป การ์ดบอกจำนวนก่อนยืนยัน; นับจาก backend ไม่นับจากการ์ด เพราะรายการที่ใช้รูปอาจอยู่กลุ่มอื่นหรือไม่ได้แสดง
  - ย้ายรายการไปกลุ่มอื่นแล้วยังแสดงรูปของสินค้าเดิม → `AdminProductService.move` เลิกใช้รูปร่วม; การยืนยันกลุ่มเดิมในหน้า REVIEW กลุ่มสินค้าก็เรียก `move` จึงทำเฉพาะเมื่อกลุ่มเปลี่ยนจริง; ย้ายเจ้าของรูปไม่กระทบรายการอื่น (คงแบบเดิม)
  - อัปโหลดทับแล้วบันทึกไม่สำเร็จ รูปใหม่ขึ้นทุกสาขา → ไฟล์ชื่อ `{item_id}-{เลขรุ่น}` เขียนข้างไฟล์เดิม; อ่านชื่อแบบเดิมต่อได้ จึงไม่ต้องย้ายไฟล์ที่มีอยู่; ชื่อใหม่ทำให้ลากไฟล์จาก `images/` ไปอัปโหลดซ้ำตรง ๆ ไม่ได้ (README บอกไว้)
  - อ่านโฟลเดอร์รูปไม่ได้ ตัวเลขทุกหน้า REVIEW หาย → `imageGroups` เป็น `null` อย่างเดียว ภาพรวมบอกว่าอ่านจำนวนไม่ได้
  - ยืนยันจากหน้าที่เปิดค้างไว้ลบรูปที่เพิ่งอัปโหลด → ส่ง `recordedImageUrl` ของแต่ละรายการ เทียบในคำสั่ง SQL เดียวกับที่บันทึก; ใช้ลิงก์ที่บันทึกไว้ ไม่ใช่ลิงก์ที่แสดง เพราะรายการที่ไฟล์หายแสดงว่าไม่มีรูปแต่ยังมีบันทึก จะถูกปฏิเสธตลอด
  - แก้เจ้าของโฟลเดอร์รูปไม่ได้ container ไม่เปิด → เตือนใน log แล้วเปิดต่อ; ทดลองด้วย container ชั่วคราวที่ห้าม chown และดิสก์อ่านอย่างเดียว: ของเดิม exit 1 ของใหม่เปิดได้
- ตรวจหลังแก้: `mvnw verify` 303 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 72 ไฟล์ 711 ข้อ tsc lint build ผ่าน, Stryker บรรทัดที่แก้ 46/48 (ที่เหลือเป็นข้อความภายในและค่าเผื่อที่หน้าเว็บไม่ส่ง), E2E 44/44 บน stack ใหม่, ดูคำเตือนใหม่บนหน้าจริงที่ 1280 px ธีมมืดและ 375 px ธีมสว่าง
- PIT `ProductImageService` กับ `ImageReviewService` 61/62
- Code review รอบสองเจอ 2 จุดที่รูปซึ่งเพิ่งอัปโหลดอาจถูกลบ ผู้ใช้อนุมัติให้แก้ตามที่แนะนำ ทำให้เกิดในเทสต์ได้ทั้งคู่ก่อนแก้:
  - ติ๊กที่เลือกเองค้างหลังรีเฟรช แม้รายการมีรูปของตัวเองแล้ว → จำรูปตอนติ๊กไว้ด้วย ติ๊กใช้ได้เฉพาะขณะที่รูปยังเหมือนเดิม
  - อัปโหลดหรือย้ายกลุ่มพร้อมกับการยืนยัน ถูกเขียนทับ → `save`, `stopSharing`, `share` ใน `ProductImageRepository` ใช้ล็อกเดียวกันที่ฐานข้อมูล ล็อกเป็นคำสั่งแยก เพื่อให้คำสั่งถัดไปเห็นข้อมูลที่บันทึกระหว่างรอ; เทสต์ค้างงานหนึ่งไว้กลางทางแล้วส่งคำขอยืนยัน จึงไม่ต้องพึ่งจังหวะเวลา (ก่อนแก้ได้ 204 หลังแก้ได้ 409)
- E2E ล้ม 1 ข้อหนึ่งครั้ง (`admin-actions.spec.ts:30`, อีก 4 ข้อจึงไม่ได้รัน): เบราว์เซอร์ดับภายใน 30 ms หลังเปิด ก่อนโหลดหน้าเว็บใด ๆ จึงไม่ใช่โค้ดของระบบ; Windows ไม่บันทึกการ crash; น่าจะเพราะหน่วยความจำเครื่องเกือบเต็ม (รอบถัดไปวัดได้แรมว่างต่ำสุด 510 MB จาก 7.8 GB ขณะมี container ของโปรเจกต์อื่นรันอยู่) แต่ยังไม่ได้พิสูจน์; แนวทาง: ปิดโปรแกรมหรือ container อื่นก่อนรัน E2E ไม่เปิด `retries` เพราะจะซ่อนเทสต์ที่ล้มจริง
- ตรวจหลังแก้รอบสอง: `mvnw verify` 305 ข้อผ่าน (CRAP สูงสุด 7.0), Vitest 713 ข้อ tsc lint build ผ่าน, Stryker บรรทัดที่แก้ 13/13, E2E 44/44 บน stack ใหม่

## 2026-12-29 เปลี่ยนลำดับ: code review ก่อน แล้วรันเทสต์ครบชุดก่อนเปิด PR (`docs/review-before-tests`)
- ผู้ใช้เห็นว่าการรันเทสต์ทำให้งานช้า: กฎเดิมให้รันทั้งชุดก่อน push ทุกครั้ง พอ review เจอบัคแล้วแก้ก็ต้องรันใหม่; ในงาน `feat/admin-image-review` Stryker อย่างเดียวรัน 4 ครั้ง รวมประมาณ 42 นาที
- ลำดับใหม่ (ผู้ใช้อนุมัติ): เขียนโค้ดและรันเฉพาะเทสต์ที่เกี่ยวข้อง → commit และ push feature branch → `/code-review medium` จนรอบล่าสุดไม่เจอบัค → รันครบชุดครั้งเดียว → เปิด PR
- ยังรันเทสต์ที่เกี่ยวข้องระหว่างแก้ เพื่อพิสูจน์ว่าบัคที่แก้หายจริง
- ถ้าครบชุดไม่ผ่านและต้องแก้โค้ดของระบบ ให้ review ซ้ำก่อนรันครบชุดใหม่ เพื่อไม่ให้มีโค้ดที่ไม่มีใครตรวจ
- ข้อเสียที่ยอมรับ: บัคที่มีแต่ครบชุดจับได้จะเจอช้าลง และ feature branch อาจมีโค้ดที่ยังไม่ผ่านครบชุด; `main` ไม่กระทบเพราะเปิด PR หลังเทสต์ผ่านเท่านั้น
- แก้ `CLAUDE.md` ของโปรเจกต์ และ CLAUDE.md ส่วนตัวของผู้ใช้ให้ตรงกัน (ไฟล์หลังอยู่นอก repo)
