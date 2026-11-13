// Admin E2E: Login → Product → Category → Order → Voucher → Traceability (chỉ xem) / duyệt chứng nhận (+ Inventory / User đánh dấu todo nếu chưa có API)
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { api, createAddress, login, registerCustomer, SEED } from '../lib/api.js';

const VENDOR1 = { email: 'vendor1@agrimarket.vn', password: 'Vendor@123' };
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const CLOUD_FOLDER = process.env.CLOUDINARY_FOLDER || 'agri-ecommerce';

describe('Admin E2E', () => {
  const s = {};
  const stamp = Date.now();

  test('1. Admin đăng nhập → role ADMIN, gọi được API quản trị', async () => {
    const a = await login(SEED.admin);
    s.token = a.token;
    assert.equal(a.user.role, 'ADMIN');
    const r = await api('GET', '/admin/orders', { token: s.token });
    assert.equal(r.status, 200);
  });

  test('2. Danh mục: tạo → sửa → xem → xóa; tên trống bị từ chối', async () => {
    const c = await api('POST', '/categories', { token: s.token, body: { name: `Danh mục test ${stamp}`, description: 'mô tả' } });
    assert.equal(c.status, 201, c.text);
    s.categoryId = c.data.id;
    const u = await api('PUT', `/categories/${s.categoryId}`, { token: s.token, body: { name: `Danh mục sửa ${stamp}` } });
    assert.equal(u.status, 200);
    assert.equal(u.data.name, `Danh mục sửa ${stamp}`);
    assert.equal((await api('GET', `/categories/${s.categoryId}`)).status, 200);
    assert.equal((await api('POST', '/categories', { token: s.token, body: { name: '' } })).status, 400);
  });

  test('3. Sản phẩm: tạo → hiển thị công khai → sửa giá → ẩn (khách không thấy) → xóa mềm', async () => {
    const body = {
      name: `Sản phẩm test ${stamp}`,
      description: 'Mô tả',
      categoryId: s.categoryId,
      price: 45000,
      unit: 'KG',
      region: 'Lâm Đồng',
      season: 'ALL_YEAR',
      freshnessNote: 'Bảo quản ngăn mát',
      imageUrls: ['http://localhost/test.png'],
      status: 'AVAILABLE',
    };
    const c = await api('POST', '/admin/products', { token: s.token, body });
    assert.equal(c.status, 201, c.text);
    s.productId = c.data.id;
    assert.equal((await api('GET', `/products/${s.productId}`)).status, 200, 'khách thấy sản phẩm mới');

    const u = await api('PUT', `/admin/products/${s.productId}`, { token: s.token, body: { ...body, price: 50000 } });
    assert.equal(u.status, 200);
    assert.equal((await api('GET', `/products/${s.productId}`)).data.price, 50000);

    await api('PUT', `/admin/products/${s.productId}`, { token: s.token, body: { ...body, status: 'HIDDEN' } });
    assert.equal((await api('GET', `/products/${s.productId}`)).status, 404, 'sản phẩm ẩn không hiển thị với khách');
    const adminView = await api('GET', `/admin/products/${s.productId}`, { token: s.token });
    assert.equal(adminView.status, 200, 'admin vẫn thấy sản phẩm ẩn');

    // validate đầu vào
    assert.equal((await api('POST', '/admin/products', { token: s.token, body: { ...body, price: -1 } })).status, 400);
    assert.equal((await api('POST', '/admin/products', { token: s.token, body: { ...body, name: '' } })).status, 400);
    assert.equal((await api('POST', '/admin/products', { token: s.token, body: { ...body, categoryId: 99999999 } })).status, 404);
  });

  test('4. Voucher: tạo → áp dụng được → sửa → vô hiệu → áp lại bị từ chối → xóa', async () => {
    const code = `T${stamp}`.slice(0, 20);
    const create = await api('POST', '/admin/vouchers', {
      token: s.token,
      body: { code, description: 'test', discountType: 'FIXED', discountValue: 10000, minOrderAmount: 0, usageLimit: 5, active: true },
    });
    assert.equal(create.status, 201, create.text);
    s.voucherId = create.data.id;
    assert.equal((await api('GET', '/admin/vouchers', { token: s.token })).data.some((v) => v.code === code), true);

    const cust = await registerCustomer('vch');
    const p = (await api('GET', '/products?size=1')).data.content[0];
    await api('POST', '/cart/items', { token: cust.token, body: { productId: p.id, quantity: 1 } });
    const apply = await api('POST', '/vouchers/apply', { token: cust.token, body: { code } });
    assert.equal(apply.status, 200);
    assert.equal(Number(apply.data.discountAmount), 10000);

    const off = await api('PUT', `/admin/vouchers/${s.voucherId}`, {
      token: s.token,
      body: { code, discountType: 'FIXED', discountValue: 10000, active: false },
    });
    assert.equal(off.status, 200);
    assert.equal((await api('POST', '/vouchers/apply', { token: cust.token, body: { code } })).status, 400, 'voucher đã vô hiệu');

    assert.equal((await api('POST', '/admin/vouchers', { token: s.token, body: { code, discountType: 'FIXED', discountValue: 1 } })).status, 400, 'mã trùng');
    assert.equal((await api('DELETE', `/admin/vouchers/${s.voucherId}`, { token: s.token })).status, 200);
  });

  test('5. Voucher hết hạn / chưa tới ngày / hết lượt dùng bị từ chối khi áp dụng', async () => {
    const cust = await registerCustomer('vch2');
    const p = (await api('GET', '/products?size=1')).data.content[0];
    await api('POST', '/cart/items', { token: cust.token, body: { productId: p.id, quantity: 1 } });
    const day = 86400000;
    const iso = (t) => new Date(t).toISOString().slice(0, 19);
    const cases = {
      expired: { startDate: iso(Date.now() - 10 * day), expiryDate: iso(Date.now() - day) },
      future: { startDate: iso(Date.now() + 5 * day), expiryDate: iso(Date.now() + 10 * day) },
      exhausted: { usageLimit: 1 },
    };
    for (const [name, extra] of Object.entries(cases)) {
      const code = `X${name}${stamp}`.slice(0, 20).toUpperCase();
      const v = await api('POST', '/admin/vouchers', {
        token: s.token,
        body: { code, discountType: 'FIXED', discountValue: 1000, active: true, ...extra },
      });
      assert.equal(v.status, 201, v.text);
      if (name === 'exhausted') {
        // tiêu thụ lượt dùng duy nhất bằng một đơn hàng
        const addr = await createAddress(cust.token);
        const o = await api('POST', '/orders', { token: cust.token, body: { addressId: addr.id, paymentMethod: 'COD', voucherCode: code } });
        assert.equal(o.status, 201, o.text);
        await api('POST', '/cart/items', { token: cust.token, body: { productId: p.id, quantity: 1 } });
      }
      const r = await api('POST', '/vouchers/apply', { token: cust.token, body: { code } });
      assert.equal(r.status, 400, `${name} phải bị từ chối: ${r.text}`);
      await api('DELETE', `/admin/vouchers/${v.data.id}`, { token: s.token });
    }
  });

  test('6. Đơn hàng: admin xem toàn bộ đơn, cập nhật trạng thái; id không tồn tại → 404; trạng thái lạ → 400', async () => {
    const list = await api('GET', '/admin/orders', { token: s.token });
    assert.ok(list.data.length >= 4, 'có đơn demo');
    const o = list.data.find((x) => x.status === 'DELIVERED') ?? list.data[0];
    assert.equal((await api('PUT', '/admin/orders/99999999/status', { token: s.token, body: { status: 'CONFIRMED' } })).status, 404);
    assert.equal((await api('PUT', `/admin/orders/${o.id}/status`, { token: s.token, body: { status: 'LA_LUNG' } })).status, 400);
    assert.equal((await api('PUT', `/admin/orders/${o.id}/status`, { token: s.token, body: {} })).status, 400);
  });

  test('7. Truy xuất nguồn gốc: nhà vườn tạo lô + nhật ký → khách quét QR thấy nhật ký → admin chỉ xem', async () => {
    // Lô hàng và nhật ký canh tác do nhà vườn tạo trong Kênh người bán; admin chỉ xem
    const vendor = await login(VENDOR1);
    s.vendorToken = vendor.token;
    const me = await api('GET', '/vendor/me', { token: vendor.token });
    assert.equal(me.status, 200, me.text);
    s.vendorId = me.data.id;
    const prod = (await api('GET', '/products?size=100')).data.content.find((p) => p.vendorId === s.vendorId);
    assert.ok(prod, 'nhà vườn seed có sản phẩm');
    s.vendorProduct = prod;

    const code = `LOT-${stamp}`;
    const b = await api('POST', '/vendor/batches', {
      token: vendor.token,
      body: { productId: prod.id, batchCode: code, productionDate: '2026-10-01', harvestDate: '2026-10-05', expiryDate: '2026-11-05', quantity: 100, remainingQuantity: 100, status: 'IN_STOCK' },
    });
    assert.equal(b.status, 201, b.text);
    s.batch = b.data;
    assert.ok(s.batch.qrCode, 'lô mới tự sinh mã QR');

    const log = await api('POST', `/vendor/batches/${s.batch.id}/farming-logs`, {
      token: vendor.token,
      body: { activityDate: '2026-09-20', activityType: 'FERTILIZING', description: 'Bón phân hữu cơ' },
    });
    assert.equal(log.status, 201, log.text);
    const trace = await api('GET', `/traceability/${encodeURIComponent(s.batch.qrCode)}`);
    assert.equal(trace.status, 200);
    assert.ok(trace.data.farmingLogs.some((l) => l.description === 'Bón phân hữu cơ'));

    // Admin xem được danh sách lô và nhật ký của lô
    const list = await api('GET', `/admin/batches?productId=${prod.id}`, { token: s.token });
    assert.equal(list.status, 200, list.text);
    const row = list.data.find((x) => x.id === s.batch.id);
    assert.ok(row, 'admin thấy lô do nhà vườn tạo');
    assert.equal(row.batchCode, code);
    assert.equal(row.vendorId, s.vendorId);
    assert.equal(row.farmingLogCount, 1);
    const logs = await api('GET', `/admin/batches/${s.batch.id}/farming-logs`, { token: s.token });
    assert.equal(logs.status, 200, logs.text);
    assert.ok(logs.data.some((l) => l.id === log.data.id && l.description === 'Bón phân hữu cơ'));
    assert.equal((await api('GET', '/admin/batches/99999999/farming-logs', { token: s.token })).status, 404);

    // Admin không còn API tạo / sửa lô và nhật ký
    const batchBody = { productId: prod.id, batchCode: `ADM-${stamp}` };
    const logBody = { activityDate: '2026-09-21', activityType: 'WATERING', description: 'Tưới nước' };
    for (const [m, path, body] of [
      ['POST', '/admin/batches', batchBody],
      ['PUT', `/admin/batches/${s.batch.id}`, batchBody],
      ['POST', `/admin/batches/${s.batch.id}/farming-logs`, logBody],
      ['PUT', `/admin/farming-logs/${log.data.id}`, logBody],
      ['DELETE', `/admin/farming-logs/${log.data.id}`],
    ]) {
      const r = await api(m, path, { token: s.token, body });
      assert.ok([404, 405].includes(r.status), `${m} ${path} đã gỡ, phải 404/405, thực tế ${r.status}`);
    }
    const after = await api('GET', `/admin/batches/${s.batch.id}/farming-logs`, { token: s.token });
    assert.equal(after.data.length, 1, 'nhật ký không bị admin sửa / xóa');
  });

  test('8. Chứng nhận: admin xem hàng đợi duyệt; không còn API admin tạo / sửa / gán chứng nhận', async () => {
    const list = await api('GET', '/admin/certifications', { token: s.token });
    assert.equal(list.status, 200, list.text);
    assert.ok(Array.isArray(list.data));
    const anyCertId = list.data[0]?.id ?? 1;
    const certBody = { certificationType: 'ORGANIC', certificateCode: `ADM-${stamp}`, status: 'APPROVED' };
    for (const [m, path, body] of [
      ['GET', `/admin/vendors/${s.vendorId}/certifications`],
      ['POST', `/admin/vendors/${s.vendorId}/certifications`, certBody],
      ['PUT', `/admin/certifications/${anyCertId}`, certBody],
      ['PUT', `/admin/products/${s.vendorProduct.id}/certifications`, { vendorCertificationIds: [anyCertId] }],
    ]) {
      const r = await api(m, path, { token: s.token, body });
      assert.ok([404, 405].includes(r.status), `${m} ${path} đã gỡ, phải 404/405, thực tế ${r.status}`);
    }
  });

  // documentUrl phải là link Cloudinary của đúng cloud/thư mục backend đang cấu hình
  test('8b. Chứng nhận: nhà vườn nộp → admin thấy trong hàng đợi → từ chối cần lý do → duyệt', { skip: !CLOUD_NAME && 'cần CLOUDINARY_CLOUD_NAME giống backend test' }, async () => {
    const cert = await api('POST', '/vendor/me/certifications', {
      token: s.vendorToken,
      body: {
        certificationType: 'ORGANIC', certificateCode: `ORG-${stamp}`, issuer: 'Tổ chức A', issueDate: '2026-01-01', expiryDate: '2030-01-01',
        documentUrl: `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/v1/${CLOUD_FOLDER}/certifications/e2e-${stamp}.pdf`,
        scopeItems: [s.vendorProduct.name],
      },
    });
    assert.equal(cert.status, 201, cert.text);
    assert.equal(cert.data.status, 'PENDING', 'nhà vườn nộp luôn ở trạng thái chờ duyệt');

    const queue = await api('GET', '/admin/certifications?status=PENDING', { token: s.token });
    assert.equal(queue.status, 200, queue.text);
    assert.ok(queue.data.some((c) => c.id === cert.data.id), 'admin thấy chứng nhận chờ duyệt');
    const reject = await api('PATCH', `/admin/certifications/${cert.data.id}/review`, { token: s.token, body: { approved: false } });
    assert.equal(reject.status, 400, 'từ chối phải có lý do');
    const ok = await api('PATCH', `/admin/certifications/${cert.data.id}/review`, { token: s.token, body: { approved: true } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.data.status, 'APPROVED');
  });

  test('9. Xóa sản phẩm (xóa mềm); danh mục còn tham chiếu bị từ chối rõ ràng (400, không 500); danh mục trống xóa được', async () => {
    assert.equal((await api('DELETE', `/admin/products/${s.productId}`, { token: s.token })).status, 200);
    assert.equal((await api('GET', `/admin/products/${s.productId}`, { token: s.token })).status, 404);
    // sản phẩm xóa mềm vẫn giữ khóa ngoại tới danh mục => không xóa cứng được
    const blocked = await api('DELETE', `/categories/${s.categoryId}`, { token: s.token });
    assert.equal(blocked.status, 400, blocked.text);
    // danh mục không có sản phẩm nào thì xóa bình thường
    const empty = await api('POST', '/categories', { token: s.token, body: { name: `Danh mục trống ${stamp}` } });
    assert.equal((await api('DELETE', `/categories/${empty.data.id}`, { token: s.token })).status, 200);
    assert.equal((await api('GET', `/categories/${empty.data.id}`)).status, 404);
  });

  test('9b. Vòng đời đơn: không nhảy cóc / quay lui / đổi đơn đã giao hoặc đã hủy', async () => {
    const cust = await registerCustomer('lifecycle');
    const p = (await api('GET', '/products?size=1')).data.content[0];
    const addr = await createAddress(cust.token);
    await api('POST', '/cart/items', { token: cust.token, body: { productId: p.id, quantity: 1 } });
    const o = (await api('POST', '/orders', { token: cust.token, body: { addressId: addr.id, paymentMethod: 'COD' } })).data;
    const set = (status) => api('PUT', `/admin/orders/${o.id}/status`, { token: s.token, body: { status } });
    assert.equal((await set('DELIVERED')).status, 400, 'PENDING không được nhảy thẳng DELIVERED');
    assert.equal((await set('CONFIRMED')).status, 200);
    assert.equal((await set('PENDING')).status, 400, 'không quay lui');
    assert.equal((await set('CANCELLED')).status, 200, 'được hủy trước khi giao');
    assert.equal((await set('CONFIRMED')).status, 400, 'đơn đã hủy là trạng thái cuối');
  });

  test('10. Dashboard: tổng doanh thu / đơn hàng / khách hàng / sản phẩm, doanh thu theo ngày, top sản phẩm', async () => {
    // Mặc định 7 ngày gần nhất, xem theo ngày, chuỗi đủ 7 điểm
    const r = await api('GET', '/admin/dashboard', { token: s.token });
    assert.equal(r.status, 200, r.text);
    const d = r.data;
    assert.equal(d.groupBy, 'DAY');
    assert.equal(d.series.length, 7);
    for (const key of ['revenue', 'newOrders', 'newCustomers', 'deliveredOrders']) {
      assert.ok(Number(d.kpis[key]) >= 0, `kpis.${key}`);
    }
    assert.ok(d.snapshot.totalCustomers >= 1);
    assert.ok(d.snapshot.totalProducts >= d.snapshot.activeProducts);
    assert.equal(Object.keys(d.snapshot.ordersByStatus).length, 6);
    assert.ok(Array.isArray(d.categories) && Array.isArray(d.topProducts) && Array.isArray(d.topVendors));

    // Khoảng dài hơn 62 ngày gom theo tháng
    const m = await api('GET', '/admin/dashboard?from=2026-01-01&to=2026-06-30', { token: s.token });
    assert.equal(m.status, 200, m.text);
    assert.equal(m.data.groupBy, 'MONTH');
    assert.equal(m.data.series.length, 6);

    // from > to bị từ chối; khách hàng không gọi được
    assert.equal((await api('GET', '/admin/dashboard?from=2026-02-01&to=2026-01-01', { token: s.token })).status, 400);
    const customer = await registerCustomer('dash');
    assert.equal((await api('GET', '/admin/dashboard', { token: customer.token })).status, 403);
  });

  // Các màn hình quản trị trong kế hoạch Sprint 6; hiện chưa có API tương ứng ở backend

  test('11. Tồn kho: quantity/batch/expiry, cảnh báo sắp hết và hết hạn', { todo: 'Sprint 4/6: chưa có API tồn kho' }, async () => {
    const r = await api('GET', '/admin/inventory', { token: s.token });
    assert.equal(r.status, 200, 'GET /admin/inventory chưa tồn tại');
  });

  test('12. Quản lý người dùng: danh sách, khóa/mở tài khoản', { todo: 'Sprint 6: chưa có API quản lý người dùng' }, async () => {
    const r = await api('GET', '/admin/users', { token: s.token });
    assert.equal(r.status, 200, 'GET /admin/users chưa tồn tại');
  });
});
