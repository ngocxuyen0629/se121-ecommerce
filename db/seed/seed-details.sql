-- =====================================================================
-- Dữ liệu bổ sung: chi tiết hồ sơ tài khoản + thêm khách hàng, sản phẩm,
-- nhật ký canh tác, QR truy xuất, lịch sử điểm.
--
-- Chạy SAU db/seed/seed.sql (cần users/vendors/categories/products có sẵn).
-- Chỉ chèn/cập nhật dữ liệu, không tạo bảng; chạy lại nhiều lần an toàn.
--
-- Tài khoản thêm (đều dùng mật khẩu Customer@123, đăng nhập bằng email):
--   customer2..5@agrimarket.vn
-- =====================================================================

BEGIN;

-- ---------- 1. Chi tiết hồ sơ các tài khoản đã có ----------
UPDATE customers c
SET name = 'Nguyễn Văn An', date_of_birth = DATE '1995-03-15', gender = 'MALE',
    avatar_url = 'https://i.pravatar.cc/200?img=12',
    loyalty_points = 420, tier = 'SEN_BAC', total_spent = 4200000
FROM users u WHERE u.id = c.id AND u.email = 'customer@agrimarket.vn';

UPDATE vendors v
SET avatar_url = x.avatar, ward = x.ward, latitude = x.lat, longitude = x.lng,
    business_license_url = x.license, land_use_cert_url = x.land
FROM (VALUES
  ('vendor1@agrimarket.vn', 'https://i.pravatar.cc/200?img=47', 'Xuân Thọ',   11.94250000, 108.45830000,
     'https://example.com/docs/htx-da-lat/giay-phep-kinh-doanh.pdf', 'https://example.com/docs/htx-da-lat/quyen-su-dung-dat.pdf'),
  ('vendor2@agrimarket.vn', 'https://i.pravatar.cc/200?img=33', 'Vĩnh Thành', 10.26870000, 106.12610000,
     'https://example.com/docs/vuon-ben-tre/giay-phep-kinh-doanh.pdf', 'https://example.com/docs/vuon-ben-tre/quyen-su-dung-dat.pdf'),
  ('vendor3@agrimarket.vn', 'https://i.pravatar.cc/200?img=15', 'Long Đức',   9.60320000,  106.12040000,
     'https://example.com/docs/soc-trang-xanh/giay-phep-kinh-doanh.pdf', 'https://example.com/docs/soc-trang-xanh/quyen-su-dung-dat.pdf')
) AS x(email, avatar, ward, lat, lng, license, land)
JOIN users u ON u.email = x.email
WHERE v.id = u.id;

-- ---------- 2. Thêm khách hàng ----------
INSERT INTO users (email, password, phone_number, auth_provider, status, created_at, updated_at) VALUES
  ('customer2@agrimarket.vn', '$2y$10$8Yt98gS2iuvmHKLmAkXHh.l0ifpT7PvNzkgSN0BuT/pfHUsEpGyAK', '0933111222', 'LOCAL', 'ACTIVE', now(), now()),
  ('customer3@agrimarket.vn', '$2y$10$8Yt98gS2iuvmHKLmAkXHh.l0ifpT7PvNzkgSN0BuT/pfHUsEpGyAK', '0944222333', 'LOCAL', 'ACTIVE', now(), now()),
  ('customer4@agrimarket.vn', '$2y$10$8Yt98gS2iuvmHKLmAkXHh.l0ifpT7PvNzkgSN0BuT/pfHUsEpGyAK', '0977333444', 'LOCAL', 'ACTIVE', now(), now()),
  ('customer5@agrimarket.vn', '$2y$10$8Yt98gS2iuvmHKLmAkXHh.l0ifpT7PvNzkgSN0BuT/pfHUsEpGyAK', '0988444555', 'LOCAL', 'ACTIVE', now(), now())
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role)
SELECT id, 'CUSTOMER' FROM users
WHERE email IN ('customer2@agrimarket.vn', 'customer3@agrimarket.vn', 'customer4@agrimarket.vn', 'customer5@agrimarket.vn')
ON CONFLICT DO NOTHING;

