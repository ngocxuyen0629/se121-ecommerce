-- =====================================================================
-- V6: trạng thái danh mục (categories.status = ACTIVE | INACTIVE).
-- Hibernate đã thêm cột categories.status (cho phép NULL).
-- File này điền ACTIVE cho các danh mục cũ, đặt mặc định và NOT NULL.
-- Chạy lại an toàn.
-- =====================================================================

ALTER TABLE categories ADD COLUMN IF NOT EXISTS status VARCHAR(20);

UPDATE categories SET status = 'ACTIVE' WHERE status IS NULL;

ALTER TABLE categories ALTER COLUMN status SET DEFAULT 'ACTIVE';
ALTER TABLE categories ALTER COLUMN status SET NOT NULL;
