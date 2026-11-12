-- =====================================================================
-- Dữ liệu khởi tạo (demo) cho hệ thống bán nông sản
--
-- * Chỉ chèn dữ liệu, KHÔNG tạo bảng: schema do Spring Boot/Hibernate quản lý
--   (chạy backend ít nhất một lần để tạo bảng trước khi nạp file này).
-- * Chạy lại nhiều lần an toàn: bản ghi đã tồn tại sẽ được bỏ qua.
--
-- Tài khoản demo (mật khẩu đã hash BCrypt, đăng nhập bằng email):
--   admin@agrimarket.vn     / Admin@123      (ADMIN)
--   customer@agrimarket.vn  / Customer@123   (CUSTOMER)
--   vendor1..3@agrimarket.vn / Vendor@123    (VENDOR + CUSTOMER)
-- =====================================================================

BEGIN;

-- ---------- 1. Users ----------
INSERT INTO users (email, password, phone_number, auth_provider, status, created_at, updated_at) VALUES
  ('admin@agrimarket.vn',    '$2y$10$XSRoBwQF5pWkUtrgHpRU7eHi2mhgDZirGtPBJkGyWkB6a2SSzEvm.', '0901000001', 'LOCAL', 'ACTIVE', now(), now()),
  ('customer@agrimarket.vn', '$2y$10$8Yt98gS2iuvmHKLmAkXHh.l0ifpT7PvNzkgSN0BuT/pfHUsEpGyAK', '0912345678', 'LOCAL', 'ACTIVE', now(), now()),
  ('vendor1@agrimarket.vn',  '$2y$10$LY.dCmvFERfFkOvYbdcQLersiWP7WOy5uSUg6tMgestwqu9tcJapK', '0902000001', 'LOCAL', 'ACTIVE', now(), now()),
  ('vendor2@agrimarket.vn',  '$2y$10$LY.dCmvFERfFkOvYbdcQLersiWP7WOy5uSUg6tMgestwqu9tcJapK', '0902000002', 'LOCAL', 'ACTIVE', now(), now()),
  ('vendor3@agrimarket.vn',  '$2y$10$LY.dCmvFERfFkOvYbdcQLersiWP7WOy5uSUg6tMgestwqu9tcJapK', '0902000003', 'LOCAL', 'ACTIVE', now(), now())
ON CONFLICT (email) DO NOTHING;

-- Vai trò (một tài khoản có thể có nhiều role): nhà vườn cũng là khách mua hàng
INSERT INTO user_roles (user_id, role)
SELECT u.id, r.role
FROM (VALUES
  ('admin@agrimarket.vn',    'ADMIN'),
  ('customer@agrimarket.vn', 'CUSTOMER'),
  ('vendor1@agrimarket.vn',  'VENDOR'), ('vendor1@agrimarket.vn', 'CUSTOMER'),
  ('vendor2@agrimarket.vn',  'VENDOR'), ('vendor2@agrimarket.vn', 'CUSTOMER'),
  ('vendor3@agrimarket.vn',  'VENDOR'), ('vendor3@agrimarket.vn', 'CUSTOMER')
) AS r(email, role)
JOIN users u ON u.email = r.email
ON CONFLICT DO NOTHING;

-- ---------- 2. Customer profile + địa chỉ nhận hàng ----------
INSERT INTO customers (id, name, loyalty_points, tier, total_spent)
SELECT id, 'Nguyễn Văn An', 0, 'SEN_DONG', 0 FROM users WHERE email = 'customer@agrimarket.vn'
ON CONFLICT (id) DO NOTHING;

INSERT INTO addresses (customer_id, receiver_name, receiver_phone, detail_address, is_default, created_at)
SELECT c.id, v.receiver_name, v.receiver_phone, v.detail_address, v.is_default, now()
FROM customers c
JOIN users u ON u.id = c.id AND u.email = 'customer@agrimarket.vn'
CROSS JOIN (VALUES
  ('Nguyễn Văn An', '0912345678', '12 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh', true),
  ('Nguyễn Văn An', '0912345678', 'Khu phố 6, Phường Linh Trung, TP. Thủ Đức, TP. Hồ Chí Minh', false)
) AS v(receiver_name, receiver_phone, detail_address, is_default)
WHERE NOT EXISTS (SELECT 1 FROM addresses a WHERE a.customer_id = c.id);

