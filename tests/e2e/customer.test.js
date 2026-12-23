// Customer E2E: Register → Login → Search → Filter → Product Detail → QR → Cart → Voucher → Checkout → Payment → Order → Review
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { api, call, createAddress, findProduct, login, registerCustomer, SEED, API } from '../lib/api.js';

describe('Customer E2E', () => {
  const state = {};

  test('1. Đăng ký tài khoản khách (không gửi role) → 201, có access/refresh token, role CUSTOMER', async () => {
    const c = await registerCustomer('cust');
    Object.assign(state, c);
    assert.ok(c.token && c.refreshToken);
    assert.equal(c.user.role, 'CUSTOMER');
  });

  test('2. Đăng nhập → 200; sai mật khẩu → 401; email trùng khi đăng ký lại → 400', async () => {
    const ok = await api('POST', '/auth/login', { body: { email: state.email, password: state.password } });
    assert.equal(ok.status, 200);
    state.token = ok.data.accessToken;
    const bad = await api('POST', '/auth/login', { body: { email: state.email, password: 'sai-mat-khau' } });
    assert.equal(bad.status, 401);
    const dup = await api('POST', '/auth/register', { body: { email: state.email, password: 'Test@12345', fullName: 'X' } });
    assert.equal(dup.status, 400);
  });

  test('3. Profile: xem và cập nhật (tên, số điện thoại); số điện thoại sai định dạng bị từ chối', async () => {
    const me = await api('GET', '/users/me', { token: state.token });
    assert.equal(me.status, 200);
    assert.equal(me.data.email, state.email);
    const upd = await api('PUT', '/users/me', { token: state.token, body: { name: 'Nguyễn Văn Test', phoneNumber: '0912345679' } });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.name, 'Nguyễn Văn Test');
    const bad = await api('PUT', '/users/me', { token: state.token, body: { phoneNumber: '123' } });
    assert.equal(bad.status, 400);
  });

  test('4. Địa chỉ: tạo, đặt mặc định, danh sách; địa chỉ thiếu trường bị từ chối', async () => {
    const a = await createAddress(state.token);
    state.addressId = a.id;
    const list = await api('GET', '/addresses', { token: state.token });
    assert.ok(list.data.some((x) => x.id === a.id));
    const bad = await api('POST', '/addresses', { token: state.token, body: { receiverName: '' } });
    assert.equal(bad.status, 400);
  });

  test('5. Tìm kiếm và lọc: từ khóa, danh mục, vùng (kể cả địa danh), mùa, chứng nhận, khoảng giá, sắp xếp, phân trang', async () => {
    const all = await api('GET', '/products?size=100');
    assert.equal(all.status, 200);
    assert.ok(all.data.totalElements >= 20, 'dữ liệu seed có tối thiểu 20 sản phẩm');

    const kw = await api('GET', `/products?keyword=${encodeURIComponent('cà chua')}`);
    assert.ok(kw.data.content.length > 0 && kw.data.content.every((p) => /cà chua/i.test(p.name)));

    const cats = (await api('GET', '/categories')).data;
    const byCat = await api('GET', `/products?categoryId=${cats[0].id}&size=100`);
    assert.ok(byCat.data.content.every((p) => p.categoryId === cats[0].id));

    const region = await api('GET', `/products?region=${encodeURIComponent('Đà Lạt')}&size=100`);
    assert.ok(region.data.content.length > 0, 'địa danh Đà Lạt tự ánh xạ sang Lâm Đồng');
    assert.ok(region.data.content.every((p) => p.region === 'Lâm Đồng'));

    const season = await api('GET', '/products?season=SUMMER&size=100');
    assert.ok(season.data.content.every((p) => p.season === 'SUMMER'));

    const cert = await api('GET', '/products?certification=VIETGAP&size=100');
    assert.ok(cert.data.content.length > 0 && cert.data.content.every((p) => p.certifications.includes('VIETGAP')));

    const range = await api('GET', '/products?minPrice=20000&maxPrice=50000&size=100');
    assert.ok(range.data.content.length > 0 && range.data.content.every((p) => p.price >= 20000 && p.price <= 50000));

    const asc = (await api('GET', '/products?sort=price_asc&size=100')).data.content.map((p) => p.price);
    assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
    const desc = (await api('GET', '/products?sort=price_desc&size=100')).data.content.map((p) => p.price);
    assert.deepEqual(desc, [...desc].sort((a, b) => b - a));

    const p1 = await api('GET', '/products?size=5&page=0');
    const p2 = await api('GET', '/products?size=5&page=1');
    assert.equal(p1.data.content.length, 5);
    assert.equal(p1.data.totalPages, Math.ceil(p1.data.totalElements / 5));
    assert.equal(p1.data.content.some((a) => p2.data.content.some((b) => a.id === b.id)), false, 'hai trang không trùng sản phẩm');
  });

  test('6. Chi tiết sản phẩm + đánh giá công khai + sản phẩm không tồn tại → 404', async () => {
    state.product = await findProduct({ minPrice: 20000, maxPrice: 100000 });
    const d = await api('GET', `/products/${state.product.id}`);
    assert.equal(d.status, 200);
    assert.equal(d.data.id, state.product.id);
    assert.ok(d.data.price > 0 && d.data.imageUrls.length > 0);
    const reviews = await api('GET', `/products/${state.product.id}/reviews?size=5`);
    assert.equal(reviews.status, 200);
    assert.equal((await api('GET', '/products/99999999')).status, 404);
  });

  test('7. Truy xuất nguồn gốc/QR: sản phẩm có lô → trang truy xuất (nông trại, nhật ký, chứng nhận) + ảnh QR PNG', async () => {
    // tìm sản phẩm có lô hàng
    let batch;
    for (const p of (await api('GET', '/products?size=100')).data.content) {
      const b = await api('GET', `/traceability/products/${p.id}`);
      if (b.data?.length) {
        batch = b.data[0];
        break;
      }
    }
    assert.ok(batch?.qrCode, 'có ít nhất một lô với mã QR');
    const t = await api('GET', `/traceability/${encodeURIComponent(batch.qrCode)}`);
    assert.equal(t.status, 200);
    assert.ok(t.data.product.name && t.data.batch.batchCode);
    assert.ok(t.data.scanUrl.includes('/trace/'));
    const png = await call('GET', `${API}/traceability/${encodeURIComponent(batch.qrCode)}/qr.png?size=200`, { raw: true });
    assert.equal(png.status, 200);
    assert.match(png.headers.get('content-type'), /image\/png/);
    assert.equal(png.buffer.subarray(1, 4).toString(), 'PNG');
    assert.equal((await api('GET', '/traceability/KHONG-TON-TAI')).status, 404);
  });

  test('8. Giỏ hàng: thêm, cộng dồn, đổi số lượng, xóa dòng; số lượng ≤ 0 bị từ chối', async () => {
    const second = (await api('GET', '/products?minPrice=60000&maxPrice=400000&size=100')).data.content.find((p) => p.id !== state.product.id);
    state.second = second;
    let cart = await api('POST', '/cart/items', { token: state.token, body: { productId: state.product.id, quantity: 2 } });
    assert.equal(cart.status, 200);
    cart = await api('POST', '/cart/items', { token: state.token, body: { productId: state.product.id, quantity: 1 } });
    assert.equal(cart.data.items.find((i) => i.productId === state.product.id).quantity, 3, 'thêm lại cùng sản phẩm thì cộng dồn');
    cart = await api('POST', '/cart/items', { token: state.token, body: { productId: second.id, quantity: 1 } });
    assert.equal(cart.data.items.length, 2);
    const line = cart.data.items.find((i) => i.productId === second.id);
    cart = await api('PUT', `/cart/items/${line.id}`, { token: state.token, body: { quantity: 2 } });
    assert.equal(cart.data.items.find((i) => i.id === line.id).quantity, 2);
    const expected = cart.data.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    assert.equal(cart.data.subtotal, expected);
    assert.equal((await api('POST', '/cart/items', { token: state.token, body: { productId: state.product.id, quantity: 0 } })).status, 400);
    assert.equal((await api('POST', '/cart/items', { token: state.token, body: { productId: 99999999, quantity: 1 } })).status, 404);
    // thêm rồi xóa một dòng
    const used = new Set([state.product.id, second.id]);
    const third = (await api('GET', '/products?size=100')).data.content.find((p) => !used.has(p.id) && p.status !== 'OUT_OF_STOCK');
    cart = await api('POST', '/cart/items', { token: state.token, body: { productId: third.id, quantity: 1 } });
    const thirdLine = cart.data.items.find((i) => i.productId === third.id);
    cart = await api('DELETE', `/cart/items/${thirdLine.id}`, { token: state.token });
    assert.equal(cart.data.items.some((i) => i.productId === third.id), false);
    state.subtotal = cart.data.subtotal;
  });

  test('9. Voucher: áp mã hợp lệ tính đúng giảm giá (có trần); mã sai/hết hạn/chưa đủ giá trị tối thiểu bị từ chối', async () => {
    const ok = await api('POST', '/vouchers/apply', { token: state.token, body: { code: 'WELCOME10' } });
    assert.equal(ok.status, 200);
    const expected = Math.min(state.subtotal * 0.1, 50000);
    assert.equal(Number(ok.data.discountAmount), expected);
    assert.equal((await api('POST', '/vouchers/apply', { token: state.token, body: { code: 'KHONGCO' } })).status, 400);
    // FRESH20 yêu cầu đơn tối thiểu 500.000đ
    if (state.subtotal < 500000) {
      assert.equal((await api('POST', '/vouchers/apply', { token: state.token, body: { code: 'FRESH20' } })).status, 400);
    }
    assert.equal((await api('POST', '/vouchers/apply', { token: state.token, body: { code: '' } })).status, 400);
  });

  test('10. Checkout preview: tạm tính − giảm giá + phí ship (miễn phí từ 300.000đ)', async () => {
    const pv = await api('POST', '/checkout/preview', { token: state.token, body: { voucherCode: 'WELCOME10' } });
    assert.equal(pv.status, 200);
    const { subtotal, discountAmount, shippingFee, totalAmount } = pv.data;
    assert.equal(shippingFee, subtotal >= 300000 ? 0 : 30000);
    assert.equal(totalAmount, subtotal - discountAmount + shippingFee);
    state.preview = pv.data;
  });

  test('11. Tạo đơn COD: tổng tiền khớp preview, giỏ hàng được dọn, trạng thái PENDING, thanh toán PENDING', async () => {
    const r = await api('POST', '/orders', {
      token: state.token,
      body: { addressId: state.addressId, paymentMethod: 'COD', voucherCode: 'WELCOME10', note: 'Giao giờ hành chính' },
    });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.data.status, 'PENDING');
    assert.equal(r.data.totalAmount, state.preview.totalAmount);
    assert.equal(r.data.paymentMethod, 'COD');
    assert.ok(r.data.orderCode.startsWith('ORD'));
    assert.equal(r.data.items.length, 2);
    state.order = r.data;
    const cart = await api('GET', '/cart', { token: state.token });
    assert.equal(cart.data.items.length, 0, 'giỏ hàng trống sau khi đặt');
    // đặt tiếp khi giỏ trống phải bị từ chối
    const again = await api('POST', '/orders', { token: state.token, body: { addressId: state.addressId, paymentMethod: 'COD' } });
    assert.equal(again.status, 400);
  });

  test('12. Lịch sử đơn hàng và chi tiết đơn của khách', async () => {
    const list = await api('GET', '/orders', { token: state.token });
    assert.ok(list.data.some((o) => o.orderCode === state.order.orderCode));
    const d = await api('GET', `/orders/${state.order.id}`, { token: state.token });
    assert.equal(d.status, 200);
    assert.equal(d.data.shippingAddress.includes('Lê Lợi'), true);
    assert.equal(d.data.voucherCode, 'WELCOME10');
  });

  test('13. Admin đổi trạng thái PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED, khách thấy trạng thái mới', async () => {
    const admin = await login(SEED.admin);
    for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPING', 'DELIVERED']) {
      const r = await api('PUT', `/admin/orders/${state.order.id}/status`, { token: admin.token, body: { status } });
      assert.equal(r.status, 200, `${status}: ${r.text}`);
      assert.equal(r.data.status, status);
    }
    const d = await api('GET', `/orders/${state.order.id}`, { token: state.token });
    assert.equal(d.data.status, 'DELIVERED');
    assert.equal(d.data.paymentStatus, 'SUCCESS', 'COD được ghi nhận đã thanh toán khi giao thành công');
  });

  test('14. Đánh giá: chỉ sau DELIVERED; mỗi sản phẩm một lần; điểm ngoài 1–5 bị từ chối; hiển thị trong danh sách', async () => {
    const pid = state.product.id;
    const el = await api('GET', `/reviews/eligibility?productId=${pid}`, { token: state.token });
    assert.equal(el.data.canReview, true);
    assert.equal((await api('POST', `/reviews/products/${pid}`, { token: state.token, body: { rating: 6, comment: 'x' } })).status, 400);
    const ok = await api('POST', `/reviews/products/${pid}`, { token: state.token, body: { rating: 5, comment: 'Rau tươi, giao nhanh' } });
    assert.ok([200, 201].includes(ok.status), ok.text);
    const dup = await api('POST', `/reviews/products/${pid}`, { token: state.token, body: { rating: 4, comment: 'lần 2' } });
    assert.equal(dup.status, 400);
    const list = await api('GET', `/products/${pid}/reviews?size=20`);
    assert.ok(list.data.reviews.content.some((r) => r.comment === 'Rau tươi, giao nhanh' && r.rating === 5));
    assert.ok(list.data.summary.total >= 1);
  });

  test('15. Khách chưa mua không được đánh giá sản phẩm', async () => {
    const other = await registerCustomer('nobuy');
    const r = await api('POST', `/reviews/products/${state.product.id}`, { token: other.token, body: { rating: 5, comment: 'spam' } });
    assert.equal(r.status, 400);
  });

  test('16. Đăng nhập tài khoản demo có sẵn + làm mới access token bằng refresh token', async () => {
    const demo = await login(SEED.customer);
    const r = await api('POST', '/auth/refresh-token', { body: { refreshToken: demo.refreshToken } });
    assert.equal(r.status, 200);
    assert.ok(r.data.accessToken);
    const me = await api('GET', '/users/me', { token: r.data.accessToken });
    assert.equal(me.data.email, SEED.customer.email);
  });
});