INSERT INTO customers (id, name, date_of_birth, gender, avatar_url, loyalty_points, tier, total_spent)
SELECT u.id, v.name, v.dob, v.gender, v.avatar, v.points, v.tier, v.spent
FROM (VALUES
  ('customer2@agrimarket.vn', 'Trần Thị Bích Ngọc', DATE '1998-07-22', 'FEMALE', 'https://i.pravatar.cc/200?img=5',   1850, 'SEN_VANG',      9800000),
  ('customer3@agrimarket.vn', 'Lê Hoàng Minh',      DATE '1990-11-02', 'MALE',   'https://i.pravatar.cc/200?img=14',   90,  'SEN_DONG',      650000),
  ('customer4@agrimarket.vn', 'Phạm Thu Hà',        DATE '1987-01-30', 'FEMALE', 'https://i.pravatar.cc/200?img=45', 5200, 'SEN_NGOC',     24500000),
  ('customer5@agrimarket.vn', 'Võ Quốc Bảo',        DATE '2001-09-09', 'OTHER',  'https://i.pravatar.cc/200?img=60',    0,  'SEN_DONG',      0)
) AS v(email, name, dob, gender, avatar, points, tier, spent)
JOIN users u ON u.email = v.email
ON CONFLICT (id) DO NOTHING;

INSERT INTO addresses (customer_id, receiver_name, receiver_phone, detail_address, is_default, created_at)
SELECT c.id, v.receiver, v.phone, v.addr, v.is_default, now()
FROM (VALUES
  ('customer2@agrimarket.vn', 'Trần Thị Bích Ngọc', '0933111222', '45 Lê Lợi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh', true),
  ('customer2@agrimarket.vn', 'Trần Văn Phúc',      '0933111999', '8 Hùng Vương, Phường Ninh Kiều, TP. Cần Thơ',            false),
  ('customer3@agrimarket.vn', 'Lê Hoàng Minh',      '0944222333', '210 Trần Hưng Đạo, Phường 10, Quận 5, TP. Hồ Chí Minh',   true),
  ('customer4@agrimarket.vn', 'Phạm Thu Hà',        '0977333444', '15 Phạm Hùng, Phường Mễ Trì, Quận Nam Từ Liêm, Hà Nội',  true),
  ('customer4@agrimarket.vn', 'Phạm Thu Hà (Văn phòng)', '0977333444', '88 Láng Hạ, Phường Láng Hạ, Quận Đống Đa, Hà Nội', false),
  ('customer5@agrimarket.vn', 'Võ Quốc Bảo',        '0988444555', '5 Nguyễn Văn Linh, Phường Hải Châu, TP. Đà Nẵng',         true)
) AS v(email, receiver, phone, addr, is_default)
JOIN users u ON u.email = v.email
JOIN customers c ON c.id = u.id
WHERE NOT EXISTS (SELECT 1 FROM addresses a WHERE a.customer_id = c.id AND a.detail_address = v.addr);

-- ---------- 3. Lịch sử điểm thưởng ----------
INSERT INTO point_transactions (customer_id, order_id, amount, type, description, created_at)
SELECT c.id, NULL, v.amount, v.type, v.descr, now() - (v.days_ago || ' days')::interval
FROM (VALUES
  ('customer@agrimarket.vn',  320, 'EARN_ORDER',   'Tích điểm từ đơn hàng giao thành công', 40),
  ('customer@agrimarket.vn',   20, 'EARN_REVIEW',  'Đánh giá sản phẩm Cà chua bi Cherry Đà Lạt', 35),
  ('customer@agrimarket.vn',  180, 'EARN_ORDER',   'Tích điểm từ đơn hàng giao thành công', 20),
  ('customer@agrimarket.vn', -100, 'REDEEM_ORDER', 'Dùng điểm giảm giá đơn hàng', 12),
  ('customer2@agrimarket.vn', 950, 'EARN_ORDER',   'Tích điểm từ đơn hàng giao thành công', 60),
  ('customer2@agrimarket.vn', 900, 'EARN_ORDER',   'Tích điểm từ đơn hàng giao thành công', 25),
  ('customer3@agrimarket.vn',  90, 'EARN_ORDER',   'Tích điểm từ đơn hàng giao thành công', 10),
  ('customer4@agrimarket.vn', 5200,'EARN_ORDER',   'Tích điểm tích lũy các đơn hàng', 90)
) AS v(email, amount, type, descr, days_ago)
JOIN users u ON u.email = v.email
JOIN customers c ON c.id = u.id
WHERE NOT EXISTS (SELECT 1 FROM point_transactions p WHERE p.customer_id = c.id AND p.description = v.descr AND p.amount = v.amount);

-- ---------- 4. Thêm sản phẩm ----------
INSERT INTO products (name, slug, description, category_id, vendor_id, price, unit, region, season,
                      cultivation_process, freshness_note, status, deleted, created_at, updated_at)
SELECT v.name, v.slug, v.descr, c.id, u.id, v.price, v.unit, v.region, v.season,
       v.process, v.fresh, v.status, false, now(), now()