-- ---------- 3. Nhà vườn (vendors) + chứng nhận ----------
INSERT INTO vendors (id, name, representative_name, phone_number, business_type, province, district, address,
                     description, status, created_at, updated_at)
SELECT u.id, v.name, v.rep, u.phone_number, v.btype, v.province, v.district, v.address, v.descr, 'APPROVED', now(), now()
FROM (VALUES
  ('vendor1@agrimarket.vn', 'HTX Rau sạch Đà Lạt',     'Trần Thị Mai',  'COOPERATIVE', 'Lâm Đồng',  'Đà Lạt',      'Xã Xuân Thọ, TP. Đà Lạt, Lâm Đồng',
     'Hợp tác xã trồng rau củ đạt chuẩn VietGAP và hữu cơ tại cao nguyên Lâm Viên.'),
  ('vendor2@agrimarket.vn', 'Vườn trái cây Bến Tre',   'Lê Văn Hùng',   'INDIVIDUAL',  'Bến Tre',   'Chợ Lách',    'Ấp 3, Xã Vĩnh Thành, Chợ Lách, Bến Tre',
     'Nhà vườn nhiều thế hệ chuyên sầu riêng, bưởi da xanh và xoài miền Tây.'),
  ('vendor3@agrimarket.vn', 'Trang trại Sóc Trăng Xanh', 'Phạm Minh Tâm', 'ENTERPRISE',  'Sóc Trăng', 'Long Phú',    'Xã Long Đức, Long Phú, Sóc Trăng',
     'Trang trại lúa gạo và đặc sản OCOP, canh tác theo quy trình hữu cơ.')
) AS v(email, name, rep, btype, province, district, address, descr)
JOIN users u ON u.email = v.email
ON CONFLICT (id) DO NOTHING;

-- Hồ sơ khách hàng cho nhà vườn (role CUSTOMER) để họ cũng mua hàng được
INSERT INTO customers (id, name, loyalty_points, tier, total_spent)
SELECT v.id, v.representative_name, 0, 'SEN_DONG', 0
FROM vendors v
JOIN users u ON u.id = v.id AND u.email LIKE 'vendor%@agrimarket.vn'
ON CONFLICT (id) DO NOTHING;

INSERT INTO vendor_certifications (vendor_id, certification_type, certificate_code, issuer, issue_date, expiry_date,
                                   status, created_at)
SELECT u.id, v.ctype, v.code, v.issuer, current_date - 200, current_date + 900, 'APPROVED', now()
FROM (VALUES
  ('vendor1@agrimarket.vn', 'VIETGAP',  'VG-LD-2025-0141', 'Sở NN&PTNT Lâm Đồng'),
  ('vendor1@agrimarket.vn', 'ORGANIC',  'ORG-LD-2025-0032', 'Tổ chức chứng nhận hữu cơ Việt Nam'),
  ('vendor2@agrimarket.vn', 'GLOBALGAP','GG-BT-2025-0877', 'GLOBALG.A.P. Việt Nam'),
  ('vendor2@agrimarket.vn', 'VIETGAP',  'VG-BT-2025-0456', 'Sở NN&PTNT Bến Tre'),
  ('vendor3@agrimarket.vn', 'OCOP',     'OCOP-ST-2025-0210', 'UBND tỉnh Sóc Trăng'),
  ('vendor3@agrimarket.vn', 'ORGANIC',  'ORG-ST-2025-0099', 'Tổ chức chứng nhận hữu cơ Việt Nam')
) AS v(email, ctype, code, issuer)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (
  SELECT 1 FROM vendor_certifications vc WHERE vc.vendor_id = u.id AND vc.certification_type = v.ctype
);

