-- Cập nhật ảnh sản phẩm cho khớp tên sản phẩm (ảnh nằm ở frontend/public/products/).
-- Nguồn ảnh: Wikimedia Commons, xem frontend/public/products/CREDITS.md.
-- Chạy lại nhiều lần an toàn.

BEGIN;

UPDATE product_media SET url = '/products/p1.jpg' WHERE product_id = 1 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p2.jpg' WHERE product_id = 2 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p5.jpg' WHERE product_id = 5 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p6.jpg' WHERE product_id = 6 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p7.jpg' WHERE product_id = 7 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p8.jpg' WHERE product_id = 8 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p9.jpg' WHERE product_id = 9 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p10.jpg' WHERE product_id = 10 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p11.jpg' WHERE product_id = 11 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p12.jpg' WHERE product_id = 12 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p13.jpg' WHERE product_id = 13 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p14.jpg' WHERE product_id = 14 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p15.jpg' WHERE product_id = 15 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p16.jpg' WHERE product_id = 16 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p17.jpg' WHERE product_id = 17 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p18.jpg' WHERE product_id = 18 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p19.jpg' WHERE product_id = 19 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p20.jpg' WHERE product_id = 20 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p21.jpg' WHERE product_id = 21 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p22.jpg' WHERE product_id = 22 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p23.jpg' WHERE product_id = 23 AND media_type = 'IMAGE';
UPDATE product_media SET url = '/products/p24.jpg' WHERE product_id = 24 AND media_type = 'IMAGE';

-- Ảnh chụp lại trong các dòng đơn hàng demo cũng đổi theo
UPDATE order_items i SET image_url = m.url
FROM product_media m
WHERE m.product_id = i.product_id AND m.media_type = 'IMAGE' AND m.url LIKE '/products/%'
  AND (i.image_url IS NULL OR i.image_url NOT LIKE '/products/%');

COMMIT;
