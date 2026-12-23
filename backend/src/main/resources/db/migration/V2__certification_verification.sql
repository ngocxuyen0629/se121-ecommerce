-- =====================================================================
-- V2: chứng nhận 2 bước — nhà vườn khai sản phẩm trên giấy chứng nhận,
-- admin xác minh từng chứng nhận gắn vào sản phẩm.
-- Hibernate đã tạo bảng / cột mới; file này bổ sung ràng buộc và điền dữ liệu cho dòng cũ.
-- Chạy an toàn trên DB cũ, DB mới tinh và DB đã sửa tay.
-- =====================================================================


-- 1. Lý do từ chối giấy chứng nhận
ALTER TABLE vendor_certifications ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- 2. Danh sách sản phẩm ghi trên giấy chứng nhận
CREATE TABLE IF NOT EXISTS vendor_certification_scope_items (
    certification_id BIGINT       NOT NULL REFERENCES vendor_certifications (id),
    item_order       INTEGER      NOT NULL,
    item_name        VARCHAR(100) NOT NULL,
    PRIMARY KEY (certification_id, item_order)
);

-- 3. Trạng thái xác minh của từng chứng nhận gắn vào sản phẩm
ALTER TABLE product_certifications ADD COLUMN IF NOT EXISTS scope_item VARCHAR(100);
ALTER TABLE product_certifications ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'APPROVED';
ALTER TABLE product_certifications ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE product_certifications ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP(6);

-- Liên kết cũ do admin gán: coi như đã xác minh
UPDATE product_certifications SET status = 'APPROVED' WHERE status IS NULL;
ALTER TABLE product_certifications ALTER COLUMN status SET DEFAULT 'APPROVED';
ALTER TABLE product_certifications ALTER COLUMN status SET NOT NULL;

-- 4. Điền dữ liệu cũ: mỗi sản phẩm đã gắn chứng nhận → thêm tên sản phẩm vào danh sách của giấy,
--    và dùng chính tên đó làm dòng tương ứng (để nhà vườn sửa sản phẩm mà không phải xác minh lại)
INSERT INTO vendor_certification_scope_items (certification_id, item_order, item_name)
SELECT x.certification_id,
       x.base + row_number() OVER (PARTITION BY x.certification_id ORDER BY x.item_name) - 1,
       x.item_name
FROM (
    SELECT DISTINCT pc.vendor_certification_id AS certification_id,
           left(p.name, 100)                    AS item_name,
           COALESCE((SELECT max(s.item_order) + 1 FROM vendor_certification_scope_items s
                     WHERE s.certification_id = pc.vendor_certification_id), 0) AS base
    FROM product_certifications pc
    JOIN products p ON p.id = pc.product_id
    WHERE NOT EXISTS (SELECT 1 FROM vendor_certification_scope_items s
                      WHERE s.certification_id = pc.vendor_certification_id
                        AND s.item_name = left(p.name, 100))
) x;

UPDATE product_certifications pc
SET scope_item = left(p.name, 100)
FROM products p
WHERE p.id = pc.product_id AND pc.scope_item IS NULL;
