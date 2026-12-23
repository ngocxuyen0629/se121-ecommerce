-- =====================================================================
-- V3: phân loại sản phẩm (product_variants), mỗi phân loại có giá riêng.
-- Hibernate đã tạo bảng product_variants và cột cart_items.variant_id, order_items.variant_id/variant_name.
-- File này gỡ ràng buộc unique cũ (cart_id, product_id) của giỏ hàng: cùng 1 sản phẩm giờ có thể
-- nằm nhiều dòng, mỗi dòng 1 phân loại (CartService tự gộp dòng trùng sản phẩm + phân loại).
-- Chạy an toàn trên DB cũ, DB mới tinh và DB đã sửa tay.
-- =====================================================================

DO $$
DECLARE
    con RECORD;
BEGIN
    FOR con IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE t.relname = 'cart_items'
          AND n.nspname = current_schema()
          AND c.contype = 'u'
          AND (SELECT array_agg(a.attname::text ORDER BY a.attname)
               FROM unnest(c.conkey) AS k(attnum)
               JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum)
              = ARRAY['cart_id', 'product_id']
    LOOP
        EXECUTE format('ALTER TABLE cart_items DROP CONSTRAINT %I', con.conname);
    END LOOP;
END $$;
