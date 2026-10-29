# Báo cáo kiểm thử Sprint 8 – Integration & Testing

Phạm vi theo kế hoạch: Customer E2E, Admin E2E, Security, Performance, Bug Fixing. Toàn bộ test chạy trên DB Postgres cục bộ tách biệt (`tests/docker-compose.test.yml`), không đụng DB dùng chung. Cách chạy: [tests/README.md](../tests/README.md).

## 1. Kết quả tổng hợp

| Hạng mục | Kết quả |
|---|---|
| Backend unit/integration (JUnit) | 43/43 pass |
| AI service (Node) | 25/25 pass |
| E2E khách hàng (16 bước, từ đăng ký tới đánh giá) | 16/16 pass |
| E2E admin | 10/10 pass, **3 `todo`** (Dashboard, Tồn kho, Quản lý người dùng: chưa có API) |
| E2E AI (AI thật + backend thật + LLM giả) | 9/9 pass |
| Security (31 kịch bản) | 31/31 pass sau khi sửa (14 lỗi ở lần chạy đầu) |
| UI trên trình duyệt thật (11 trang) | 11/11 pass: dữ liệu hiển thị, 0 lỗi console/API |
| Hiệu năng 50/100 người dùng đồng thời | Đạt mục tiêu (xem mục 3), 0% lỗi |

Lần chạy đầu (baseline) có 17/68 test fail, toàn bộ nguyên nhân đã được phân loại ở mục 2.

## 2. Lỗi tìm thấy và đã sửa

| ID | Mức | Mô tả | Cách sửa | Test |
|---|---|---|---|---|
| SEC-01 | **P0** | `POST /auth/register` nhận `role` từ client: gửi `"role":"ADMIN"` tạo được tài khoản **ADMIN** (leo thang đặc quyền) | Chỉ cho `CUSTOMER`/`VENDOR`, còn lại trả 403 | `security: Không thể tự đăng ký quyền ADMIN`, `AuthServiceTest` |
| PERF-01 | **P0** | Với DB ở xa (RTT 300ms) hệ thống chỉ đạt 4,8 req/s: trung bình 8,3s (50 user), 14,7s (100 user), vượt xa mục tiêu 3s | Cache Caffeine cho API đọc công khai (sản phẩm, danh mục, truy xuất, đánh giá) có xóa cache khi ghi, nạp sẵn cache khi khởi động, `@EntityGraph` giảm truy vấn, cache `UserDetails` 30s | `tests/perf/load.js` |
| SEC-02 | P1 | Đăng nhập sai mật khẩu trả 400, email không tồn tại trả 401: kẻ tấn công dò được email nào đã đăng ký | Cả hai trả 401 cùng thông điệp | `security`, `AuthServiceTest` |
| SEC-03 | P1 | Không giới hạn số lần đăng nhập sai (dò mật khẩu) | `LoginAttemptService`: 10 lần sai/15 phút theo email thì 429 (cấu hình `LOGIN_MAX_FAILURES`, `LOGIN_WINDOW_MINUTES`) | `security`, `LoginAttemptServiceTest` |
| SEC-04 | P1 | CORS `Access-Control-Allow-Origin: *`: trang web lạ gọi được API bằng trình duyệt người dùng | Chỉ cho origin trong `CORS_ALLOWED_ORIGINS` + `FRONTEND_URL` | `security: Origin lạ KHÔNG được phép` |
| SEC-05 | P1 | Lỗi 500 trả `ex.getMessage()` ra client (SQL, tên lớp, chi tiết parser) | Thông báo chung, chi tiết chỉ ghi log server | `security`, `GlobalExceptionHandlerTest` |
| SEC-06 | P1 | Kế hoạch Sprint 1 yêu cầu Logout nhưng không có API; refresh token vẫn dùng được sau khi đăng xuất | `POST /auth/logout` thu hồi refresh token; frontend gọi khi đăng xuất và xóa lịch sử chat | `security: Đăng xuất thu hồi refresh token` |
| BUG-01 | P1 | Dữ liệu sai định dạng trả 500 thay vì 400: JSON hỏng, enum sai, tham số sai kiểu, chuỗi quá dài (lỗi DB), số lượng khổng lồ (tràn số) | Handler cho các ngoại lệ này (400), giới hạn độ dài ở DTO, số lượng tối đa 1000 mỗi sản phẩm | `security: Kiểm tra dữ liệu đầu vào` |
| BUG-02 | P1 | Đường dẫn không tồn tại / method không hỗ trợ trả 500 | Trả 404 / 405 | `GlobalExceptionHandlerTest` |
| BUG-03 | P1 | Xóa danh mục chỉ còn sản phẩm đã xóa mềm trả 500 (vi phạm khóa ngoại) | Trả 400 kèm lý do rõ ràng | `admin: 9` |
| BUG-04 | P1 | Admin đổi trạng thái đơn tùy ý (DELIVERED → PENDING, nhảy cóc, đổi đơn đã hủy) | Quy tắc chuyển trạng thái: PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED, được hủy trước khi giao | `admin: 9b`, `OrderStatusTransitionTest` |
| BUG-05 | P1 | Trang chi tiết sản phẩm hiển thị nhầm sản phẩm mẫu khi id chưa có dữ liệu mẫu | Trạng thái loading/lỗi, remount theo id (đã sửa ở Sprint 7) | UI smoke |

