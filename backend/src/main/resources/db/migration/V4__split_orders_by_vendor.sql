-- =====================================================================
-- V4: tách đơn hàng theo nhà vườn (vendor_orders).
-- Hibernate đã tạo bảng vendor_orders và cột order_items.vendor_order_id.
-- File này tách các đơn CŨ (đặt trước khi có tính năng) thành đơn con theo nhà vườn của sản phẩm,
-- để nhà vườn thấy được đơn cũ và mọi đơn đều xử lý theo một cách.
--   - Đơn chỉ có 1 nhà vườn: đơn con mang nguyên tiền hàng / giảm giá / phí ship / trạng thái của đơn.
--   - Đơn nhiều nhà vườn: giảm giá chia theo tỉ lệ tiền hàng (làm tròn đến đồng), phí ship cũ (tính 1 lần cho cả đơn)
--     gán cho đơn con đầu tiên. Trạng thái đơn con = trạng thái đơn.
-- Chạy lại an toàn: chỉ xử lý đơn chưa có đơn con.
-- =====================================================================

INSERT INTO vendor_orders (order_id, vendor_id, vendor_name, code, status, subtotal, discount_amount, shipping_fee,
                           total_amount, cancelled_by, created_at, updated_at)
WITH grp AS (
    SELECT oi.order_id,
           p.vendor_id,
           SUM(oi.line_total) AS subtotal,
           ROW_NUMBER() OVER (PARTITION BY oi.order_id ORDER BY MIN(oi.id)) AS seq,
           COUNT(*) OVER (PARTITION BY oi.order_id) AS n
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE NOT EXISTS (SELECT 1 FROM vendor_orders x WHERE x.order_id = oi.order_id)
    GROUP BY oi.order_id, p.vendor_id
), calc AS (
    SELECT g.*,
           o.order_code,
           o.status,
           o.created_at,
           CASE WHEN g.n = 1 THEN o.discount_amount
                ELSE ROUND(o.discount_amount * g.subtotal / NULLIF(o.subtotal, 0), 0) END AS discount,
           CASE WHEN g.n = 1 OR g.seq = 1 THEN o.shipping_fee ELSE 0 END AS shipping
    FROM grp g
    JOIN orders o ON o.id = g.order_id
)
SELECT c.order_id,
       c.vendor_id,
       COALESCE(v.name, 'Nông Sản Việt'),
       c.order_code || '-' || c.seq,
       c.status,
       c.subtotal,
       COALESCE(c.discount, 0),
       c.shipping,
       c.subtotal - COALESCE(c.discount, 0) + c.shipping,
       CASE WHEN c.status = 'CANCELLED' THEN 'ADMIN' END,
       c.created_at,
       c.created_at
FROM calc c
LEFT JOIN vendors v ON v.id = c.vendor_id;

UPDATE order_items oi
SET vendor_order_id = vo.id
FROM products p, vendor_orders vo
WHERE oi.vendor_order_id IS NULL
  AND p.id = oi.product_id
  AND vo.order_id = oi.order_id
  AND vo.vendor_id IS NOT DISTINCT FROM p.vendor_id;
