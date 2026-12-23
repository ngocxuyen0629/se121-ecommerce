# Agricultural E-commerce Backend

Backend service for the project **"Phát triển hệ thống bán hàng nông sản trực tuyến - tích hợp AI"**.

The system provides RESTful APIs for an online agricultural products marketplace, including user management, product management, shopping cart, orders, payments, inventory, product traceability, and AI-powered features.

---

## 1. Project Overview

The project aims to develop an online platform connecting agricultural producers/vendors with consumers.

The backend is responsible for:

- User authentication and authorization
- User and profile management
- Agricultural product management
- Product categories
- Shopping cart
- Orders and order processing
- Payment integration
- Inventory management
- Product traceability
- Reviews and ratings
- Voucher and promotion management
- Recommendation features
- AI chatbot integration
- Admin management and statistics

---

## 2. Technology Stack

### Backend

- Java 21
- Spring Boot
- Spring Web
- Spring Data JPA
- Spring Security
- JWT
- Maven

### Database

- MySQL

### AI

The system is planned to support:

- Product recommendation
- AI chatbot
- LLM API integration

### Development Tools

- Visual Studio Code
- Git
- GitHub
- Postman
- Figma

---

## 3. Project Architecture

The backend follows a layered architecture:

```text
Client / Frontend
        |
        | HTTP / REST API
        v
+----------------------+
|     Controller       |
+----------------------+
        |
        v
+----------------------+
|       Service        |
+----------------------+
        |
        v
+----------------------+
|     Repository       |
+----------------------+
        |
        v
+----------------------+
|       MySQL          |
+----------------------+

---

## Database dùng chung (Docker trên server)

Cả nhóm kết nối chung một PostgreSQL chạy bằng Docker trên server; không ai chạy DB local và không còn seeder trong code.

**Trên server (làm một lần):**

```bash
git clone <repo> && cd <repo>
cp .env.example .env        # đặt DB_PASSWORD mạnh
docker compose up -d
```

Mở port 5432 trên firewall/security group, ưu tiên chỉ cho IP của các thành viên.

**Trên máy mỗi thành viên:** trong `.env` (thư mục gốc hoặc `backend/`) trỏ tới server, không cần chạy `docker compose`:

```env
DB_HOST=<ip-hoặc-domain-server>
DB_PORT=5432
DB_NAME=agri_ecommerce_db
DB_USERNAME=postgres
DB_PASSWORD=<mật khẩu do nhóm thống nhất>
```

Lưu ý khi dùng chung:
- Schema do Hibernate (`ddl-auto=update`) tự cập nhật khi bất kỳ ai chạy backend, nên cần merge code entity trước khi chạy để tránh lệch bảng.
- Những thay đổi Hibernate không tự làm được (chuyển dữ liệu, xóa cột cũ...) là migration Flyway trong [backend/src/main/resources/db/migration](backend/src/main/resources/db/migration). Backend tự chạy file mới đúng một lần khi khởi động (sau khi Hibernate cập nhật bảng) và ghi vào bảng `flyway_schema_history`; không cần chạy tay. Xem quy ước trong `FlywayConfig.java`.
- Migration chạy lên DB chung ngay khi một người chạy backend bản mới, nên cả nhóm cần pull code mới trước khi chạy tiếp (code cũ có thể không còn khớp với DB, vd V1 đã bỏ cột `users.role`). Không sửa file `V*.sql` đã chạy; muốn đổi thì thêm file version mới.
- Dữ liệu là chung: xóa/sửa dữ liệu sẽ ảnh hưởng cả nhóm. Backup: `docker exec agri-postgres pg_dump -U $DB_USERNAME $DB_NAME > backup.sql`.

### Nạp dữ liệu demo

Schema do Spring Boot tạo, file [db/seed/seed.sql](db/seed/seed.sql) chỉ chèn dữ liệu (chạy lại nhiều lần an toàn). Thứ tự: chạy backend một lần để tạo bảng, rồi:

```bash
docker exec -i agri-postgres psql -U <DB_USERNAME> -d <DB_NAME> < db/seed/seed.sql
```

Gồm 5 danh mục, 12 sản phẩm (kèm ảnh, chứng nhận, lô hàng), 3 voucher (`WELCOME10`, `GIAM30K`, `FRESH20`) và các tài khoản:

| Email | Mật khẩu | Vai trò |
|---|---|---|
| admin@agrimarket.vn | Admin@123 | ADMIN |
| customer@agrimarket.vn | Customer@123 | CUSTOMER (có 2 địa chỉ) |
| vendor1..3@agrimarket.vn | Vendor@123 | VENDOR |

Chỉ dùng cho demo, đổi mật khẩu khi triển khai thật.

File [db/seed/seed-details.sql](db/seed/seed-details.sql) (chạy sau `seed.sql`, cùng lệnh nạp) bổ sung chi tiết hồ sơ, thêm `customer2..5@agrimarket.vn` (mật khẩu `Customer@123`), 12 sản phẩm nữa, nhật ký canh tác, mã QR truy xuất và lịch sử điểm thưởng.

File [db/seed/seed-reviews.sql](db/seed/seed-reviews.sql) (Sprint 5, chạy sau `seed-details.sql` và sau khi backend đã tạo bảng `reviews`) thêm 4 đơn `DELIVERED` demo và vài đánh giá mẫu; `customer@agrimarket.vn` đã nhận hàng sản phẩm id 4, 5, 8 nhưng chưa đánh giá để thử viết đánh giá. File [db/seed/seed-product-images.sql](db/seed/seed-product-images.sql) đổi ảnh sản phẩm sang các file trong `frontend/public/products/` (nguồn ảnh ở `CREDITS.md`).

### Truy xuất nguồn gốc & QR (Sprint 5)

- Công khai: `GET /api/v1/traceability/{mã}` (mã QR `TRACE-...` hoặc mã lô), `GET /api/v1/traceability/products/{productId}`, `GET /api/v1/traceability/{mã}/qr.png?size=320`.
- Đánh giá: `GET /api/v1/products/{id}/reviews`, `GET /api/v1/reviews/eligibility?productId=`, `POST /api/v1/reviews/products/{id}` (chỉ khách có đơn `DELIVERED`, mỗi sản phẩm một lần).
- Nhà vườn (JWT VENDOR) tạo/sửa lô hàng, nhật ký canh tác và nộp chứng nhận trong Kênh người bán: `/api/v1/vendor/batches`, `/vendor/batches/{id}/farming-logs`, `/vendor/farming-logs/{id}`, `/vendor/me/certifications`.
- Admin (JWT ADMIN) chỉ xem và duyệt: `GET /api/v1/admin/batches`, `GET /admin/batches/{id}/farming-logs`, `GET /admin/certifications`, `PATCH /admin/certifications/{id}/review`, `GET /admin/product-certifications`, `PATCH /admin/product-certifications/{id}/review`.
- Mã QR trỏ tới `${FRONTEND_URL}/trace/<mã>`. Mặc định `http://localhost:5173`; muốn quét bằng điện thoại thì đặt `FRONTEND_URL` thành IP trong mạng LAN hoặc link đã deploy.

