-- ใช้รูปที่อัปโหลดร่วมกันได้: สินค้าเดียวกันขายหลายสาขา อัปโหลดรูปที่สาขาเดียว แล้วสาขาอื่นใช้ไฟล์เดียวกัน ไม่คัดลอกไฟล์
-- เก็บรหัสสินค้าเจ้าของรูป ไม่เก็บที่อยู่เต็ม เพราะที่อยู่มีเลขรุ่น (?v=) ที่เปลี่ยนเมื่ออัปโหลดใหม่ ถ้าเก็บไว้จะค้างเป็นรูปเก่า
--
-- แถวหนึ่งเป็นได้ 3 แบบ:
--   มีไฟล์ของตัวเอง  format, byte_size มีค่า   source_item_id ว่าง
--   ใช้รูปร่วม         format, byte_size ว่าง     source_item_id มีค่า
--   ไม่มีรูปแล้ว        ว่างทั้งหมด                  เก็บแถวไว้เพื่อให้ version นับต่อ ถ้าเริ่มที่ 1 ใหม่ ลิงก์จะซ้ำกับรูปเก่าที่เบราว์เซอร์จำไว้
ALTER TABLE product_image
    ADD COLUMN source_item_id BIGINT;

-- แถวที่ใช้รูปร่วมไม่มีไฟล์ของตัวเอง จึงไม่มีชนิดและขนาดไฟล์
ALTER TABLE product_image
    ALTER COLUMN format DROP NOT NULL,
    ALTER COLUMN byte_size DROP NOT NULL;

ALTER TABLE product_image
    -- เจ้าของรูปต้องมีแถวอยู่จริง และลบแถวนั้นไม่ได้ขณะที่ยังมีรายการใช้รูปร่วมอยู่
    ADD CONSTRAINT fk_product_image_source FOREIGN KEY (source_item_id) REFERENCES product_image (item_id),
    -- ชนิดและขนาดไฟล์มาคู่กันเสมอ แทน NOT NULL ที่เอาออกข้างบน
    ADD CONSTRAINT ck_product_image_file CHECK ((format IS NULL) = (byte_size IS NULL)),
    -- มีไฟล์ของตัวเองพร้อมกับใช้รูปร่วมไม่ได้ จึงไม่ต้องเดาว่าจะแสดงรูปไหน
    ADD CONSTRAINT ck_product_image_one_picture CHECK (format IS NULL OR source_item_id IS NULL),
    -- ใช้รูปร่วมกับตัวเองไม่ได้ เพราะจะชี้ไปหาแถวที่ไม่มีไฟล์
    ADD CONSTRAINT ck_product_image_other_source CHECK (source_item_id <> item_id);

COMMENT ON COLUMN product_image.source_item_id IS
    'รหัสสินค้าเจ้าของรูปที่รายการนี้ใช้ร่วม (admin ยืนยันแล้ว); ว่าง = ไม่ได้ใช้รูปร่วม';
COMMENT ON COLUMN product_image.format IS
    'ชนิดไฟล์รูปของรายการนี้เอง JPEG, PNG หรือ WEBP; ว่าง = ไม่มีไฟล์ของตัวเอง';
COMMENT ON COLUMN product_image.byte_size IS
    'ขนาดไฟล์รูปของรายการนี้เอง หน่วยไบต์; ว่าง = ไม่มีไฟล์ของตัวเอง';

-- ลิงก์ของรูปยังกำหนดที่นี่ที่เดียว ทุกหน้าที่อ่าน view นี้จึงเห็นรูปที่ใช้ร่วมโดยไม่ต้องแก้
-- s = แถวที่มีไฟล์จริง (ตัวเอง หรือเจ้าของรูป) ลิงก์ใช้รหัสและเลขรุ่นของแถวนั้น เบราว์เซอร์จึงโหลดไฟล์เดียวกันครั้งเดียว
-- ถ้าแถว s ไม่มีไฟล์ รายการนั้นไม่อยู่ใน view = ยังไม่มีรูป
CREATE OR REPLACE VIEW uploaded_image AS
SELECT i.item_id, '/product-images/' || s.item_id || '?v=' || s.version AS url
FROM product_image i
JOIN product_image s ON s.item_id = coalesce(i.source_item_id, i.item_id)
WHERE s.format IS NOT NULL;
