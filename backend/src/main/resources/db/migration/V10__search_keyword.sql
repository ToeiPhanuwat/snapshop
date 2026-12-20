-- หมวดบนเว็บมี 2 ชั้น: หมวดใหญ่ (สกินแคร์และความงาม) และคำค้นที่ใช้ดึงสินค้าจาก Shopee (Dr. PONG, Eucerin, ...)
CREATE TABLE shop_category (
    shop_category_code VARCHAR(32) PRIMARY KEY,
    shop_category_name TEXT        NOT NULL UNIQUE,
    sort_order         INT         NOT NULL
);

INSERT INTO shop_category (shop_category_code, shop_category_name, sort_order) VALUES
    ('BEAUTY', 'สกินแคร์และความงาม', 1),
    ('GADGET', 'แก็ดเจ็ตและไอที', 2),
    ('HOME', 'ของใช้ในบ้าน', 3),
    ('FOOD', 'อาหารและเครื่องดื่ม', 4);

CREATE TABLE search_keyword (
    keyword_code       VARCHAR(32) PRIMARY KEY CHECK (keyword_code ~ '^[A-Z0-9_]+$'),
    display_name       TEXT        NOT NULL,
    shop_category_code VARCHAR(32) NOT NULL REFERENCES shop_category (shop_category_code)
);

INSERT INTO search_keyword (keyword_code, display_name, shop_category_code) VALUES ('DRPONG', 'Dr. PONG', 'BEAUTY');
-- คำค้นอื่นที่เคยนำเข้าผ่าน API ก่อนมีตารางนี้
INSERT INTO search_keyword (keyword_code, display_name, shop_category_code)
SELECT category_code, category_code, 'BEAUTY'
FROM (SELECT category_code FROM product_type UNION SELECT category_code FROM import_batch) used
ON CONFLICT DO NOTHING;

-- category_code เดิม = รหัสคำค้น
ALTER TABLE product_type
    ADD CONSTRAINT fk_product_type_keyword FOREIGN KEY (category_code) REFERENCES search_keyword (keyword_code);
ALTER TABLE import_batch
    ADD CONSTRAINT fk_import_batch_keyword FOREIGN KEY (category_code) REFERENCES search_keyword (keyword_code);