> Nếu máy đã cài PostgreSQL riêng, cổng 5432 sẽ bị chiếm và backend nối nhầm vào DB đó. Đặt `DB_PORT=5433` trong `.env` để container dùng cổng 5433.

### AI chatbot & gợi ý sản phẩm (Sprint 7)

Phần AI nằm trong thư mục [ai/](ai/) (service Node.js riêng, port 8090), hướng dẫn chi tiết ở [ai/README.md](ai/README.md). Tóm tắt:

```bash
cd ai && npm install && npm start     # cần backend đang chạy; điền OPENAI_API_KEY trong .env
```

- Chatbot dùng LLM với tool-calling, chỉ gọi API backend bằng JWT của khách, không truy cập DB trực tiếp.
- Gợi ý sản phẩm content-based theo danh mục, vùng miền, mùa vụ: `GET /products/{id}/recommendations`, `GET /recommendations` (qua AI service).
- Bộ lọc `region` của `GET /api/v1/products` tự hiểu địa danh (vd `Đà Lạt` → `Lâm Đồng`) nhờ `RegionResolver`.
- Frontend: widget chat ở `frontend/src/components/ai/`, trỏ tới AI service bằng `VITE_AI_BASE_URL` (mặc định `http://localhost:8090`).

### Kiểm thử & bảo mật (Sprint 8)