Đã kiểm tra và **không** có lỗi: JWT giả mạo/`alg=none`/payload bị sửa/hết hạn, phân quyền khách/vendor trên API admin, IDOR (đơn, địa chỉ, giỏ hàng của người khác), khách tự đổi trạng thái đơn, SQL injection, mật khẩu BCrypt và không lộ trong response, giá/tổng tiền do client gửi bị bỏ qua, race condition (8 yêu cầu đặt hàng đồng thời chỉ tạo 1 đơn; voucher giới hạn lượt không bị vượt khi 6 khách dùng đồng thời), voucher hết hạn/chưa tới hạn/hết lượt, AI sập hoặc LLM sập không ảnh hưởng core flow.

## 3. Hiệu năng

Mục tiêu kế hoạch: tải trang trung bình < 3s, chịu 50–100 người dùng đồng thời.

Mô hình tải: mỗi người dùng ảo duyệt web liên tục (danh mục, danh sách, lọc, tìm kiếm, chi tiết, đánh giá, truy xuất) với thời gian suy nghĩ ~200ms, 15–20 giây mỗi mức.

| Môi trường | Người dùng | Trung bình | p95 | p99 | req/s | Lỗi |
|---|---|---|---|---|---|---|
| DB cục bộ (độ trễ ~0) | 50 | 12ms | 25ms | 69ms | 231 | 0% |
| DB cục bộ | 100 | 12ms | 25ms | 40ms | 463 | 0% |
| **DB ở xa (RTT 300ms), trước tối ưu** | 50 | **8.255ms** | **10.838ms** | 11.179ms | 4,8 | 0% |
| **DB ở xa, trước tối ưu** | 100 | **14.675ms** | **20.843ms** | 22.149ms | 4,8 | 0% |
| DB ở xa, sau tối ưu | 50 | 182ms | 1.030ms | ~4,8s (cache nguội) | 127 | 0% |
| DB ở xa, sau tối ưu | 100 | 43ms | 81ms | 1.241ms | 383 | 0% |

Một người dùng đơn lẻ với DB ở xa trước tối ưu: danh mục 0,94s, danh sách sản phẩm 2,9s, chi tiết 1,6s.

UI thật (Edge headless, DB RTT 300ms, 3 lượt/trang, trung vị): trang chủ 612ms, danh sách 467ms, tìm kiếm 583ms, chi tiết 776ms, truy xuất QR 472ms, giỏ hàng 405ms, thanh toán 2.308ms, hồ sơ 419ms, admin 400ms. Trung bình 623ms. Các lượt đầu khi cache còn nguội có thể lên 2–3,6s.

