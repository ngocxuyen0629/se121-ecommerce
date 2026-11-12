// Tách đơn theo nhà vườn: mỗi nhà vườn một đơn con, tự xác nhận / giao / hủy phần của mình.
// Cần dữ liệu seed (vendor1..3@agrimarket.vn có sản phẩm) và backend test có BANK_* + PAYMENT_WEBHOOK_SECRET như payment.test.js.
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, registerCustomer, createAddress, SEED } from '../lib/api.js';

const SECRET = process.env.WEBHOOK_SECRET || 'test-webhook-secret';
const VENDOR1 = { email: 'vendor1@agrimarket.vn', password: 'Vendor@123' };
const VENDOR2 = { email: 'vendor2@agrimarket.vn', password: 'Vendor@123' };
const uid = (p) => `${p}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

const s = {};

// Sản phẩm đang bán đầu tiên của một nhà vườn
async function productOf(vendorId) {
  const r = await api('GET', '/products?size=100');
  const p = r.data.content.find((x) => x.vendorId === vendorId && x.status === 'AVAILABLE' && !(x.variants?.length));
  assert.ok(p, `nhà vườn ${vendorId} không có sản phẩm đang bán`);
  return p;
}

// Khách mới đặt 1 sản phẩm của vendor1 + 1 sản phẩm của vendor2
async function twoVendorOrder(paymentMethod) {
  const c = await registerCustomer('vo');
  const addr = await createAddress(c.token);
  for (const p of [s.p1, s.p2]) {
    const add = await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1 } });
    assert.equal(add.status, 200, add.text);
  }
  const r = await api('POST', '/orders', { token: c.token, body: { addressId: addr.id, paymentMethod } });
  assert.equal(r.status, 201, r.text);
  return { c, order: r.data };
}

const partOf = (order, vendorId) => order.vendorOrders.find((v) => v.vendorId === vendorId);
const patch = (token, id, status, reason) =>
  api('PATCH', `/vendor/orders/${id}/status`, { token, body: { status, reason } });

before(async () => {
  s.v1 = await login(VENDOR1);
  s.v2 = await login(VENDOR2);
  s.admin = await login(SEED.admin);
  const me1 = await api('GET', '/vendor/me', { token: s.v1.token });
  const me2 = await api('GET', '/vendor/me', { token: s.v2.token });
  s.v1Id = me1.data.id;
  s.v2Id = me2.data.id;
  s.p1 = await productOf(s.v1Id);
  s.p2 = await productOf(s.v2Id);
});

describe('Tách đơn theo nhà vườn', () => {
  test('Checkout preview chia nhóm theo nhà vườn, phí ship tính riêng từng nhóm', async () => {
    const c = await registerCustomer('vo');
    for (const p of [s.p1, s.p2]) await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1 } });
    const pv = await api('POST', '/checkout/preview', { token: c.token, body: {} });
    assert.equal(pv.status, 200, pv.text);
    assert.equal(pv.data.groups.length, 2);
    const ship = pv.data.groups.reduce((a, g) => a + Number(g.shippingFee), 0);
    assert.equal(Number(pv.data.shippingFee), ship);
  });

  test('Đặt hàng tạo 2 đơn con, tổng tiền các đơn con bằng tổng đơn', async () => {
    const { order } = await twoVendorOrder('COD');
    assert.equal(order.vendorOrders.length, 2);
    assert.match(order.vendorOrders[0].code, new RegExp(`^${order.orderCode}-[12]$`));
    const sum = order.vendorOrders.reduce((a, v) => a + Number(v.totalAmount), 0);
    assert.equal(sum, Number(order.totalAmount));
    assert.ok(order.items.every((i) => i.vendorOrderId && i.vendorName));
  });

  test('Nhà vườn chỉ thấy và sửa được phần của mình', async () => {
    const { order } = await twoVendorOrder('COD');
    const mine = partOf(order, s.v1Id);
    const other = partOf(order, s.v2Id);

    const list = await api('GET', '/vendor/orders?size=100', { token: s.v1.token });
    assert.equal(list.status, 200, list.text);
    assert.ok(list.data.content.some((v) => v.id === mine.id));
    assert.ok(!list.data.content.some((v) => v.id === other.id), 'không thấy đơn của nhà vườn khác');
    const detail = list.data.content.find((v) => v.id === mine.id);
    assert.ok(detail.receiverName && detail.shippingAddress, 'có thông tin người nhận để giao');
    assert.equal(detail.items.length, 1);

    assert.equal((await api('GET', `/vendor/orders/${other.id}`, { token: s.v1.token })).status, 404);
    assert.equal((await patch(s.v1.token, other.id, 'CONFIRMED')).status, 404);
    const c = await registerCustomer('vo');
    assert.equal((await api('GET', '/vendor/orders', { token: c.token })).status, 403, 'khách không vào được kênh người bán');
  });

  test('Hủy một phần (COD): bắt buộc lý do, số tiền cần trả giảm, phần còn lại giao xong thì đơn hoàn tất', async () => {
    const { c, order } = await twoVendorOrder('COD');
    const p1 = partOf(order, s.v1Id);
    const p2 = partOf(order, s.v2Id);

    assert.equal((await patch(s.v1.token, p1.id, 'CANCELLED', '  ')).status, 400, 'thiếu lý do');
    const cancel = await patch(s.v1.token, p1.id, 'CANCELLED', 'Hết hàng');
    assert.equal(cancel.status, 200, cancel.text);
    assert.equal(cancel.data.cancelReason, 'Hết hàng');

    const pay = await api('GET', `/orders/${order.id}/payment`, { token: c.token });
    assert.equal(Number(pay.data.amount), Number(order.totalAmount) - Number(p1.totalAmount));

    for (const st of ['CONFIRMED', 'PROCESSING', 'SHIPPING']) {
      const r = await patch(s.v2.token, p2.id, st);
      assert.equal(r.status, 200, r.text);
    }
    assert.equal((await patch(s.v2.token, p2.id, 'CANCELLED', 'x')).status, 400, 'đang giao thì không hủy được');
    let d = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.equal(d.data.status, 'SHIPPING');
    assert.equal((await patch(s.v2.token, p2.id, 'DELIVERED')).status, 200);

    d = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.equal(d.data.status, 'DELIVERED');
    assert.equal(d.data.paymentStatus, 'SUCCESS');
    assert.equal(partOf(d.data, s.v1Id).status, 'CANCELLED');

    // Đánh giá: được với sản phẩm đã giao, không được với sản phẩm của phần đã hủy
    const ok = await api('GET', `/reviews/eligibility?productId=${s.p2.id}`, { token: c.token });
    const no = await api('GET', `/reviews/eligibility?productId=${s.p1.id}`, { token: c.token });
    assert.equal(ok.data.canReview, true);
    assert.equal(no.data.canReview, false);
  });

  test('Chuyển khoản: chưa trả tiền thì chưa chuẩn bị được; tiền về thì xác nhận các phần; hủy phần đã trả tạo yêu cầu hoàn tiền', async () => {
    const { c, order } = await twoVendorOrder('BANK_TRANSFER');
    const p1 = partOf(order, s.v1Id);

    assert.equal((await patch(s.v1.token, p1.id, 'CONFIRMED')).status, 200);
    assert.equal((await patch(s.v1.token, p1.id, 'PROCESSING')).status, 400, 'chưa thanh toán');

    const wh = await api('POST', '/payments/bank-transfer/webhook', {
      headers: { 'X-Webhook-Secret': SECRET },
      body: { transactionId: uid('T'), amount: Number(order.totalAmount), content: order.payment.transferContent },
    });
    assert.equal(wh.data.result, 'PAID', wh.text);
    let d = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.ok(d.data.vendorOrders.every((v) => v.status === 'CONFIRMED'));
    assert.equal(d.data.status, 'CONFIRMED');

    const cancel = await patch(s.v1.token, p1.id, 'CANCELLED', 'Hết hàng');
    assert.equal(cancel.status, 200, cancel.text);
    const refunds = await api('GET', '/admin/refunds', { token: s.admin.token });
    const mine = refunds.data.filter((r) => r.orderId === order.id);
    assert.equal(mine.length, 1);
    assert.equal(Number(mine[0].amount), Number(p1.totalAmount));
    assert.equal(mine[0].reason, 'ORDER_CANCELLED');

    // Admin hủy cả đơn: chỉ phần còn lại bị hủy và hoàn thêm đúng phần đó
    const all = await api('PUT', `/admin/orders/${order.id}/status`, { token: s.admin.token, body: { status: 'CANCELLED' } });
    assert.equal(all.status, 200, all.text);
    assert.equal(all.data.status, 'CANCELLED');
    const after = (await api('GET', '/admin/refunds', { token: s.admin.token })).data.filter((r) => r.orderId === order.id);
    assert.equal(after.length, 2);
    assert.equal(after.reduce((a, r) => a + Number(r.amount), 0), Number(order.totalAmount));
  });

  test('Đếm đơn theo trạng thái cho các tab', async () => {
    const r = await api('GET', '/vendor/orders/counts', { token: s.v1.token });
    assert.equal(r.status, 200, r.text);
    const sum = Object.values(r.data.byStatus).reduce((a, n) => a + n, 0);
    assert.equal(sum, r.data.all);
    assert.ok(r.data.all > 0);
  });
});
