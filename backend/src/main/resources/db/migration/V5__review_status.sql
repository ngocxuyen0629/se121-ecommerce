-- =====================================================================
-- V5: kiểm duyệt đánh giá (reviews.status = VISIBLE | HIDDEN).
-- Hibernate đã thêm cột reviews.status / hidden_reason / hidden_at (cho phép NULL).
-- File này điền VISIBLE cho các đánh giá cũ và đặt giá trị mặc định cho dòng chèn ngoài ứng dụng.
-- Chạy lại an toàn.
-- =====================================================================

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS status VARCHAR(20);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP(6);

UPDATE reviews SET status = 'VISIBLE' WHERE status IS NULL;

ALTER TABLE reviews ALTER COLUMN status SET DEFAULT 'VISIBLE';
