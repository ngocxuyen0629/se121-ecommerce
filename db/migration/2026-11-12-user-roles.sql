-- =====================================================================
-- Chuyển users.role (1 role) -> bảng user_roles (nhiều role / tài khoản)
--
-- Chạy MỘT LẦN trên DB đã có dữ liệu, SAU KHI khởi động backend phiên bản mới
-- ít nhất một lần (để Hibernate tạo bảng user_roles).
-- DB mới tạo từ đầu thì không cần chạy file này (seed đã ghi thẳng vào user_roles).
-- =====================================================================

BEGIN;

-- 1. Chép role cũ sang bảng mới
INSERT INTO user_roles (user_id, role)
SELECT id, role FROM users WHERE role IS NOT NULL
ON CONFLICT DO NOTHING;

-- 2. Ai có hồ sơ khách hàng thì có role CUSTOMER (vd: vendor được duyệt từ customer)
INSERT INTO user_roles (user_id, role)
SELECT c.id, 'CUSTOMER' FROM customers c
ON CONFLICT DO NOTHING;

-- 3. Nhà vườn chưa có hồ sơ khách hàng: tạo hồ sơ + role CUSTOMER để họ cũng mua hàng được
INSERT INTO customers (id, name, loyalty_points, tier, total_spent)
SELECT v.id, COALESCE(v.representative_name, v.name), 0, 'SEN_DONG', 0
FROM vendors v
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.id = v.id)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role)
SELECT v.id, 'CUSTOMER' FROM vendors v
ON CONFLICT DO NOTHING;

-- 4. Nhà vườn đã được duyệt thì có role VENDOR
INSERT INTO user_roles (user_id, role)
SELECT v.id, 'VENDOR' FROM vendors v WHERE v.status = 'APPROVED'
ON CONFLICT DO NOTHING;

-- 5. Bỏ cột cũ (Hibernate ddl-auto=update không tự xóa)
ALTER TABLE users DROP COLUMN IF EXISTS role;

COMMIT;