Bộ test E2E (khách, admin, AI), bảo mật, hiệu năng và UI nằm trong [tests/](tests/), chạy trên DB Postgres cục bộ tách biệt: xem [tests/README.md](tests/README.md). Kết quả, danh sách lỗi đã sửa và khoảng trống còn lại: [docs/SPRINT8_TEST_REPORT.md](docs/SPRINT8_TEST_REPORT.md).

Test backend (`cd backend && ./mvnw test`) dùng mock nên không cần DB; riêng `BackendApplicationTests` (nạp context) chỉ chạy khi đã đặt biến môi trường DB (`DB_PASSWORD`, ...), không thì bị bỏ qua.

Biến môi trường mới của backend (đều có mặc định, xem [.env.example](.env.example)):

- `JWT_SECRET` phải là chuỗi **Base64** (≥ 32 byte).
- `CORS_ALLOWED_ORIGINS` (và `FRONTEND_URL`): chỉ các origin này được gọi API; production phải đặt domain frontend thật.
- `LOGIN_MAX_FAILURES` (mặc định 5), `LOGIN_WINDOW_MINUTES` (mặc định 15): sai mật khẩu quá số lần này trong khoảng đó thì chặn đăng nhập email đó (429).
- `CACHE_TTL_SECONDS`, `CACHE_WARMUP`, `DB_POOL_SIZE`: cache API đọc công khai và pool kết nối DB.
- API mới: `POST /api/v1/auth/logout` (thu hồi refresh token). Đăng ký công khai không còn nhận vai trò `ADMIN`; trạng thái đơn chỉ chuyển theo vòng đời PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED (hủy được trước khi giao).

### Thanh toán chuyển khoản (VietQR)

Đơn chọn `BANK_TRANSFER` tự có **nội dung chuyển khoản duy nhất** (`NSV` + mã đơn) và **mã VietQR** (chuẩn NAPAS 247, số tiền và nội dung điền sẵn) trong `payment` của kết quả tạo đơn và chi tiết đơn. Tiền về được xác nhận bằng webhook, hoặc admin xác nhận thủ công.

| API | Mô tả |
|---|---|
| `POST /api/v1/orders` | Header `Idempotency-Key` (tùy chọn, 8-64 ký tự): gửi lại cùng khóa trả về đúng đơn đã tạo (200, `Idempotent-Replayed: true`); cùng khóa nhưng nội dung khác trả 409 |
| `GET /api/v1/orders/{id}/payment` | Tài khoản nhận, nội dung chuyển khoản, QR (chủ đơn) |
| `POST /api/v1/payments/bank-transfer/webhook` | Ngân hàng/cổng thanh toán báo tiền về. Header `X-Webhook-Secret`; body `{ transactionId, amount, content, accountNumber? }`. Idempotent theo `transactionId`; luôn trả 200 kèm `result` (`PAID`, `DUPLICATE`, `ALREADY_PAID`, `AMOUNT_MISMATCH`, `ORDER_CANCELLED`, `UNKNOWN_ORDER`, `IGNORED`, `WRONG_ACCOUNT`) |
| `PUT /api/v1/admin/orders/{id}/payment/confirm` | Admin xác nhận thủ công (idempotent) |

Biến môi trường: `BANK_BIN` (mã BIN 6 số của ngân hàng theo NAPAS), `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`, `BANK_NAME`, `PAYMENT_WEBHOOK_SECRET`. Để trống thì chuyển khoản tạm ngưng và webhook bị từ chối. Cần đăng ký dịch vụ webhook (SePay, Casso, payOS...) trỏ về endpoint trên với đúng khóa bí mật.

Đảm bảo idempotency: mã giao dịch ngân hàng là `unique` trong DB, dòng thanh toán bị khóa khi xác nhận nên các webhook trùng/đồng thời chỉ ghi nhận một lần; đơn chuyển khoản chưa thanh toán không chuyển sang xử lý/giao được.