FROM (VALUES
  ('Cà rốt Đà Lạt', 'ca-rot-da-lat', 'Cà rốt củ đều, giòn ngọt, giàu beta-caroten.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 25000, 'KG', 'Lâm Đồng', 'WINTER',
     'Trồng đất đỏ bazan, luân canh, thu hoạch thủ công.', 'Bảo quản ngăn mát, dùng trong 2 tuần.', 'AVAILABLE'),
  ('Khoai tây Đà Lạt', 'khoai-tay-da-lat', 'Khoai tây vỏ vàng, ruột bở, thích hợp chiên và nấu canh.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 32000, 'KG', 'Lâm Đồng', 'WINTER',
     'Canh tác theo VietGAP, đất được cải tạo hữu cơ.', 'Để nơi khô ráo, thoáng mát, tránh ánh sáng.', 'AVAILABLE'),
  ('Cải thìa hữu cơ', 'cai-thia-huu-co', 'Cải thìa non, thân trắng giòn, lá xanh mướt.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 18000, 'BUNDLE', 'Lâm Đồng', 'ALL_YEAR',
     'Canh tác hữu cơ, không thuốc trừ sâu hóa học.', 'Dùng trong 3 ngày, bảo quản ngăn mát.', 'AVAILABLE'),
  ('Nấm rơm tươi', 'nam-rom-tuoi', 'Nấm rơm tươi nguyên cây, ngọt nước, dùng nấu canh và xào.',
     'rau-cu-huu-co', 'vendor3@agrimarket.vn', 45000, 'TRAY', 'Sóc Trăng', 'ALL_YEAR',
     'Trồng trên rơm rạ sau thu hoạch lúa, quy trình hữu cơ.', 'Dùng trong 2 ngày, bảo quản ngăn mát.', 'AVAILABLE'),
  ('Thanh long ruột đỏ', 'thanh-long-ruot-do', 'Thanh long ruột đỏ mọng nước, vị ngọt đậm.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 45000, 'KG', 'Bình Thuận', 'SUMMER',
     'Chiếu đèn ra hoa trái vụ, thu hoạch đúng độ chín.', 'Bảo quản ngăn mát, dùng trong 7 ngày.', 'AVAILABLE'),
  ('Chôm chôm nhãn Bến Tre', 'chom-chom-nhan', 'Chôm chôm nhãn tróc vỏ, cơm giòn, ráo nước.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 38000, 'KG', 'Bến Tre', 'SUMMER',
     'Trồng theo VietGAP, bao trái hạn chế sâu bệnh.', 'Ăn ngon nhất trong 3 ngày, để ngăn mát.', 'SEASONAL'),
  ('Nhãn xuồng cơm vàng', 'nhan-xuong-com-vang', 'Nhãn xuồng cơm vàng dày, ngọt thanh, hạt nhỏ.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 55000, 'KG', 'Đồng Tháp', 'SUMMER',
     'Trồng theo GlobalGAP, thu hoạch đúng vụ.', 'Bảo quản ngăn mát, dùng trong 5 ngày.', 'SEASONAL'),
  ('Ổi lê Đài Loan', 'oi-le-dai-loan', 'Ổi lê giòn ít hạt, vị ngọt nhẹ, ăn cả vỏ.',
     'trai-cay-nhiet-doi', 'vendor2@agrimarket.vn', 30000, 'KG', 'Tiền Giang', 'ALL_YEAR',
     'Bao trái từ nhỏ, canh tác VietGAP.', 'Bảo quản ngăn mát, dùng trong 5 ngày.', 'AVAILABLE'),
  ('Xoài sấy dẻo', 'xoai-say-deo', 'Xoài cát sấy dẻo, ít đường, giữ vị tự nhiên.',
     'nong-san-che-bien', 'vendor2@agrimarket.vn', 75000, 'BAG', 'Đồng Tháp', 'ALL_YEAR',
     'Xoài chín cây sấy lạnh, không chất bảo quản.', 'Đóng kín sau khi mở, dùng trong 5 tháng.', 'AVAILABLE'),
  ('Gạo nếp cẩm hữu cơ', 'gao-nep-cam', 'Gạo nếp cẩm tím than, dẻo thơm, nấu xôi và chè.',
     'gao-ngu-coc-sach', 'vendor3@agrimarket.vn', 45000, 'KG', 'Sóc Trăng', 'ALL_YEAR',
     'Canh tác hữu cơ, không thuốc trừ cỏ.', 'Bảo quản nơi khô ráo, dùng trong 5 tháng.', 'AVAILABLE'),
  ('Combo Bếp Xanh Gia Đình 1 Tuần (5kg)', 'combo-bep-xanh-gia-dinh', 'Combo 5kg rau củ quả tuyển chọn: cải bẹ xanh, mồng tơi Đà Lạt hữu cơ, cà chua bi, tặng kèm sốt rau củ.',
     'rau-cu-huu-co', 'vendor1@agrimarket.vn', 195000, 'BOX', 'Lâm Đồng', 'ALL_YEAR',
     'Rau củ thu hái trong ngày từ các vườn VietGAP và hữu cơ của HTX.', 'Bảo quản ngăn mát, dùng trong 4 ngày.', 'AVAILABLE'),
  ('Mật ong hoa nhãn Hưng Yên', 'mat-ong-hoa-nhan', 'Mật ong nguyên chất từ hoa nhãn, vàng óng, ngọt dịu.',
     'dac-san-ocop', 'vendor3@agrimarket.vn', 160000, 'BOX', 'Hưng Yên', 'ALL_YEAR',
     'Khai thác thủ công, lọc thô, không pha đường.', 'Bảo quản nơi mát, không để tủ lạnh, dùng trong 12 tháng.', 'AVAILABLE'),
  ('Tiêu đen Phú Quốc', 'tieu-den-phu-quoc', 'Tiêu đen hạt chắc, cay thơm đặc trưng, đặc sản OCOP.',
     'dac-san-ocop', 'vendor3@agrimarket.vn', 95000, 'BAG', 'Kiên Giang', 'ALL_YEAR',
     'Trồng theo quy trình hữu cơ, phơi nắng tự nhiên.', 'Đóng kín, tránh ẩm, dùng trong 12 tháng.', 'AVAILABLE')
) AS v(name, slug, descr, cat_slug, vendor_email, price, unit, region, season, process, fresh, status)
JOIN categories c ON c.slug = v.cat_slug
JOIN users u ON u.email = v.vendor_email
ON CONFLICT (slug) DO NOTHING;

