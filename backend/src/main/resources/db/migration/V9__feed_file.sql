-- ไฟล์ feed ที่โหลดมาเก็บไว้ในเครื่อง (แถวละหนึ่งครั้งที่ขอจาก Shopee) ชื่อไฟล์ = feed-{file_id}.csv
CREATE TABLE feed_file (
    file_id     BIGSERIAL    PRIMARY KEY,
    started_at  TIMESTAMPTZ  NOT NULL,
    finished_at TIMESTAMPTZ,
    size_bytes  BIGINT,
    outcome     VARCHAR(16)  NOT NULL CHECK (outcome IN ('RUNNING', 'DONE', 'RATE_LIMITED', 'FAILED')),
    message     TEXT,
    -- Shopee ตอบ 429: ห้ามโหลดใหม่ก่อนเวลานี้ (ลบไฟล์แล้วก็ยังต้องรอ)
    retry_at    TIMESTAMPTZ,
    -- admin ลบไฟล์เอง
    deleted_at  TIMESTAMPTZ
);

ALTER TABLE marketplace_product
    -- สิ่งที่ยังรอจาก feed: EXTRAS = รูป ประเภทร้าน stock คะแนน; PRICE = ราคาด้วย (ราคาในไฟล์นำเข้าเป็นตัวย่อ)
    ADD COLUMN feed_need VARCHAR(8) CHECK (feed_need IN ('EXTRAS', 'PRICE')),
    -- ไฟล์ล่าสุดที่เช็คแล้วไม่ได้สิ่งที่รอ ไม่ต้องเช็คซ้ำกับไฟล์เดิม
    ADD COLUMN feed_missed_file_id BIGINT REFERENCES feed_file (file_id);

UPDATE marketplace_product
SET feed_need = CASE WHEN price IS NULL THEN 'PRICE' ELSE 'EXTRAS' END
WHERE active_flag = 'Y' AND (price IS NULL OR feed_synced_at IS NULL);
