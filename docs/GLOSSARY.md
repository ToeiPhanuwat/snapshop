# Glossary

| คำ | ความหมาย | ในโค้ด |
|---|---|---|
| รายการ (item) | สินค้าหนึ่งชิ้นของร้านหนึ่งบน Shopee ระบุด้วยรหัสสินค้า | `item_id` |
| เวอร์ชันราคา | หนึ่งแถวใน `marketplace_product`; ราคาเปลี่ยนจะได้แถวใหม่ | `marketplace_product` |
| แถวปัจจุบัน | เวอร์ชันราคาล่าสุดของรายการ (มีได้ 1 แถวต่อรายการ) | `active_flag = 'Y'` |
| ประวัติราคา | เวอร์ชันราคาเก่า | `active_flag = 'N'`, `deactivation_reason = PRICE_CHANGED` |
| เลิกขาย | admin ปิดสวิตช์ "เปิดขาย" ของรายการ หายจากเว็บ user แต่ยังอยู่ในหน้าสินค้าของ admin | แถวล่าสุดของรายการมี `active_flag = 'N'`, `deactivation_reason = DISCONTINUED`; `AdminProductStatus.DISCONTINUED` |
| กลับมาขาย | (1) admin เปิดสวิตช์: แถวเดิม ราคาเดิม ถ้าไม่อยู่ในการนำเข้าล่าสุดของคำค้นจะเป็น `NOT_IN_LATEST` และยังไม่ขึ้นเว็บ; ถ้าเดิมรอตรวจถือว่าตรวจแล้ว สถานะอื่นคงเดิม (2) พบในไฟล์นำเข้ารอบถัดไป: แถวใหม่ ราคาใหม่ ไม่ต้องรอตรวจ | `MarketplaceProduct.reactivate`, `ImportPlanner` |
| กลุ่ม | รายการสินค้าชนิดเดียวกันจากหลายร้าน ใช้เปรียบเทียบราคา มี 2 ชนิด: กลุ่มตามชื่อและกลุ่มตามกฎ | `product_type` |
| กลุ่มตามชื่อ | (เดิมเรียก กลุ่ม E) กลุ่มตามชื่ออังกฤษตรงกัน ทุกรายการมีหนึ่งกลุ่ม | `product_type.kind = NAME`, `marketplace_product.product_type_id` |
| กลุ่มตามกฎ | (เดิมเรียก กลุ่ม R) กลุ่มตามกฎคำระบุสูตร บางรายการมี; รายการใหม่ในกลุ่มตามกฎที่กลุ่มตามชื่อมีรายการเดียวต้องผ่าน REVIEW ก่อนขึ้นเว็บ | `product_type.kind = RULE`, `marketplace_product.rule_type_id` |
| ผ่านอัตโนมัติ | รายการใหม่ในกลุ่มตามกฎที่กลุ่มตามชื่อของมันในไฟล์มี ≥ 2 แถว นับแถวที่ถูกข้ามด้วย (หลายแถวใช้ชื่อเดียวกัน จึงยืนยันชนิดสินค้าได้เอง) จึงไม่ต้อง REVIEW | `RulePlanner`, `ImportPlan.autoPassedItemIds` |
| รวมกลุ่ม | admin ยืนยันกลุ่มตามกฎแล้วกลุ่มตามชื่อที่ติ๊กเข้าไปอยู่ใต้กลุ่มตามกฎทั้งกลุ่ม | `product_type.merged_into_type_id`, `RuleGroupReviewService` |
| ยุบรวมได้ | กลุ่มตามกฎที่ยังไม่ยืนยัน ไม่มีรายการรอ แต่สมาชิกอยู่ในกลุ่มตามชื่อ ≥ 2 กลุ่ม admin รวมกลุ่มตามชื่อเข้าไปได้ | `RuleGroupReviewService.pending`, `RuleGroupStatus` |
| กลุ่มชื่อคล้าย | กลุ่มตามชื่อนอกกลุ่มตามกฎนั้น ในคำค้นเดียวกัน ที่มีสินค้าบนเว็บและใช้คำสำคัญร่วมกันมาก; เป็นคำแนะนำให้ admin เทียบ ไม่ได้เก็บไว้ | `SimilarNames`, `RuleGroupReviewResponse.similarGroups` |
| ยืนยันแล้ว (กลุ่มตามกฎ) | admin กดยืนยันกลุ่มตามกฎแล้ว หายจากหน้า REVIEW จนกว่ามีรายการใหม่เข้ากลุ่ม | `product_type.merge_reviewed_at` |
| กลุ่มที่แสดง | กลุ่มที่เว็บใช้จัดรายการ: กลุ่มตามกฎที่กลุ่มตามชื่อถูกรวมเข้าไป ไม่เช่นนั้นกลุ่มตามชื่อ | `public_product.display_type_id` |
| รหัสกลุ่ม | รหัสที่ระบบสร้าง เช่น `PT000001` ไม่เปลี่ยนตลอดอายุกลุ่ม | `product_type_code` |
| ป้ายกลุ่มในไฟล์ | รหัสกลุ่มในไฟล์ (E001 ของกลุ่มตามชื่อ, R001 ของกลุ่มตามกฎ) ใช้บอกว่าแถวไหนอยู่ด้วยกัน**เฉพาะในไฟล์นั้น** ระบบไม่เก็บ | `ImportRow.fileGroupLabel`, `RuleGroup.label` |
| ชื่อกลุ่ม normalize | ชื่อกลุ่มที่ตัวพิมพ์เล็ก ตัดเครื่องหมายและช่องว่างซ้ำ ใช้จับคู่กลุ่มเดิม | `type_name_norm` |
| คำค้น | คำที่ใช้ดึงสินค้าจาก Shopee หนึ่งคำ เช่น `DRPONG` หนึ่งไฟล์นำเข้ามีคำค้นเดียว; ฝั่ง user และหน้า export เรียกว่า "แบรนด์" | `search_keyword`, `product_type.category_code`, `?brand=` |
| หมวดใหญ่ | หมวดบนเว็บที่รวมหลายคำค้น เช่น สกินแคร์และความงาม → Dr. PONG, Eucerin | `shop_category`, `CategoryResponse`, `?category=` |
| ข้าม (ตอนนำเข้า) | สินค้าที่อยู่กับคำค้นอื่นแล้ว จึงไม่นำเข้าซ้ำ อยู่กับคำค้นที่นำเข้ามาก่อน | `KeywordRepository.findOtherOwners`, `ImportPreviewResponse.skipped` |
| ไม่มีรูป | ไม่มีทั้งรูปจาก feed และรูปที่อัปโหลด นับเฉพาะรายการที่ขึ้นเว็บหรือยังขึ้นได้ | `ProductImageRepository.findMissing` |
| รอบนำเข้า | การนำเข้าไฟล์หนึ่งครั้ง | `import_batch` |
| ชื่อส่วนหน้า / ชื่อหลัก | ข้อความก่อน "Dr." / ตั้งแต่ "Dr." ไป มาจากคอลัมน์ `namePrefix` / `ชื่อสินค้า` ของไฟล์; ชื่อเต็มที่แสดง = ส่วนหน้า + ช่องว่าง + ชื่อหลัก | `name_prefix`, `name_core`, `ProductName.raw()` |
| ประเภทร้าน | Mall / ร้านแนะนำ / ทั่วไป — มาจาก feed: Official shop = Mall, ไม่ใช่แต่ Preferred shop = ร้านแนะนำ, นอกนั้นทั่วไป | `ShopType` = `MALL`, `PREFERRED`, `REGULAR` |
| สถานะ | `OK` แสดงได้, `NOT_IN_LATEST` ไม่อยู่ในรอบล่าสุด, `TEST` สินค้าทดสอบ, `OUT_OF_STOCK` สินค้าหมด, `REVIEW` รอ admin ตัดสิน, `PRICE_PENDING` ราคาใน F1 เป็นตัวย่อ รอ `sale_price` จาก feed (ซ่อนจาก user) | `ProductStatus` |
| สถานะกลุ่ม | สิ่งที่ admin เห็นในหน้ากลุ่ม คิดจากรายการในกลุ่ม ไม่ได้เก็บไว้: `ON_SITE` แสดงบนเว็บ, `HIDDEN` ไม่แสดง (ไม่มีรายการแสดงได้ หรือเป็นกลุ่มตามกฎที่ยังไม่ยุบรวม รายการจึงแสดงใต้กลุ่มตามชื่อ), `MERGED` กลุ่มตามชื่อที่รวมเข้ากลุ่มตามกฎแล้ว | `AdminTypeStatus` |
| แสดงฝั่ง user | แถวปัจจุบัน + สถานะ `OK` + (กลุ่มที่มีรายการเดียวก็แสดง) | view `public_product` |
| ลิงก์หลัก | `affiliate_url` ถ้าว่างใช้ `product_url` | `ProductLink` |
| พรีวิว | ผลที่การนำเข้าไฟล์จะทำ คำนวณด้วยโค้ดเดียวกับนำเข้าจริงแต่ไม่บันทึก | `ImportService.preview`, `ImportPreviewResponse` |
| F1 | ไฟล์ลิงก์ affiliate จากปุ่ม "รับลิงก์แบบทีเดียวทั้งหมด" ในพอร์ทัล Shopee Affiliate (≤ 100 รายการต่อไฟล์) — [DATA-FLOW.md](DATA-FLOW.md#f1--ลิงก์-affiliate-จากพอร์ทัล) | นอกระบบ |
| F2 | **เลิกใช้แล้ว** (เดิม: ข้อมูลจากการ์ดสินค้าในหน้าค้นหา ซึ่ง scrape ผิดกฎ) แทนด้วย feed — [DATA-FLOW.md](DATA-FLOW.md#feed-ของ-shopee-แทน-f2) | — |
| feed | ไฟล์สินค้าของ Shopee (CSV ~4 GB) ใช้เติมราคาขาย ประเภทร้าน รูป stock rating | `FeedClient`, `FeedReader` |
| ไฟล์ feed | feed ที่ admin กดโหลดมาเก็บในเครื่อง ใช้ได้ 6 ชม. (`FEED_KEEP_FOR`) แล้วลบเอง | `feed_file`, `FeedFolder`, `CurrentFeedFile` |
| รอข้อมูลจาก feed | สิ่งที่รายการยังขาด: `EXTRAS` = รูป ประเภทร้าน stock คะแนน, `PRICE` = ราคาด้วย (ราคาใน F1 เป็นตัวย่อ) | `marketplace_product.feed_need`, `FeedNeed` |
| เวลาพัก 429 | เวลาที่ Shopee ให้รอก่อนโหลดใหม่ ลบไฟล์แล้วก็ยังต้องรอ | `feed_file.retry_at`, `RetryAfter` |
| เช็คข้อมูลจาก feed | การหารายการที่รอในไฟล์ feed ไม่ติดต่อ Shopee; รายการที่ไม่เจอเช็คใหม่เมื่อมีไฟล์ใหม่ | `FeedRunner.check`, `feed_sync_run`, `feed_missed_file_id` |
| ไฟล์นำเข้า | ไฟล์ F1 ที่แยก namePrefix และกลุ่มแล้ว (14 คอลัมน์) ที่ admin อัปโหลด | `CsvImportParser`, `Columns` |
| รูปที่อัปโหลด | รูปที่ admin นำเข้าเองที่ `/admin/images` (เมนู "นำเข้ารูปสินค้า") 1 รูปต่อรายการ ชื่อไฟล์ = รหัสสินค้า เว็บใช้เมื่อ feed ไม่มีรูป | `product_image`, `ProductImageService`, `PRODUCT_IMAGE_DIR` |
| รูปที่แสดง | รูปจาก feed ถ้ามี ไม่เช่นนั้นรูปที่อัปโหลด | `public_product.shown_image_url` |
| ราคาถูกที่สุด | ข้อเสนอที่ราคาต่ำสุดในชนิดเดียวกัน เสมอกันนับทุกร้าน (มีข้อเสนอเดียวไม่นับ) | `frontend/src/lib/offers.ts` |
| ขายดีที่สุด | ข้อเสนอที่ `soldCount` สูงสุดในชนิดเดียวกันและมากกว่า 0 เสมอกันนับทุกร้าน | `frontend/src/lib/offers.ts` |
| `soldCount` | ข้อความยอดขายของร้าน (`386`, `100พัน+`) ที่แปลงเป็นตัวเลข; `+` แปลว่ามากกว่า แต่นับเท่าตัวเลขนั้น; อ่านไม่ออก = ไม่ทราบ | `SoldCount` |
