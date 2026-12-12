-- หน้าเว็บแสดงกลุ่มที่มีรายการเดียวด้วย: กฎ "แสดงฝั่ง user" เหลือแค่ แถวปัจจุบัน + สถานะ OK
-- (กฎ REVIEW ตอนนำเข้าไม่เกี่ยวกับ view นี้) คอลัมน์และการเลือกรูปเหมือน V7
DROP VIEW public_product;
CREATE VIEW public_product AS
SELECT p.*, d.product_type_code, d.type_name, d.category_code,
       coalesce(p.image_url, u.url) AS shown_image_url
FROM (
    SELECT mp.*, coalesce(t.merged_into_type_id, t.product_type_id) AS display_type_id
    FROM marketplace_product mp
    JOIN product_type t ON t.product_type_id = mp.product_type_id
    WHERE mp.active_flag = 'Y' AND mp.status = 'OK'
) p
JOIN product_type d ON d.product_type_id = p.display_type_id
LEFT JOIN uploaded_image u ON u.item_id = p.item_id;
