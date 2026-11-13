# Kiểm thử hệ thống (Sprint 8)

Bộ test tích hợp chạy trên **DB Postgres cục bộ tách biệt** (Docker, cổng 5544), tuyệt đối không đụng DB dùng chung của nhóm. `lib/api.js` từ chối chạy nếu `API_URL` không phải localhost (trừ khi đặt `ALLOW_REMOTE=1`).

| Thư mục | Nội dung | Lệnh |
|---|---|---|
| `e2e/customer.test.js` | Luồng khách: đăng ký → đăng nhập → profile/địa chỉ → tìm kiếm/lọc → chi tiết → QR → giỏ hàng → voucher → checkout → đơn → admin giao hàng → đánh giá | `npm run test:e2e` |
| `e2e/admin.test.js` | Luồng admin: danh mục, sản phẩm, voucher (hết hạn/hết lượt), vòng đời đơn, xem lô/nhật ký truy xuất (dữ liệu tạo qua API nhà vườn), duyệt chứng nhận và kiểm tra API ghi của admin đã gỡ (404/405). Dashboard, tồn kho, quản lý user là `todo` (chưa có API) | `npm run test:e2e` |
| `e2e/ai.test.js` | AI service thật + backend thật + LLM giả: chatbot, tra đơn theo JWT, recommendation, LLM sập, AI sập mà core flow vẫn chạy | `npm run test:e2e` |
| `e2e/payment.test.js` | Chuyển khoản: QR mỗi đơn (CRC/số tiền/nội dung), webhook (khóa bí mật, thiếu/lệch tiền, đơn hủy), idempotency (webhook trùng và đồng thời, `Idempotency-Key`), xác nhận thủ công. Backend test cần `BANK_*` và `PAYMENT_WEBHOOK_SECRET=test-webhook-secret` | `npm run test:e2e` |
| `e2e/vendor-orders.test.js` | Tách đơn theo nhà vườn: preview chia nhóm + phí ship riêng, mỗi nhà vườn một đơn con, nhà vườn chỉ thấy/sửa phần của mình, hủy một phần (bắt buộc lý do, giảm tiền COD / hoàn tiền nếu đã chuyển khoản), quyền đánh giá theo phần đã giao. Cần backend có `BANK_*` như payment | `npm run test:e2e` |
| `security/security.test.js` | JWT (giả mạo, alg=none, hết hạn), phân quyền, leo thang đặc quyền, IDOR, validate đầu vào, SQLi/XSS, BCrypt, rò rỉ thông tin, CORS, chống dò mật khẩu, race condition | `npm run test:security` |
| `perf/load.js` | 50 và 100 người dùng đồng thời: độ trễ trung bình/p95/p99, req/s, tỉ lệ lỗi | `npm run test:perf` |
| `perf/latency-proxy.js` | Proxy TCP thêm độ trễ giữa backend và DB để mô phỏng DB ở xa | xem bên dưới |
| `ui/payment-ui.mjs` | Trang đặt hàng thành công hiện QR chuyển khoản và tự cập nhật "Đã nhận thanh toán" khi webhook báo tiền về | `node ui/payment-ui.mjs` |
| `ui/smoke.mjs` | Edge/Chrome headless (DevTools Protocol): trang hiển thị dữ liệu thật, không lỗi console/API, thời gian hiển thị < 3s | `node ui/smoke.mjs` |

## Chạy

Yêu cầu: Docker, Java 21, Node ≥ 20.12 (không cần `npm install`, chỉ dùng thư viện chuẩn).

```bash
# 1. DB test cục bộ (dữ liệu nằm trong RAM, mất khi dừng container)
docker compose -f tests/docker-compose.test.yml up -d --wait

# 2. Backend trỏ vào DB test, cổng 8081. JWT_SECRET phải là chuỗi Base64 (>= 32 byte)
export JWT_SECRET="$(python -c "import os,base64;print(base64.b64encode(os.urandom(48)).decode())")"
export DB_HOST=localhost DB_PORT=5544 DB_NAME=agri_test DB_USERNAME=postgres DB_PASSWORD=test DB_PARAMS= SERVER_PORT=8081
(cd backend && mvn spring-boot:run)        # chạy xong lần đầu để Hibernate tạo bảng

# 3. Nạp dữ liệu demo (terminal khác)
for f in seed seed-details seed-reviews seed-product-images; do
  docker exec -i agri-postgres-test psql -U postgres -d agri_test < db/seed/$f.sql
done

# 4. Chạy test
cd tests && npm test            # e2e + security (69 test, 3 todo)
npm run test:perf               # tải 50 và 100 người dùng
```

`e2e/ai.test.js` tự khởi động AI service (`ai/`, cổng 8091) và LLM giả (cổng 8092).

### Hiệu năng với DB ở xa

Production dùng DB hosting (đo thực tế ~0,3s mỗi truy vấn), nên số liệu trên DB cục bộ rất lạc quan. Thêm độ trễ giữa backend và DB:

```bash
node perf/latency-proxy.js 5545 5544 150        # trễ 150ms mỗi chiều (RTT ≈ 300ms)
# chạy backend thứ hai với DB_PORT=5545 SERVER_PORT=8082, rồi:
API_URL=http://localhost:8082/api/v1 npm run test:perf
```

### UI smoke trên trình duyệt thật

```bash
# build frontend trỏ vào backend test và phục vụ ở cổng 4173
cd frontend
VITE_API_BASE_URL=http://localhost:8082/api/v1 VITE_AI_BASE_URL=http://localhost:8090 npx vite build --outDir /tmp/web-dist
npx vite preview --outDir /tmp/web-dist --port 4173 --strictPort
# backend test cần cho phép origin này: CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:4173
cd ../tests && WEB_URL=http://localhost:4173 API_URL=http://localhost:8082/api/v1 SHOT_DIR=./shots node ui/smoke.mjs
```

Biến môi trường: `RUNS` (số lượt đo mỗi trang, mặc định 3), `BROWSER_PATH`, `SHOT_DIR` (lưu ảnh chụp từng trang).
