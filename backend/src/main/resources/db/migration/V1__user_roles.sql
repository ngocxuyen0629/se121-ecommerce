-- =====================================================================
-- V1: một tài khoản nhiều role — chuyển users.role (1 role) sang bảng user_roles.
-- Bảng user_roles do Hibernate tạo (User.roles) trước khi Flyway chạy.
-- Chạy an toàn trên DB cũ, DB mới tinh (không có cột users.role) và DB đã sửa tay.
-- =====================================================================

-- 1. Chép role cũ sang bảng mới rồi bỏ cột cũ (chỉ khi cột cũ còn tồn tại)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'role') THEN
        EXECUTE 'INSERT INTO user_roles (user_id, role)
                 SELECT u.id, u.role FROM users u
                 WHERE u.role IS NOT NULL
                   AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = u.role)';
        EXECUTE 'ALTER TABLE users DROP COLUMN role';
    END IF;
END $$;

-- 2. Ai có hồ sơ khách hàng thì có role CUSTOMER (vd: vendor được duyệt từ customer)
INSERT INTO user_roles (user_id, role)
SELECT c.id, 'CUSTOMER' FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = c.id AND r.role = 'CUSTOMER');

-- 3. Nhà vườn chưa có hồ sơ khách hàng: tạo hồ sơ + role CUSTOMER để họ cũng mua hàng được
INSERT INTO customers (id, name, loyalty_points, tier, total_spent)
SELECT v.id, COALESCE(v.representative_name, v.name), 0, 'SEN_DONG', 0
FROM vendors v
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.id = v.id);

INSERT INTO user_roles (user_id, role)
SELECT v.id, 'CUSTOMER' FROM vendors v
WHERE NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = v.id AND r.role = 'CUSTOMER');

-- 4. Nhà vườn đã được duyệt thì có role VENDOR
INSERT INTO user_roles (user_id, role)
SELECT v.id, 'VENDOR' FROM vendors v
WHERE v.status = 'APPROVED'
  AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = v.id AND r.role = 'VENDOR');