Giới hạn cần biết: p99 vẫn cao khi cache nguội (sau deploy, sau khi hết TTL 60s, hoặc với từ khóa tìm kiếm chưa ai tìm). Cache nằm trong bộ nhớ của từng instance và hết hạn sau TTL nên dữ liệu có thể cũ tối đa 60s trong trường hợp hiếm gặp đọc chen giữa lúc ghi. Các trang cần đăng nhập (giỏ hàng, thanh toán, hồ sơ) không cache được theo người dùng nên vẫn tốn nhiều round-trip. Chưa đo trên hạ tầng deploy thật (Render/Railway) và trình duyệt thiết bị di động.

## 4. Khoảng trống so với kế hoạch (chưa làm, cần quyết định)

Đây là tính năng của các sprint trước chưa hoàn thành, không phải lỗi tìm thấy ở Sprint 8. Do Feature Freeze nên chưa tự ý làm; các mục thuộc nhóm P0/P1 trong kế hoạch.

| ID | Ưu tiên (theo kế hoạch) | Hiện trạng |
|---|---|---|
| GAP-01 | P1 Dashboard (Sprint 6) | Không có API. Trang quản trị hiển thị **số liệu giả** (ví dụ "1.420 đơn", "348.920.000đ" trong khi DB có 4 đơn). DoD Sprint 6 "Dashboard lấy dữ liệu thật" chưa đạt |
| GAP-02 | **P0** Inventory (Sprint 4) | Không có API tồn kho; đặt hàng **không trừ kho** nên có thể bán vượt số lượng; chưa có cảnh báo sắp hết/hết hạn |
| GAP-03 | **P0** Admin (Sprint 6) | Không có API quản lý người dùng (danh sách, khóa/mở). `CustomUserDetails.isEnabled()` luôn `true` nên tài khoản bị khóa vẫn dùng được tới khi token hết hạn |
| GAP-04 | P0 Order (Sprint 4) | Khách chưa tự hủy được đơn (chỉ admin hủy) |
| GAP-05 | P0 Payment (Sprint 4) | Chỉ có COD; chưa có thanh toán mock/VNPay/MoMo |
| GAP-06 | P1 Recommendation (Sprint 7) | Chưa có tags sản phẩm và lịch sử xem |
| GAP-07 | DoD chung | Còn dữ liệu giả: toàn bộ `AdminPage` (`mockAdminData`), điểm thưởng/voucher của khách (`mockVoucherPointsData`), danh mục tĩnh (`APP_CATEGORIES`, `MOCK_CATEGORIES`), phần SKU/thuộc tính trong trang chi tiết sản phẩm (`productDetailData`) |

## 5. Đánh giá sẵn sàng phát hành

Core flow của khách hàng (đăng ký → tìm kiếm → giỏ hàng → voucher → đặt hàng COD → nhận hàng → đánh giá) chạy end-to-end thật, an toàn và đạt mục tiêu hiệu năng. **Chưa đạt Release Candidate v1.0** vì GAP-01 → GAP-05 (Admin E2E không đầy đủ, không trừ kho, không có hủy đơn/thanh toán ngoài COD). Đề xuất xử lý theo thứ tự GAP-02, GAP-03, GAP-01, GAP-04, GAP-05, GAP-07.

## 6. Lưu ý vận hành

- `JWT_SECRET` phải là chuỗi **Base64** (≥ 32 byte); giá trị không hợp lệ làm đăng ký/đăng nhập trả 500. Tạo bằng `python -c "import os,base64;print(base64.b64encode(os.urandom(48)).decode())"`.
- Triển khai production cần đặt `CORS_ALLOWED_ORIGINS` (hoặc `FRONTEND_URL`) là domain frontend thật, nếu không trình duyệt sẽ bị chặn.
- Bộ nhớ đếm số lần đăng nhập sai và cache nằm trong từng instance, nếu chạy nhiều instance cần chuyển sang Redis.
