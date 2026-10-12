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

> Nếu máy đã cài PostgreSQL riêng, cổng 5432 sẽ bị chiếm và backend nối nhầm vào DB đó. Đặt `DB_PORT=5433` trong `.env` để container dùng cổng 5433.
