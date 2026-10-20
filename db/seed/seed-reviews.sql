-- =====================================================================
-- Dữ liệu demo cho Sprint 5 (Đánh giá sản phẩm).
--
-- Chạy SAU db/seed/seed.sql và db/seed/seed-details.sql, và SAU KHI backend đã
-- chạy ít nhất một lần (để Hibernate tạo bảng `reviews`).
-- Chỉ chèn dữ liệu, chạy lại nhiều lần an toàn (kiểm tra theo order_code).
--
-- Kết quả:
--   * customer@agrimarket.vn có đơn DELIVERED chứa 3 sản phẩm (id 4, 5, 8)
--     nhưng CHƯA đánh giá -> đăng nhập và thử viết đánh giá trên các sản phẩm đó.
--   * customer2..4 đã nhận hàng và để lại vài đánh giá mẫu cho sản phẩm 4 và 8.
-- =====================================================================

BEGIN;

-- ---------- 1. Đơn DELIVERED ----------
INSERT INTO orders (order_code, customer_id, receiver_name, receiver_phone, shipping_address, payment_method,
                    status, subtotal, discount_amount, shipping_fee, total_amount, created_at, updated_at)
SELECT v.code, u.id, v.receiver, v.phone, v.address, 'COD', 'DELIVERED', 0, 0, 0, 0,
       now() - interval '6 days', now() - interval '3 days'
FROM (VALUES
  ('DEMO-DELIVERED-001', 'customer@agrimarket.vn',  'Nguyễn Văn An',       '0912345678', '12 Nguyễn Huệ, Quận 1, TP.HCM'),
  ('DEMO-DELIVERED-002', 'customer2@agrimarket.vn', 'Trần Thị Bích Ngọc',  '0933111222', '45 Lê Lợi, Quận 3, TP.HCM'),
  ('DEMO-DELIVERED-003', 'customer3@agrimarket.vn', 'Lê Hoàng Minh',       '0944222333', '8 Hai Bà Trưng, Quận 1, TP.HCM'),
  ('DEMO-DELIVERED-004', 'customer4@agrimarket.vn', 'Phạm Quốc Bảo',       '0977333444', '90 Cách Mạng Tháng 8, Quận 10, TP.HCM')
) AS v(code, email, receiver, phone, address)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.order_code = v.code);

-- ---------- 2. Sản phẩm trong đơn ----------
INSERT INTO order_items (order_id, product_id, product_name, unit, image_url, unit_price, quantity, line_total)
SELECT o.id, p.id, p.name, p.unit,
       (SELECT m.url FROM product_media m WHERE m.product_id = p.id ORDER BY m.display_order LIMIT 1),
       p.price, 1, p.price
FROM (VALUES
  ('DEMO-DELIVERED-001', 4), ('DEMO-DELIVERED-001', 5), ('DEMO-DELIVERED-001', 8),
  ('DEMO-DELIVERED-002', 4), ('DEMO-DELIVERED-002', 8),
  ('DEMO-DELIVERED-003', 4), ('DEMO-DELIVERED-003', 8),
  ('DEMO-DELIVERED-004', 4)
) AS x(code, product_id)
JOIN orders o ON o.order_code = x.code
JOIN products p ON p.id = x.product_id
WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id AND i.product_id = p.id);

-- Cập nhật tổng tiền theo các dòng hàng vừa thêm
UPDATE orders o
SET subtotal = s.total, total_amount = s.total
FROM (SELECT order_id, SUM(line_total) AS total FROM order_items GROUP BY order_id) s
WHERE s.order_id = o.id AND o.order_code LIKE 'DEMO-DELIVERED-%' AND o.subtotal = 0;

-- ---------- 3. Thanh toán COD đã hoàn tất ----------
INSERT INTO payments (order_id, payment_method, amount, status, paid_at, created_at, updated_at)
SELECT o.id, 'COD', o.total_amount, 'SUCCESS', o.updated_at, now(), now()
FROM orders o
WHERE o.order_code LIKE 'DEMO-DELIVERED-%'
  AND NOT EXISTS (SELECT 1 FROM payments pm WHERE pm.order_id = o.id);

-- ---------- 4. Đánh giá mẫu (customer@ cố ý chưa đánh giá) ----------
INSERT INTO reviews (product_id, customer_id, order_id, rating, comment, created_at)
SELECT x.product_id, o.customer_id, o.id, x.rating, x.comment, now() - x.ago
FROM (VALUES
  ('DEMO-DELIVERED-002', 4, 5, 'Cà chua bi ngọt, giòn, đóng gói cẩn thận. Quét QR thấy đúng lô thu hoạch đầu tuần, rất yên tâm!', interval '2 days'),
  ('DEMO-DELIVERED-003', 4, 4, 'Trái tươi, vị ngọt thanh. Giao hơi trễ một chút nhưng chất lượng ổn.',                           interval '2 days 5 hours'),
  ('DEMO-DELIVERED-004', 4, 5, 'Mua lần thứ hai rồi, gia đình ai cũng thích. Sẽ ủng hộ tiếp.',                                   interval '1 day'),
  ('DEMO-DELIVERED-002', 8, 5, 'Sầu riêng cơm vàng hạt lép đúng như mô tả, thơm và béo.',                                         interval '2 days 2 hours'),
  ('DEMO-DELIVERED-003', 8, 3, 'Vị ngon nhưng một trái hơi chín quá, mong shop kiểm tra kỹ hơn khi đóng gói.',                    interval '1 day 6 hours')
) AS x(code, product_id, rating, comment, ago)
JOIN orders o ON o.order_code = x.code
WHERE NOT EXISTS (
  SELECT 1 FROM reviews r WHERE r.customer_id = o.customer_id AND r.product_id = x.product_id
);

COMMIT;
