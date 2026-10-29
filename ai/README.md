# AI service – chatbot & gợi ý sản phẩm (Sprint 7)

Service Node.js độc lập với `backend/` và `frontend/`, gồm:

- **Chatbot** tư vấn nông sản, hướng dẫn bảo quản, giải đáp FAQ và tra cứu trạng thái đơn hàng, dùng LLM có tool-calling (OpenAI hoặc gateway tương thích OpenAI).
- **Recommendation** content-based: chấm điểm sản phẩm theo danh mục, vùng miền và mùa vụ.

## Kiến trúc và bảo mật

```
Frontend ──(JWT, nếu có)──► AI service ──(JWT chuyển tiếp)──► Backend REST API ──► DB
                               │
                               └──► LLM (OPENAI_BASE_URL)
```

- LLM **không** truy cập DB. Mọi dữ liệu chỉ đi qua API công khai/có JWT của backend, nên chatbot chỉ thấy đúng những gì khách đó được phép thấy (ví dụ chỉ tra được đơn của chính mình).
- LLM chỉ gọi được 4 công cụ: `search_products`, `get_product_details`, `get_recommendations`, `get_my_order_status`.
- Lịch sử hội thoại do client gửi lên chỉ nhận role `user`/`assistant` (role `system`/`tool` bị bỏ), tối đa 10 lượt gần nhất, mỗi lượt cắt ở 2000 ký tự.
- Giới hạn 20 request/phút/IP cho `POST /chat`; câu hỏi tối đa 1000 ký tự; body tối đa 50KB.
- AI service lỗi/tắt không ảnh hưởng luồng mua hàng: frontend chỉ ẩn mục gợi ý và widget báo lỗi nhẹ.

## Chạy

Yêu cầu Node.js ≥ 20.12 và backend đang chạy.

```bash
cd ai
npm install
cp .env.example .env     # điền OPENAI_API_KEY (và OPENAI_MODEL / OPENAI_BASE_URL nếu cần)
npm start                # http://localhost:8090
```

Service đọc `ai/.env` rồi tới `.env` ở thư mục gốc repo, nên có thể đặt chung biến vào `.env` gốc.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `AI_PORT` | `8090` | Cổng của AI service (không dùng `SERVER_PORT` của backend) |
| `BACKEND_URL` | `http://localhost:8080/api/v1` | URL API backend |
| `OPENAI_API_KEY` | (trống) | Key LLM. Để trống thì chatbot trả "tạm ngưng", gợi ý sản phẩm vẫn chạy |
| `OPENAI_MODEL` | `gpt-4o-mini` | Tên model |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Đổi khi dùng gateway/proxy tương thích OpenAI |
| `AI_DEBUG` | (trống) | Đặt `1` để log mỗi lần LLM gọi tool |

Frontend gọi AI service qua `VITE_AI_BASE_URL` (mặc định `http://localhost:8090`).

## API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| `GET` | `/health` | Trạng thái và đã cấu hình LLM hay chưa |
| `POST` | `/chat` | Body `{ "message": "...", "history": [{ "role": "user\|assistant", "content": "..." }] }` → `{ "reply": "...", "products": [{ id, name, price, unit, imageUrl }] }`. Header `Authorization: Bearer <JWT>` (không bắt buộc) để tra cứu đơn hàng |
| `GET` | `/products/{id}/recommendations?limit=4` | Sản phẩm liên quan (công khai) |
| `GET` | `/recommendations?limit=8` | Gợi ý theo lịch sử mua nếu có JWT, ngược lại theo mùa vụ hiện tại |

## Thuật toán gợi ý

Mỗi sản phẩm được chấm: `3 × khớp danh mục + 2 × khớp vùng miền + 1 × khớp mùa vụ + 0,5 nếu đang đúng mùa` (các thành phần chuẩn hóa về 0–1 theo hồ sơ sở thích). Hồ sơ sở thích là sản phẩm đang xem (trang chi tiết) hoặc các sản phẩm đã mua, đơn mới hơn có trọng số lớn hơn, bỏ đơn đã hủy. Không gợi ý sản phẩm đã mua, đã hết hàng hoặc bị ẩn.

Chưa có: tags sản phẩm và lịch sử xem (hệ thống chưa lưu hai dữ liệu này).

## Kiểm thử

```bash
npm test
```

Test dùng `fetch` giả nên không cần backend hay LLM thật: chấm điểm gợi ý, từng công cụ của chatbot (tìm kiếm nới lỏng bộ lọc, tra đơn, phân quyền JWT), vòng lặp tool với LLM giả, retry khi gateway lỗi 5xx, chống giả mạo role trong lịch sử, chế độ không có key.
