# Flow ของทั้งระบบ

เอกสารนี้อธิบายว่าแต่ละส่วนของระบบเรียกกันอย่างไร อ้างอิงจากโค้ด ณ 2026-12-29 (migration ถึง V11)
ที่มาของข้อมูลและกฎการตัดสินใจอยู่ใน [DATA-FLOW.md](DATA-FLOW.md) · ศัพท์อยู่ใน [GLOSSARY.md](GLOSSARY.md) · กฎนำเข้าอยู่ใน [README.md](../README.md#กฎการนำเข้า-สรุป)

## สารบัญ

1. [ภาพรวม](#1-ภาพรวม)
2. [ฝั่ง user](#2-ฝั่ง-user)
3. [ล็อกอินฝั่ง admin](#3-ล็อกอินฝั่ง-admin)
4. [นำเข้าไฟล์ CSV](#4-นำเข้าไฟล์-csv)
5. [ไฟล์ feed](#5-ไฟล์-feed)
6. [REVIEW](#6-review) (กลุ่มสินค้า และกลุ่มตามกฎ)
7. [จัดการสินค้ารายตัว](#7-จัดการสินค้ารายตัว)
8. [รูปสินค้า](#8-รูปสินค้า)
9. [สถานะสินค้าและเงื่อนไขขึ้นเว็บ](#9-สถานะสินค้าและเงื่อนไขขึ้นเว็บ)
10. [หน้าเว็บ ↔ API ↔ ตาราง](#10-หน้าเว็บ--api--ตาราง)

## 1. ภาพรวม

```mermaid
flowchart LR
    user([ผู้ใช้]) --> next
    admin([admin]) --> next
    subgraph app[ระบบ]
        next["Next.js<br/>หน้าเว็บ + Server Actions"]
        api["Spring Boot<br/>/api/**"]
        db[("PostgreSQL")]
        img[/"โฟลเดอร์รูป<br/>images/"/]
        feed[/"ไฟล์ feed<br/>feed-cache/"/]
    end
    next -->|HTTP| api
    api --> db
    api <--> img
    api <--> feed
    api -->|โหลดเมื่อ admin กด| shopee[("feed ของ Shopee<br/>FEED_URL")]
    user -->|ลิงก์ affiliate| shop["หน้าร้านบน Shopee"]
```

- เบราว์เซอร์ไม่เรียก backend ตรง Next.js เรียกแทนจากฝั่งเซิร์ฟเวอร์ (`BACKEND_URL`) และไม่ cache คำตอบ เพราะราคาต้องเป็นค่าปัจจุบัน
- ระบบติดต่อ Shopee เองจุดเดียว คือการโหลดไฟล์ feed ที่ admin กด ไม่มีงานตั้งเวลาไปโหลด
- ข้อยกเว้นที่เบราว์เซอร์ติดต่อ Shopee ได้: คลิกลิงก์ร้าน และรูปที่ URL มาจาก feed

## 2. ฝั่ง user

```mermaid
sequenceDiagram
    actor U as ผู้ใช้
    participant N as Next.js
    participant A as Spring Boot
    participant D as PostgreSQL

    U->>N: เปิด / (ค้นหา, หมวด, แบรนด์, ข้อเสนอขั้นต่ำ, การเรียง, หน้า)
    N->>A: GET /api/categories
    N->>A: GET /api/product-types
    A->>D: อ่าน view public_product
    D-->>A: กลุ่มที่มีรายการแสดงได้
    A-->>N: JSON (หน้าละ 24 กลุ่ม)
    N-->>U: การ์ดกลุ่มสินค้า
    U->>N: เปิด /types/{code}
    N->>A: GET /api/product-types/{code}
    A->>D: อ่าน view public_product
    A-->>N: ข้อเสนอของแต่ละร้าน หรือ 404
    N-->>U: หน้าเปรียบเทียบราคา
    U->>U: คลิกลิงก์ไปร้านบน Shopee
```

- ตัวกรองอยู่ใน URL
- `GET /api/products` และ `GET /api/products/{itemId}` มีให้ใช้ แต่หน้าเว็บปัจจุบันไม่ได้เรียก

## 3. ล็อกอินฝั่ง admin

ใช้ HTTP Basic ด้วย `ADMIN_USERNAME` / `ADMIN_PASSWORD` ชุดเดียวกันทั้ง Next.js และ backend ไม่มี session หรือ cookie

```mermaid
sequenceDiagram
    actor B as admin (เบราว์เซอร์)
    participant P as proxy.ts
    participant S as หน้า / Server Action
    participant A as Spring Boot

    B->>P: ขอ /admin/**
    alt ไม่มีหรือรหัสผิด
        P-->>B: 401 + ขอให้ล็อกอิน
    else ถูกต้อง
        P->>S: ส่งต่อ
        S->>S: requireAdmin() ตรวจซ้ำ
        S->>A: /api/admin/** พร้อม Authorization
        A->>A: Spring Security ตรวจอีกชั้น
        A-->>S: ผลลัพธ์
        S-->>B: หน้าเว็บ
    end
```

## 4. นำเข้าไฟล์ CSV

หน้า `/admin/import` พรีวิวกับนำเข้าใช้โค้ดวางแผนตัวเดียวกัน (`ImportPlanner`) พรีวิวจึงตรงกับผลจริง ถ้าข้อมูลในระบบไม่เปลี่ยนระหว่างนั้น

```mermaid
flowchart TD
    A["วางหรือเลือกไฟล์ CSV + เลือกคำค้น"] --> A2{"หน้าเว็บตรวจ:<br/>ไฟล์เดียว, .csv, ≤ 5 MB?"}
    A2 -- ไม่ --> A3[บอกเหตุผล ไม่ส่งไฟล์<br/>ไฟล์และพรีวิวเดิมยังอยู่]
    A2 -- ใช่ --> B["POST /api/admin/imports/preview"]
    B --> C{ไฟล์ถูกต้อง?}
    C -- ไม่ --> E[แสดงข้อผิดพลาด ไม่เขียนอะไร]
    C -- ใช่ --> F["พรีวิว: สินค้าใหม่, ราคาเปลี่ยน,<br/>หายจากรอบนี้, ต้อง REVIEW, ถูกข้าม"]
    F --> G{admin ตัดสินใจ}
    G -- ยกเลิก --> H[จบ ไม่เขียนอะไร]
    G -- นำเข้า --> I["POST /api/admin/imports"]
    I --> J["ใน transaction เดียว: อ่านไฟล์ → ล็อก → โหลดสถานะ → วางแผน"]
    J --> K[บันทึก import_batch]
    K --> L["สร้างกลุ่มใหม่ → ปิดเวอร์ชันราคาเก่า → ใส่เวอร์ชันใหม่"]
    L --> M["อัปเดตรายการที่พบอีก<br/>และซ่อนรายการที่หายไป"]
    M --> N["จดว่าแต่ละรายการรออะไรจาก feed (feed_need)"]
```

- วางไฟล์ได้ทั้งหน้า (`useFileDrop`) ระหว่างพรีวิว นำเข้า หรือเพิ่มคำค้นจะไม่รับไฟล์ใหม่
- ไฟล์ใหม่เริ่มพรีวิวเองเมื่อเลือกคำค้นไว้แล้ว ถ้าเลือกหรือเปลี่ยนคำค้นทีหลังต้องกด "ดูพรีวิว"; นำเข้าสำเร็จแล้วหน้าเว็บล้างคำค้น
- เพดาน 5 MB (`MAX_CSV_BYTES`) ต้องต่ำกว่า `bodySizeLimit` 6 MB ของ Next.js ซึ่งปฏิเสธก่อนถึงเพดาน 10 MB ของ backend
- คำค้นต้องมีในระบบ เพิ่มคำค้นใหม่ได้จากหน้าเดียวกัน (`POST /api/admin/keywords`)
- สินค้าที่อยู่กับคำค้นอื่นแล้วจะถูกข้าม ถ้าถูกข้ามทุกแถว ระบบปฏิเสธทั้งไฟล์
- รายการที่พบอีกโดยราคาไม่เปลี่ยน (หรือเป็นตัวย่อ) ใช้แถวเดิม และรับลิงก์ affiliate ยอดขาย และค่าคอมมิชชันจากไฟล์ (`MarketplaceProduct.markSeen`) ป้าย "ขายดีที่สุด" จึงเปลี่ยนได้หลังนำเข้า
- การนำเข้าไม่เรียก Shopee แค่จดว่ารายการไหนรอข้อมูลจาก feed

## 5. ไฟล์ feed

โหลด เช็ค และลบไฟล์ได้ทั้งที่ `/admin/feed` และ `/admin` (แผงเดียวกัน `FeedPanel`) งานโหลดและเช็คทำเบื้องหลัง API ตอบ `202` ทันที และรันได้ครั้งละงานเดียว เริ่มจากหน้าไหน อีกหน้าก็ขึ้นว่ากำลังทำ

ประวัติทั้งหมดอยู่ที่ `/admin/feed` แยกเป็นการเช็คและการโหลด หน้าละ 25/50/75/100 เปิดที่งานซึ่งเริ่มล่าสุดก่อน (`GET /api/admin/feed/checks`, `GET /api/admin/feed/loads`) ส่วน `/admin` แสดงการเช็ค 5 ครั้งล่าสุด

```mermaid
sequenceDiagram
    actor B as admin
    participant A as AdminFeedController
    participant J as FeedJobs
    participant R as FeedRunner (เธรดเบื้องหลัง)
    participant F as feed-cache/
    participant S as Shopee
    participant D as PostgreSQL

    B->>A: POST /api/admin/feed/file (โหลดไฟล์)
    A->>J: startLoad (ล็อก, ตรวจว่าเริ่มได้)
    J->>F: ลบไฟล์ที่หมดอายุ
    J->>D: feed_file = RUNNING
    A-->>B: 202
    R->>S: ขอไฟล์ 1 ครั้ง
    S-->>R: ไฟล์ / 429 / error
    R->>F: เก็บไฟล์เมื่อครบและเป็น feed จริง
    R->>D: DONE / RATE_LIMITED / FAILED

    B->>A: POST /api/admin/feed/checks (เช็คข้อมูล)
    A->>J: startCheck
    J->>D: เลือกรายการที่ยังรอ, feed_sync_run = RUNNING
    A-->>B: 202
    R->>F: อ่านไฟล์ หาเฉพาะ itemId ที่รอ
    R->>D: FeedApplier เขียนผลใน transaction สั้น ๆ
    R->>D: DONE / INCOMPLETE / FAILED
    B->>A: GET /api/admin/feed (หน้าเว็บรีเฟรชเป็นระยะ)
```

**ปุ่มกดได้เมื่อไร** กฎอยู่ใน `FeedState` ที่เดียว ใช้ทั้งปฏิเสธคำขอและปิดปุ่ม

| งาน | กดไม่ได้เมื่อ |
|---|---|
| โหลดไฟล์ | มีงานรันอยู่ · ไม่ได้ตั้ง `FEED_URL` · ไฟล์เดิมยังไม่หมดอายุ · Shopee สั่งให้รอ (429) |
| เช็คข้อมูล | มีงานรันอยู่ · ไม่มีไฟล์ · ไม่มีรายการรอ · รายการที่รอเช็คกับไฟล์นี้หมดแล้ว |
| ลบไฟล์ | มีงานรันอยู่ · ไม่มีไฟล์ |

**ผลจากการเช็คข้อมูล**

- feed ต้องตรงทั้ง `itemId` และ `shopId`
- อัปเดตประเภทร้าน รูป stock คะแนน และราคาเต็มเสมอ
- ใช้ราคาจาก feed เฉพาะรายการที่ไฟล์นำเข้าไม่มีราคาที่ใช้ได้ (เติมราคา หรือสร้างเวอร์ชันราคาใหม่) ราคาที่มาจากไฟล์ไม่ถูกทับ
- ถ้าอ่านไฟล์จบแล้วยังไม่ได้สิ่งที่รอ จะจดไว้ว่าไฟล์นี้เช็คแล้ว (`feed_missed_file_id`)

**งานเก็บกวาด** (`FeedHousekeeping`) ตอนเปิดระบบจะปิดงานที่ค้างเป็น `RUNNING` ให้เป็นล้มเหลว จากนั้นลบไฟล์ที่หมดอายุ (ค่าเริ่ม 6 ชม.) หรือค้างไว้ และทำซ้ำทุก 5 นาทีเมื่อไม่มีงานรัน

## 6. REVIEW

รายการใหม่ที่รอ admin ตัดสินอยู่หน้าเดียวเท่านั้น: มีกลุ่มตามกฎ → REVIEW กลุ่มตามกฎ, ไม่มี → REVIEW กลุ่มสินค้า จำนวนที่รอของทั้งสองหน้า และของ [REVIEW รูปสินค้า](#review-รูปสินค้า) อยู่หลังชื่อเมนู (`GET /api/admin/review-counts` นับอย่างเดียว เพราะเมนูเรียกทุกหน้า) เมนูไม่รอตัวเลขนี้ และถ้าอ่านไม่ได้จะไม่แสดงเลข; ถ้าอ่านโฟลเดอร์รูปไม่ได้ `imageGroups` เป็น `null` และหายเฉพาะเลขของ REVIEW รูปสินค้า

### REVIEW กลุ่มสินค้า

หน้า `/admin/item-review` สำหรับรายการใหม่ที่ไฟล์จัดไว้กับสมาชิกเดิมจาก 2 กลุ่มขึ้นไป ตัวนำเข้าเลือกกลุ่มที่มีสมาชิกมากที่สุดให้แล้วรอ admin ยืนยัน

```mermaid
flowchart TD
    A["GET /api/admin/item-reviews"] --> B["รายการ REVIEW ที่ไม่มีกลุ่มตามกฎ<br/>พร้อมกลุ่มที่ระบบเลือก และกลุ่มชื่อคล้ายที่มีสินค้าบนเว็บ"]
    B --> C{กลุ่มที่ระบบเลือกถูกไหม?}
    C -- ถูก --> D["POST /api/admin/item-reviews/{itemId}/confirm"]
    C -- ไม่ถูก --> E["เลือกกลุ่มชื่อคล้าย หรือพิมพ์รหัสกลุ่ม"]
    E --> D
    D --> F[ล็อกเดียวกับการนำเข้า]
    F --> G["ย้ายกลุ่ม (ถ้าเปลี่ยน) และผ่าน REVIEW ใน transaction เดียว"]
    G --> H["มีราคา → OK ขึ้นเว็บ<br/>ไม่มีราคา → PRICE_PENDING รอ feed"]
```

- ไม่มีกลุ่มชื่อคล้ายเลย (เช่น คำค้นมีไม่กี่กลุ่มและทุกกลุ่มใช้คำเดียวกัน) → แสดงกลุ่มตามชื่ออื่นที่มีสินค้าบนเว็บทั้งหมดในคำค้นนั้น เรียงแบบเดียวกัน
- กลุ่มชื่อคล้ายเรียงจากชื่อที่ใกล้ชื่อสินค้าที่สุด (นับเลขเฉดและขนาดด้วย) แสดง 5 กลุ่มแรก กดดูที่เหลือได้
- ระบบไม่ได้เก็บว่าไฟล์จัดรายการไว้กับกลุ่มไหนบ้าง กลุ่มให้เลือกจึงมาจากชื่อที่คล้ายกัน ถ้าไม่มีกลุ่มที่ถูกให้พิมพ์รหัสกลุ่มเอง
- รหัสผิด ข้ามคำค้น เป็นกลุ่มตามกฎ หรือรายการไม่ได้รอตรวจแล้ว: ปฏิเสธและไม่เปลี่ยนอะไรเลย

### REVIEW กลุ่มตามกฎ

หน้า `/admin/rule-groups`

```mermaid
flowchart TD
    A["GET /api/admin/rule-groups"] --> B["กลุ่มตามกฎที่มีรายการ REVIEW<br/>หรือกระจายอยู่ 2 กลุ่มตามชื่อขึ้นไปและยังไม่ยืนยัน"]
    B --> C{"สมาชิกอยู่ในกลุ่มตามชื่อกี่กลุ่ม?"}
    C -- กลุ่มเดียว --> N["เลือกชื่อที่แสดงบนเว็บ<br/>ชื่อกลุ่มตามกฎ (= รวม) หรือชื่อกลุ่มตามชื่อ (= ไม่รวม)"]
    C -- 2 กลุ่มขึ้นไป --> T["ติ๊กกลุ่มที่จะรวม<br/>(ติ๊กไว้ทุกกลุ่ม)"]
    N --> W{"จะมี 2 กลุ่มขึ้นไปรวมเป็นกลุ่มเดียว?<br/>(นับกลุ่มที่เคยรวมไว้แล้ว)"}
    T --> W
    W -- ใช่ --> Q[ถามซ้ำพร้อมชื่อกลุ่ม เพราะยกเลิกไม่ได้]
    W -- ไม่ --> D["POST /api/admin/rule-groups/{code}/confirm"]
    Q -- รวมเลย --> D
    D --> E[ล็อกเดียวกับการนำเข้า]
    E --> F["กลุ่มตามชื่อที่ติ๊ก รวมเข้ากลุ่มตามกฎทั้งกลุ่ม"]
    F --> G[รายการ REVIEW ของกลุ่มตามกฎผ่าน]
    G --> H["บันทึกว่ายืนยันแล้ว<br/>(เปิดใหม่เมื่อมีสินค้าใหม่เข้ากลุ่มจากการนำเข้า)"]
```

หนึ่งการ์ดต่อหนึ่งกลุ่มตามกฎ ใช้ตัดสินได้จบในหน้าเดียว:

- **บนเว็บหลังยืนยัน** บอกชื่อ จำนวน และช่วงราคาของกลุ่มที่เว็บจะแสดงตามที่เลือกอยู่ นับสินค้าทั้งกลุ่ม รวมสินค้าที่ไม่ได้อยู่ในการ์ด
- **กลุ่มชื่อคล้าย** ที่มีสินค้าบนเว็บแล้ว ย้ายสินค้าที่รอตรวจไปได้ด้วย `POST /api/admin/products/{itemId}/move` สินค้ายังรอตรวจจนกว่าจะยืนยัน
- **สวิตช์เปิดขาย** ปิดขายสินค้าที่ไม่ต้องการให้ขึ้นเว็บ (`POST /api/admin/products/{itemId}/deactivate`) เปิดกลับที่หน้า `/admin/products`

## 7. จัดการสินค้ารายตัว

หน้า `/admin/products` เป็นตารางทุกรายการ กดรหัสสินค้าเพื่อเปิด `/admin/products/{itemId}` ซึ่งแสดงข้อมูลทั้งหมดของรายการนั้น คำสั่งด้านล่างใช้ได้ทั้งสองหน้า

| การกระทำ | API | ผล |
|---|---|---|
| ตรวจ REVIEW แล้ว | `POST /api/admin/products/{itemId}/resolve` | มีราคา → `OK` · ไม่มีราคา → `PRICE_PENDING` |
| ย้ายกลุ่ม | `POST /api/admin/products/{itemId}/move` | ย้ายทุกเวอร์ชันราคา เฉพาะกลุ่มตามชื่อในคำค้นเดียวกัน |
| ปิดขาย | `POST /api/admin/products/{itemId}/deactivate` | `active_flag = N` เหตุผล `DISCONTINUED` |
| เปิดขายอีกครั้ง | `POST /api/admin/products/{itemId}/reactivate` | กลับมาพร้อมราคาและสถานะเดิม (`REVIEW` ถือว่าตรวจแล้ว) · ถ้าไม่อยู่ในรอบนำเข้าล่าสุด → `NOT_IN_LATEST` |

- **คอลัมน์สถานะ:** รายการที่ user ไม่เห็นมีคำว่า "ไม่ขึ้นเว็บ" แยกจากป้ายสถานะซึ่งเป็นสาเหตุ (เช่น "ไม่อยู่ในรอบล่าสุด") อ่านจาก `onUserSite` ที่ backend ตัดสินด้วย view `public_product` ไม่ได้คิดจากสถานะ
- **หน้ารายละเอียด** (`GET /api/admin/products/{itemId}`): ราคา ยอดขาย ค่าคอมมิชชัน, ร้านและลิงก์, กลุ่มตามชื่อ/ตามกฎ/ที่แสดงบนเว็บ, ข้อมูลจาก feed และสิ่งที่ยังรอ, รอบนำเข้าล่าสุดและรอบแรกที่พบ, ประวัติราคา (ล่าสุดอยู่บน) ค่าคอมมิชชันมีเฉพาะ API นี้ ฝั่ง user ไม่มี
- ยอดขายและค่าคอมมิชชันเปลี่ยนทุกครั้งที่นำเข้าแล้วพบรายการนี้ หน้ารายละเอียดจึงบอกวันที่ของรอบที่พบล่าสุดกำกับ (ค่าที่ไฟล์รอบนั้นไม่ให้เป็นค่าเดิมจากรอบก่อน)

หน้า `/admin/types` ดูกลุ่มทั้งหมดได้อย่างเดียว (`GET /api/admin/product-types`)

## 8. รูปสินค้า

```mermaid
flowchart LR
    A["/admin/image-export<br/>GET /api/admin/missing-images"] --> B[คัดลอกหรือดาวน์โหลด JSON<br/>ของรหัสที่ไม่มีรูป]
    B --> C["เตรียมรูปนอกระบบ<br/>ตั้งชื่อไฟล์ = itemId"]
    C --> D["/admin/images<br/>วางหรือเลือกรูปหรือทั้งโฟลเดอร์"]
    D --> S["เบราว์เซอร์อ่านทุกโฟลเดอร์ย่อย<br/>ข้ามไฟล์ที่ไม่ใช่รูป ไม่เกิน 500 รูป"]
    S --> E["GET /api/admin/product-images<br/>ตรวจว่ารหัสมีจริง"]
    E --> H["admin แก้รหัสที่ไม่พบ<br/>และเลือกรูปเดียวเมื่อรหัสซ้ำ"]
    H --> F["PUT /api/admin/product-images/{itemId}"]
    F --> G["ตรวจชนิดจากเนื้อไฟล์และขนาด ≤ 5MB<br/>เขียนดิสก์ก่อน แล้วบันทึก product_image"]
```

- เบราว์เซอร์ส่งทีละรูปตามลำดับ (`uploadImageAction`) กดหยุดได้ รูปที่กำลังส่งจะเสร็จก่อน แล้วกดนำเข้าต่อหรือลองรูปที่ไม่สำเร็จใหม่ได้
- ระหว่างอ่านโฟลเดอร์หรือนำเข้า หน้าเว็บไม่รับรูปใหม่และแก้รายการไม่ได้
- ถ้าระบบไม่ตอบตอนตรวจรหัส รูปขึ้น "ตรวจรหัสไม่ได้" และกดตรวจอีกครั้งได้ ไม่นับเป็น "ไม่พบรหัส"

### REVIEW รูปสินค้า

หน้า `/admin/image-review` ให้สาขาอื่นที่ขายสินค้าเดียวกันใช้รูปที่อัปโหลดไว้ โดยไม่ต้องอัปโหลดซ้ำ

```mermaid
flowchart TD
    A["GET /api/admin/image-reviews"] --> B["กลุ่มที่มีรูปอัปโหลดอย่างน้อย 1 รูป<br/>(กลุ่มตามชื่อ + กลุ่มตามกฎเดียวกัน)"]
    B --> C["ติ๊กไว้ให้ทุกรายการที่ยังไม่มีรูป<br/>admin เลือกรูป และเอารายการออกได้"]
    C --> D["POST /api/admin/image-reviews/confirm<br/>รหัสเจ้าของรูป + เลขรุ่นที่เห็น<br/>+ รายการที่ติ๊กและรูปที่มีตอนเห็น"]
    D --> E{"ไฟล์ยังอยู่ รูปยังเป็นรุ่นเดิม<br/>ทุกรายการอยู่กลุ่มเดียวกับรูป<br/>และยังมีรูปเหมือนตอนเห็น?"}
    E -- ไม่ --> X["409 ไม่เปลี่ยนอะไรเลย"]
    E -- ใช่ --> F["บันทึกว่าใช้รูปของรายการไหน ในคำสั่งเดียว"]
    F --> G["ลบไฟล์เดิมของรายการที่เปลี่ยนมาใช้รูปร่วม"]
    R["อัปโหลดรูปใหม่ให้เจ้าของรูป"] --> S["รายการที่ใช้รูปเดิมกลับไปรอ REVIEW"]
    M["ย้ายรายการที่ใช้รูปร่วมไปกลุ่มอื่น"] --> N["รายการนั้นเลิกใช้รูปร่วม"]
    S --> A
    N --> A
```

- ล็อกของเจ้าของรูปใช้ร่วมกับการอัปโหลด รูปจึงไม่เปลี่ยนระหว่างยืนยัน; การบันทึกรูป ย้ายกลุ่ม และยืนยัน ใช้ล็อกเดียวกันที่ฐานข้อมูล (`ProductImageRepository`) จนจบ transaction จึงเห็นผลของกันและกันเสมอ; ห้ามรอล็อกของไฟล์ในโปรเซสขณะถือล็อกที่ฐานข้อมูล จะรอกันเองจนค้าง; ลบไฟล์เดิมทีละรายการใต้ล็อกของรายการนั้น และลบเฉพาะเมื่อยังใช้รูปร่วมอยู่
- กดยืนยันซ้ำได้ผลเดิม (รายการที่ใช้รูปนั้นอยู่แล้วไม่นับว่าเปลี่ยน); ถ้าระบบล้มหลังบันทึกแต่ก่อนลบไฟล์ เหลือแค่ไฟล์ที่ไม่มีใครใช้ ซึ่งการอัปโหลดครั้งถัดไปของรายการนั้นเก็บกวาดให้

การแสดงรูปบนเว็บ:

- ถ้ามีรูปจาก feed ใช้รูปนั้น ไม่มีจึงใช้รูปที่อัปโหลด (ของรายการนั้นเอง หรือของรายการที่ใช้รูปร่วม)
- รูปที่อัปโหลดเสิร์ฟผ่าน `/product-images/{itemId}?v=N` ของ Next.js ซึ่งดึงจาก `GET /api/product-images/{itemId}` (รหัสของเจ้าของรูป) เลขรุ่น `v` เปลี่ยนเมื่ออัปโหลดใหม่ จึง cache ได้นาน

## 9. สถานะสินค้าและเงื่อนไขขึ้นเว็บ

**ขึ้นเว็บ user เมื่อ `active_flag = 'Y'` และ `status = 'OK'`** กฎนี้อยู่ใน view `public_product` ที่เดียว สต็อกจาก feed ไม่เปลี่ยนสถานะ

สถานะตอนนำเข้า ตรวจตามลำดับนี้:

```mermaid
flowchart TD
    A[รายการในไฟล์] --> B{ชื่อร้านมี test?}
    B -- ใช่ --> T[TEST]
    B -- ไม่ --> C{ชื่อสินค้ามี 'สินค้าหมด'?}
    C -- ใช่ --> O[OUT_OF_STOCK]
    C -- ไม่ --> D{"ต้องตรวจ หรือค้าง REVIEW อยู่?"}
    D -- ใช่ --> R[REVIEW]
    D -- ไม่ --> E{มีราคา?}
    E -- มี --> K[OK]
    E -- ไม่มี --> P[PRICE_PENDING]
```

การเปลี่ยนสถานะหลังนำเข้า:

```mermaid
stateDiagram-v2
    REVIEW --> OK: admin ตรวจ / ยืนยันกลุ่มตามกฎ (มีราคา)
    REVIEW --> PRICE_PENDING: admin ตรวจ / ยืนยันกลุ่มตามกฎ (ไม่มีราคา)
    PRICE_PENDING --> OK: feed ให้ราคา
    REVIEW --> REVIEW: feed ให้ราคา หรือพบในไฟล์นำเข้าอีก
    OK --> NOT_IN_LATEST: ไม่อยู่ในไฟล์รอบล่าสุด
    NOT_IN_LATEST --> OK: กลับมาในไฟล์ (มีราคา)
    OK --> DISCONTINUED: admin ปิดขาย
    DISCONTINUED --> OK: admin เปิดขาย หรือพบในไฟล์นำเข้าอีก
    DISCONTINUED --> NOT_IN_LATEST: admin เปิดขาย แต่ไม่อยู่ในไฟล์รอบล่าสุด
```

แผนภาพแสดงเส้นทางหลัก รายการสถานะอื่นก็กลายเป็น `NOT_IN_LATEST` หรือถูกปิดขายได้เช่นกัน และเมื่อกลับมาจะได้สถานะตามผังด้านบน

`DISCONTINUED` ไม่ใช่ค่าใน `status` แต่เป็นแถวที่ `active_flag = 'N'` หน้า admin แสดงเป็นสถานะให้อ่านง่าย

**สถานะของกลุ่ม** (หน้า `/admin/types`): `MERGED` = รวมเข้ากลุ่มตามกฎแล้ว · `ON_SITE` = มีรายการขึ้นเว็บ · `HIDDEN` = ไม่มี

## 10. หน้าเว็บ ↔ API ↔ ตาราง

| หน้า | API | service | ตารางหลัก |
|---|---|---|---|
| `/` | `/api/categories`, `/api/product-types` | `KeywordService`, `ProductQueryService` | view `public_product`, `search_keyword`, `shop_category` |
| `/types/{code}` | `/api/product-types/{code}` | `ProductQueryService` | view `public_product` |
| ทุกหน้า admin (จำนวนในเมนู) | `/api/admin/review-counts` | `ItemReviewService`, `ImageReviewService` | `marketplace_product`, `product_type`, `product_image` + โฟลเดอร์รูป |
| `/admin` | `/api/admin/feed`, `/api/admin/review-counts`, `/api/admin/products/status-counts`, `/api/admin/product-types/status-counts`, `/api/admin/missing-images`, `/api/admin/imports/latest`, `/api/admin/keywords` | `FeedJobs`, `ItemReviewService`, `AdminProductService`, `ProductImageService`, `ImportService`, `KeywordService` | `feed_file`, `feed_sync_run`, `marketplace_product`, `product_type`, `product_image`, `import_batch`, `search_keyword` |
| `/admin/feed` | `/api/admin/feed/**` | `FeedJobs` | `feed_file`, `feed_sync_run`, `marketplace_product` |
| `/admin/item-review` | `/api/admin/item-reviews/**` | `ItemReviewService` | `marketplace_product`, `product_type`, `product_image` |
| `/admin/products` | `/api/admin/products/**` | `AdminProductService` | `marketplace_product`, `product_type` |
| `/admin/products/{itemId}` | `/api/admin/products/{itemId}` | `AdminProductService` | `marketplace_product`, `product_type`, `search_keyword`, `import_batch`, `feed_file` |
| `/admin/types` | `/api/admin/product-types/**` | `AdminProductService` | `product_type`, `marketplace_product` |
| `/admin/rule-groups` | `/api/admin/rule-groups/**` | `RuleGroupReviewService` | `product_type`, `marketplace_product` |
| `/admin/import` | `/api/admin/imports/**`, `/api/admin/keywords` | `ImportService`, `KeywordService` | `import_batch`, `product_type`, `marketplace_product`, `search_keyword` |
| `/admin/images` | `/api/admin/product-images/**` | `ProductImageService` | `product_image` + โฟลเดอร์รูป |
| `/admin/image-review` | `/api/admin/image-reviews/**` | `ImageReviewService`, `ProductImageService` | `product_image`, `marketplace_product`, `product_type` + โฟลเดอร์รูป |
| `/admin/image-export` | `/api/admin/missing-images` | `ProductImageService` | `marketplace_product`, `product_image` |
