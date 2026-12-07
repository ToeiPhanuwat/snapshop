-- รูปที่ admin อัปโหลดเอง 1 รูปต่อรายการ (item_id = ชื่อไฟล์) ไฟล์อยู่ในโฟลเดอร์ PRODUCT_IMAGE_DIR ชื่อ {item_id}.{นามสกุล}
-- ตารางนี้คือรายการรูปที่มีอยู่จริง: ไฟล์ถูกเขียนก่อน แล้วแถวนี้จึงชี้ไปหา อัปโหลดซ้ำ = แทนรูปเดิม และ version เพิ่ม
-- ไม่ผูก FK กับ marketplace_product เพราะ item_id ไม่ unique ที่นั่น (มีแถวประวัติราคา) ตรวจว่ามีรายการตอนอัปโหลดแทน
CREATE TABLE product_image (
    item_id    BIGINT      PRIMARY KEY,
    format     VARCHAR(8)  NOT NULL CHECK (format IN ('JPEG', 'PNG', 'WEBP')),
    byte_size  INTEGER     NOT NULL CHECK (byte_size > 0),
    version    INTEGER     NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ลิงก์ของรูปที่อัปโหลด กำหนดที่เดียว: เบราว์เซอร์โหลดผ่าน frontend (/product-images/{item_id})
-- ?v= เปลี่ยนทุกครั้งที่อัปโหลดใหม่ เบราว์เซอร์จึงไม่ค้างรูปเก่า
CREATE VIEW uploaded_image AS
SELECT item_id, '/product-images/' || item_id || '?v=' || version AS url
FROM product_image;

-- กฎ "แสดงฝั่ง user" เหมือน V5 และเพิ่มรูปที่แสดง: รูปจาก feed มาก่อน ไม่มีจึงใช้รูปที่อัปโหลด
DROP VIEW public_product;
CREATE VIEW public_product AS
SELECT p.*, d.product_type_code, d.type_name, d.category_code,
       coalesce(p.image_url, u.url) AS shown_image_url
FROM (
    SELECT mp.*, coalesce(t.merged_into_type_id, t.product_type_id) AS display_type_id,
           count(*) OVER (PARTITION BY coalesce(t.merged_into_type_id, t.product_type_id)) AS type_visible_count
    FROM marketplace_product mp
    JOIN product_type t ON t.product_type_id = mp.product_type_id
    WHERE mp.active_flag = 'Y' AND mp.status = 'OK'
) p
JOIN product_type d ON d.product_type_id = p.display_type_id
LEFT JOIN uploaded_image u ON u.item_id = p.item_id
WHERE p.type_visible_count >= 2;