-- ---------- 4. Danh mục ----------
INSERT INTO categories (name, slug, description, image_url, created_at, updated_at) VALUES
  ('Rau củ hữu cơ',        'rau-cu-huu-co',        'Rau củ sạch, trồng theo tiêu chuẩn VietGAP và hữu cơ.',  'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80', now(), now()),
  ('Trái cây nhiệt đới',   'trai-cay-nhiet-doi',   'Trái cây tươi theo mùa từ các vùng miền Tây và Đông Nam Bộ.', 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400&q=80', now(), now()),
  ('Nông sản chế biến',    'nong-san-che-bien',    'Mứt, trái cây sấy và các sản phẩm chế biến từ nông sản.', 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=400&q=80', now(), now()),
  ('Gạo & ngũ cốc sạch',   'gao-ngu-coc-sach',     'Gạo đặc sản và ngũ cốc canh tác sạch.',                   'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&q=80', now(), now()),
  ('Đặc sản OCOP',         'dac-san-ocop',         'Sản phẩm đạt chuẩn OCOP đặc trưng từng địa phương.',      'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&q=80', now(), now())
ON CONFLICT (slug) DO NOTHING;

-- ---------- 5. Sản phẩm ----------
INSERT INTO products (name, slug, description, category_id, vendor_id, price, unit, region, season,
                      cultivation_process, freshness_note, status, deleted, created_at, updated_at)
SELECT v.name, v.slug, v.descr, c.id, u.id, v.price, v.unit, v.region, v.season,
       v.process, v.fresh, v.status, false, now(), now()
FROM (VALUES
  ('Cà chua bi Cherry Đà Lạt - Hộp 400g', 'ca-chua-bi-cherry-da-lat', 'Cà chua bi chín đỏ, vị ngọt thanh, ăn sống hoặc làm salad.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 38000, 'BOX', 'Lâm Đồng', 'ALL_YEAR',
     'Trồng trong nhà màng, tưới nhỏ giọt, hạn chế thuốc bảo vệ thực vật theo quy trình VietGAP.',
     'Hái trong ngày, bảo quản ngăn mát 4–7°C, dùng tốt trong 5 ngày.', 'AVAILABLE'),
  ('Bông cải xanh Baby hữu cơ', 'bong-cai-xanh-baby', 'Bông cải xanh baby giòn ngọt, giàu vitamin C.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 42000, 'BAG', 'Lâm Đồng', 'WINTER',
     'Canh tác hữu cơ, bón phân hữu cơ vi sinh, không dùng hóa chất tổng hợp.',
     'Bảo quản ngăn mát, dùng trong 4 ngày.', 'AVAILABLE'),
  ('Xà lách thủy canh', 'xa-lach-thuy-canh', 'Xà lách thủy canh sạch, không cần rửa nhiều lần.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 28000, 'BUNDLE', 'Lâm Đồng', 'ALL_YEAR',
     'Trồng thủy canh trong nhà kính, dung dịch dinh dưỡng kiểm soát.',
     'Bọc giấy báo, để ngăn mát, dùng trong 3 ngày.', 'AVAILABLE'),
  ('Rau muống hữu cơ', 'rau-muong-huu-co', 'Rau muống non, giòn, trồng đất phù sa.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 15000, 'BUNDLE', 'Long An', 'SUMMER',
     'Canh tác hữu cơ, nước tưới được kiểm định.',
     'Thu hoạch buổi sáng, dùng ngay trong ngày để ngon nhất.', 'AVAILABLE'),
  ('Sầu riêng Ri6 chín cây cơm vàng hạt lép', 'sau-rieng-ri6', 'Sầu riêng Ri6 cơm vàng, béo ngọt, hạt lép.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 139000, 'KG', 'Bến Tre', 'SUMMER',
     'Chăm sóc theo GlobalGAP, thu hoạch khi đủ độ chín, bao ăn 1 đổi 1.',
     'Ăn ngon nhất trong 2 ngày sau khi bóc; trái nguyên để nơi thoáng mát.', 'SEASONAL'),
  ('Bưởi da xanh ruột hồng Bến Tre (Loại 1)', 'buoi-da-xanh-ben-tre', 'Bưởi da xanh ruột hồng, tép mọng, ngọt thanh.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 68000, 'PIECE', 'Bến Tre', 'AUTUMN',
     'Trồng theo GlobalGAP, bao trái chống sâu bệnh.',
     'Bảo quản nơi thoáng mát được 2–3 tuần.', 'AVAILABLE'),
  ('Dưa lưới Huỳnh Long VietGAP', 'dua-luoi-huynh-long', 'Dưa lưới ruột cam giòn ngọt, độ đường 14+.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 49000, 'KG', 'Vĩnh Long', 'SUMMER',
     'Trồng nhà màng, tưới nhỏ giọt, kiểm soát độ đường khi thu hoạch.',
     'Bảo quản ngăn mát, dùng trong 7 ngày.', 'AVAILABLE'),
  ('Xoài cát Hòa Lộc', 'xoai-cat-hoa-loc', 'Xoài cát Hòa Lộc thơm ngọt, ít xơ.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 65000, 'KG', 'Đồng Tháp', 'SUMMER',
     'Thu hoạch đúng độ chín 80–85%, ủ chín tự nhiên.',
     'Để nhiệt độ phòng cho chín đều, sau đó cất ngăn mát.', 'SEASONAL'),
  ('Gạo ST25 túi 5kg', 'gao-st25', 'Gạo ST25 thơm dẻo, từng đạt giải gạo ngon nhất thế giới.',
     'gao-ngu-coc-sach', 'vendor3@agrimarket.vn', 32000, 'KG', 'Sóc Trăng', 'ALL_YEAR',
     'Lúa tôm luân canh, không thuốc trừ cỏ hóa học.',
     'Bảo quản nơi khô ráo, đậy kín, dùng trong 6 tháng.', 'AVAILABLE'),
  ('Gạo lứt hữu cơ', 'gao-lut-huu-co', 'Gạo lứt đỏ hữu cơ giàu chất xơ.',
     'gao-ngu-coc-sach', 'vendor3@agrimarket.vn', 38000, 'KG', 'Sóc Trăng', 'ALL_YEAR',
     'Canh tác hữu cơ theo chuẩn Organic, xay xát nhẹ giữ cám.',
     'Bảo quản nơi khô ráo, dùng trong 4 tháng.', 'AVAILABLE'),
  ('Mứt gừng Đà Lạt', 'mut-gung-da-lat', 'Mứt gừng dẻo cay nhẹ, đạt chuẩn OCOP.',
     'nong-san-che-bien', 'vendor1@agrimarket.vn', 85000, 'BOX', 'Lâm Đồng', 'ALL_YEAR',
     'Gừng tươi sên đường theo công thức thủ công truyền thống.',
     'Đậy kín sau khi mở, dùng trong 3 tháng.', 'AVAILABLE'),
  ('Hạt điều rang muối Bình Phước', 'hat-dieu-rang-muoi', 'Hạt điều rang muối giòn bùi, đặc sản OCOP Bình Phước.',
     'dac-san-ocop', 'vendor3@agrimarket.vn', 120000, 'BAG', 'Bình Phước', 'ALL_YEAR',
     'Hạt điều chọn lọc, rang bằng củi, ít muối.',
     'Bảo quản nơi khô ráo, đóng kín, dùng trong 6 tháng.', 'AVAILABLE')
) AS v(name, slug, descr, cat_slug, vendor_email, price, unit, region, season, process, fresh, status)
JOIN categories c ON c.slug = v.cat_slug
JOIN users u ON u.email = v.vendor_email
ON CONFLICT (slug) DO NOTHING;

-- Ảnh sản phẩm (ảnh đầu tiên là ảnh chính)
INSERT INTO product_media (product_id, url, media_type, is_primary, display_order, created_at)
SELECT p.id, v.url, 'IMAGE', true, 0, now()
FROM (VALUES
  ('ca-chua-bi-cherry-da-lat', 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80'),
  ('bong-cai-xanh-baby',       'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&q=80'),
  ('xa-lach-thuy-canh',        'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80'),
  ('rau-muong-huu-co',         'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80'),
  ('sau-rieng-ri6',            'https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=500&q=80'),
  ('buoi-da-xanh-ben-tre',     'https://images.unsplash.com/photo-1577234286642-fc512a5f8f11?w=500&q=80'),
  ('dua-luoi-huynh-long',      'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&q=80'),
  ('xoai-cat-hoa-loc',         'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=500&q=80'),
  ('gao-st25',                 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80'),
  ('gao-lut-huu-co',           'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80'),
  ('mut-gung-da-lat',          'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&q=80'),
  ('hat-dieu-rang-muoi',       'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500&q=80')
) AS v(slug, url)
JOIN products p ON p.slug = v.slug
WHERE NOT EXISTS (SELECT 1 FROM product_media m WHERE m.product_id = p.id);

-- Gắn chứng nhận của nhà vườn cho sản phẩm
INSERT INTO product_certifications (product_id, vendor_certification_id, scope_item, status, reviewed_at, created_at)
SELECT p.id, vc.id, left(p.name, 100), 'APPROVED', now(), now()
FROM (VALUES
  ('ca-chua-bi-cherry-da-lat', 'VIETGAP'),
  ('bong-cai-xanh-baby',       'ORGANIC'),
  ('bong-cai-xanh-baby',       'VIETGAP'),
  ('xa-lach-thuy-canh',        'VIETGAP'),
  ('rau-muong-huu-co',         'ORGANIC'),
  ('sau-rieng-ri6',            'GLOBALGAP'),
  ('buoi-da-xanh-ben-tre',     'GLOBALGAP'),
  ('dua-luoi-huynh-long',      'VIETGAP'),
  ('xoai-cat-hoa-loc',         'VIETGAP'),
  ('gao-st25',                 'OCOP'),
  ('gao-lut-huu-co',           'ORGANIC'),
  ('mut-gung-da-lat',          'VIETGAP'),
  ('hat-dieu-rang-muoi',       'OCOP')
) AS v(slug, ctype)
JOIN products p ON p.slug = v.slug
JOIN vendor_certifications vc ON vc.vendor_id = p.vendor_id AND vc.certification_type = v.ctype
WHERE NOT EXISTS (
  SELECT 1 FROM product_certifications pc WHERE pc.product_id = p.id AND pc.vendor_certification_id = vc.id
);

-- Danh sách sản phẩm ghi trên giấy chứng nhận = các sản phẩm đã gắn giấy đó
INSERT INTO vendor_certification_scope_items (certification_id, item_order, item_name)
SELECT x.certification_id,
       x.base + row_number() OVER (PARTITION BY x.certification_id ORDER BY x.item_name) - 1,
       x.item_name
FROM (
  SELECT DISTINCT pc.vendor_certification_id AS certification_id, left(p.name, 100) AS item_name,
         COALESCE((SELECT max(s.item_order) + 1 FROM vendor_certification_scope_items s
                   WHERE s.certification_id = pc.vendor_certification_id), 0) AS base
  FROM product_certifications pc
  JOIN products p ON p.id = pc.product_id
  WHERE NOT EXISTS (SELECT 1 FROM vendor_certification_scope_items s
                    WHERE s.certification_id = pc.vendor_certification_id AND s.item_name = left(p.name, 100))
) x;

-- Một lô hàng cho mỗi sản phẩm (ngày thu hoạch / hạn dùng tính theo ngày nạp dữ liệu)
INSERT INTO product_batches (product_id, batch_code, production_date, harvest_date, expiry_date,
                             quantity, remaining_quantity, status, created_at, updated_at)
SELECT p.id, 'LOT-' || upper(replace(p.slug, '-', '')) , current_date - 3, current_date - 2,
       current_date + v.shelf_days, 200, 200, 'IN_STOCK', now(), now()
FROM (VALUES
  ('ca-chua-bi-cherry-da-lat', 7),   ('bong-cai-xanh-baby', 6),  ('xa-lach-thuy-canh', 5),
  ('rau-muong-huu-co', 3),           ('sau-rieng-ri6', 5),       ('buoi-da-xanh-ben-tre', 25),
  ('dua-luoi-huynh-long', 9),        ('xoai-cat-hoa-loc', 8),    ('gao-st25', 180),
  ('gao-lut-huu-co', 120),           ('mut-gung-da-lat', 90),    ('hat-dieu-rang-muoi', 180)
) AS v(slug, shelf_days)
JOIN products p ON p.slug = v.slug
ON CONFLICT (batch_code) DO NOTHING;

-- ---------- 6. Voucher ----------
INSERT INTO vouchers (code, description, discount_type, discount_value, min_order_amount, max_discount_amount,
                      start_date, expiry_date, usage_limit, used_count, active, created_at) VALUES
  ('WELCOME10', 'Giảm 10% cho đơn từ 100.000đ (tối đa 50.000đ)', 'PERCENT', 10, 100000, 50000,
     now() - interval '1 day', now() + interval '1 year', NULL, 0, true, now()),
  ('GIAM30K',   'Giảm 30.000đ cho đơn từ 200.000đ',               'FIXED',   30000, 200000, NULL,
     now() - interval '1 day', now() + interval '1 year', NULL, 0, true, now()),
  ('FRESH20',   'Giảm 20% cho đơn từ 500.000đ (tối đa 100.000đ, 100 lượt)', 'PERCENT', 20, 500000, 100000,
     now() - interval '1 day', now() + interval '6 months', 100, 0, true, now())
ON CONFLICT (code) DO NOTHING;

COMMIT;