INSERT INTO product_media (product_id, url, media_type, is_primary, display_order, created_at)
SELECT p.id, v.url, 'IMAGE', true, 0, now()
FROM (VALUES
  ('ca-rot-da-lat',       'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80'),
  ('khoai-tay-da-lat',    'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80'),
  ('cai-thia-huu-co',     'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&q=80'),
  ('nam-rom-tuoi',        'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80'),
  ('thanh-long-ruot-do',  'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=500&q=80'),
  ('chom-chom-nhan',      'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=500&q=80'),
  ('nhan-xuong-com-vang', 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=500&q=80'),
  ('oi-le-dai-loan',      'https://images.unsplash.com/photo-1577234286642-fc512a5f8f11?w=500&q=80'),
  ('xoai-say-deo',        'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&q=80'),
  ('gao-nep-cam',         'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&q=80'),
  ('combo-bep-xanh-gia-dinh', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&q=80'),
  ('mat-ong-hoa-nhan',    'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500&q=80'),
  ('tieu-den-phu-quoc',   'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=500&q=80')
) AS v(slug, url)
JOIN products p ON p.slug = v.slug
WHERE NOT EXISTS (SELECT 1 FROM product_media m WHERE m.product_id = p.id);

INSERT INTO product_certifications (product_id, vendor_certification_id, scope_item, status, reviewed_at, created_at)
SELECT p.id, vc.id, left(p.name, 100), 'APPROVED', now(), now()
FROM (VALUES
  ('ca-rot-da-lat', 'VIETGAP'), ('khoai-tay-da-lat', 'VIETGAP'), ('cai-thia-huu-co', 'ORGANIC'),
  ('nam-rom-tuoi', 'ORGANIC'), ('thanh-long-ruot-do', 'VIETGAP'), ('chom-chom-nhan', 'VIETGAP'),
  ('nhan-xuong-com-vang', 'GLOBALGAP'), ('oi-le-dai-loan', 'VIETGAP'), ('xoai-say-deo', 'VIETGAP'),
  ('combo-bep-xanh-gia-dinh', 'VIETGAP'), ('gao-nep-cam', 'ORGANIC'), ('mat-ong-hoa-nhan', 'OCOP'), ('tieu-den-phu-quoc', 'OCOP')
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

INSERT INTO product_batches (product_id, batch_code, production_date, harvest_date, expiry_date,
                             quantity, remaining_quantity, status, created_at, updated_at)
SELECT p.id, 'LOT-' || upper(replace(p.slug, '-', '')), current_date - 3, current_date - 2,
       current_date + v.shelf_days, v.qty, v.qty, 'IN_STOCK', now(), now()
FROM (VALUES
  ('ca-rot-da-lat', 14, 300), ('khoai-tay-da-lat', 20, 400), ('cai-thia-huu-co', 4, 150),
  ('nam-rom-tuoi', 3, 80),    ('thanh-long-ruot-do', 10, 250), ('chom-chom-nhan', 5, 200),
  ('nhan-xuong-com-vang', 6, 180), ('oi-le-dai-loan', 7, 220), ('xoai-say-deo', 150, 120),
  ('combo-bep-xanh-gia-dinh', 4, 100), ('gao-nep-cam', 150, 500),  ('mat-ong-hoa-nhan', 365, 100), ('tieu-den-phu-quoc', 365, 150)
) AS v(slug, shelf_days, qty)
JOIN products p ON p.slug = v.slug
ON CONFLICT (batch_code) DO NOTHING;

-- ---------- 5. Nhật ký canh tác + mã QR truy xuất (một số sản phẩm tiêu biểu) ----------
INSERT INTO farming_logs (batch_id, activity_date, activity_type, description, created_at)
SELECT b.id, current_date - v.days_ago, v.activity, v.descr, current_date
FROM (VALUES
  ('ca-chua-bi-cherry-da-lat', 95, 'SOWING',       'Gieo hạt giống cà chua bi F1 trong khay ươm, nhà màng.'),
  ('ca-chua-bi-cherry-da-lat', 70, 'FERTILIZING',  'Bón lót phân hữu cơ vi sinh, chuyển cây ra luống.'),
  ('ca-chua-bi-cherry-da-lat', 45, 'PEST_CONTROL', 'Phun chế phẩm sinh học phòng sâu bệnh, đúng thời gian cách ly.'),
  ('ca-chua-bi-cherry-da-lat', 15, 'WATERING',     'Tưới nhỏ giọt kết hợp dinh dưỡng giai đoạn nuôi trái.'),
  ('ca-chua-bi-cherry-da-lat',  2, 'HARVESTING',   'Thu hoạch thủ công buổi sáng, chọn trái chín đỏ đều.'),
  ('ca-chua-bi-cherry-da-lat',  2, 'PACKAGING',    'Đóng hộp 400g, kiểm tra chất lượng trước khi giao.'),
  ('sau-rieng-ri6',           180, 'FERTILIZING',  'Bón phân hữu cơ sau thu hoạch vụ trước.'),
  ('sau-rieng-ri6',           110, 'PEST_CONTROL', 'Kiểm soát rầy và nấm bệnh theo quy trình GlobalGAP.'),
  ('sau-rieng-ri6',            60, 'WATERING',     'Điều tiết nước giai đoạn nuôi trái.'),
  ('sau-rieng-ri6',             2, 'HARVESTING',   'Cắt trái đúng độ chín 85%, xử lý và đóng thùng.'),
  ('gao-st25',                150, 'SOWING',       'Gieo sạ giống lúa ST25 trên ruộng lúa - tôm.'),
  ('gao-st25',                100, 'FERTILIZING',  'Bón phân hữu cơ, không dùng thuốc trừ cỏ hóa học.'),
  ('gao-st25',                 30, 'WEEDING',      'Làm cỏ thủ công và quản lý nước ruộng.'),
  ('gao-st25',                  2, 'HARVESTING',   'Thu hoạch bằng máy gặt, phơi và xay xát trong ngày.'),
  ('bong-cai-xanh-baby',       70, 'SOWING',       'Gieo cây giống bông cải xanh baby.'),
  ('bong-cai-xanh-baby',       40, 'FERTILIZING',  'Bón phân hữu cơ vi sinh.'),
  ('bong-cai-xanh-baby',        2, 'HARVESTING',   'Thu hoạch bông đạt kích thước chuẩn, làm lạnh nhanh.')
) AS v(slug, days_ago, activity, descr)
JOIN products p ON p.slug = v.slug
JOIN product_batches b ON b.batch_code = 'LOT-' || upper(replace(p.slug, '-', ''))
WHERE NOT EXISTS (
  SELECT 1 FROM farming_logs f WHERE f.batch_id = b.id AND f.activity_type = v.activity AND f.description = v.descr
);

INSERT INTO traceability_records (batch_id, qr_code, description, created_at)
SELECT b.id, 'TRACE-' || b.batch_code, 'Truy xuất nguồn gốc lô ' || b.batch_code || ' - ' || p.name, now()
FROM product_batches b
JOIN products p ON p.id = b.product_id
WHERE NOT EXISTS (SELECT 1 FROM traceability_records t WHERE t.batch_id = b.id);

COMMIT;
