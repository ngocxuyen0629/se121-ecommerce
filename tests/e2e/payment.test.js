// Thanh toán chuyển khoản: mã QR mỗi đơn, webhook xác nhận tiền về (idempotent), Idempotency-Key khi đặt hàng.
// Backend test cần: BANK_BIN=970436 BANK_ACCOUNT_NUMBER=0123456789 BANK_ACCOUNT_NAME="CUA HANG NONG SAN" BANK_NAME=Vietcombank PAYMENT_WEBHOOK_SECRET=test-webhook-secret
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { api, createAddress, login, registerCustomer, SEED } from '../lib/api.js';

const SECRET = process.env.WEBHOOK_SECRET || 'test-webhook-secret';
const ACCOUNT = process.env.BANK_ACCOUNT_NUMBER || '0123456789';
let seq = 0;
const uid = (p) => `${p}-${Date.now()}-${process.pid}-${seq++}`;

// CRC-16/CCITT-FALSE độc lập với backend để kiểm chứng chuỗi VietQR
function crc16(str) {
  let crc = 0xffff;
  for (const b of Buffer.from(str, 'utf8')) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const webhook = (body, secret = SECRET) => api('POST', '/payments/bank-transfer/webhook', { body, headers: secret === null ? {} : { 'X-Webhook-Secret': secret } });
const firstProduct = async () => (await api('GET', '/products?size=1')).data.content[0];

// Tạo khách mới + đơn (mặc định chuyển khoản) và trả về đơn
async function newOrder({ method = 'BANK_TRANSFER', key, quantity = 1 } = {}) {
  const c = await registerCustomer('pay');
  const p = await firstProduct();
  const addr = await createAddress(c.token);
  await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity } });
  const body = { addressId: addr.id, paymentMethod: method };
  const r = await api('POST', '/orders', { token: c.token, body, headers: key ? { 'Idempotency-Key': key } : {} });
  assert.equal(r.status, 201, r.text);
  return { c, p, addr, body, order: r.data };
}

describe('Chuyển khoản: mã QR của đơn hàng', () => {
  test('Đơn chuyển khoản có nội dung chuyển khoản duy nhất, thông tin tài khoản và mã VietQR đúng số tiền/CRC', async () => {
    const { order } = await newOrder();
    const pay = order.payment;
    assert.equal(pay.method, 'BANK_TRANSFER');
    assert.equal(pay.status, 'PENDING');
    assert.equal(pay.transferContent, `NSV${order.orderCode}`);
    assert.equal(pay.bank.accountNumber, ACCOUNT);
    assert.equal(pay.amount, order.totalAmount);
    assert.match(pay.qrImage, /^data:image\/png;base64,/);
    // chuỗi VietQR: CRC hợp lệ, chứa số tài khoản, số tiền (VND nguyên), nội dung chuyển khoản
    const qr = pay.qrPayload;
    assert.equal(crc16(qr.slice(0, -4)), qr.slice(-4), 'CRC của chuỗi QR phải đúng');
    assert.ok(qr.includes(ACCOUNT) && qr.includes(pay.transferContent) && qr.includes(String(Math.round(order.totalAmount))));
    assert.ok(Buffer.from(pay.qrImage.split(',')[1], 'base64').subarray(1, 4).toString() === 'PNG');
  });

  test('Mỗi đơn có nội dung chuyển khoản và mã QR riêng', async () => {
    const [a, b] = [await newOrder(), await newOrder()];
    assert.notEqual(a.order.payment.transferContent, b.order.payment.transferContent);
    assert.notEqual(a.order.payment.qrPayload, b.order.payment.qrPayload);
  });

  test('GET /orders/{id}/payment cho chủ đơn; chi tiết đơn có kèm QR, danh sách đơn thì không; người khác không xem được', async () => {
    const { c, order } = await newOrder();
    const p = await api('GET', `/orders/${order.id}/payment`, { token: c.token });
    assert.equal(p.status, 200);
    assert.equal(p.data.transferContent, order.payment.transferContent);
    assert.ok(p.data.qrImage);
    const detail = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.ok(detail.data.payment.qrImage);
    const list = await api('GET', '/orders', { token: c.token });
    assert.equal(list.data.find((o) => o.id === order.id).payment, null, 'danh sách đơn không sinh QR');
    const other = await registerCustomer('payother');
    assert.equal((await api('GET', `/orders/${order.id}/payment`, { token: other.token })).status, 404);
  });

  test('Đơn COD không có QR/thông tin ngân hàng', async () => {
    const { order } = await newOrder({ method: 'COD' });
    assert.equal(order.payment.method, 'COD');
    assert.equal(order.payment.qrPayload ?? null, null);
    assert.equal(order.payment.bank ?? null, null);
  });
});

describe('Chuyển khoản: webhook xác nhận tiền về', () => {
  test('Webhook phải có khóa bí mật đúng; dữ liệu sai định dạng bị từ chối', async () => {
    const body = { transactionId: uid('T'), amount: 1000, content: 'x' };
    assert.equal((await webhook(body, null)).status, 403, 'thiếu khóa');
    assert.equal((await webhook(body, 'sai-khoa')).status, 403, 'sai khóa');
    assert.equal((await webhook({ amount: 1000 })).status, 400, 'thiếu mã giao dịch');
    assert.equal((await webhook({ transactionId: uid('T'), amount: -5, content: 'x' })).status, 400, 'số tiền âm');
    assert.equal((await webhook({ transactionId: uid('T'), amount: 'abc' })).status, 400);
  });

  test('Nội dung không có mã đơn / mã đơn lạ / sai tài khoản / chuyển thiếu: không ghi nhận, đơn vẫn chờ thanh toán', async () => {
    const { c, order } = await newOrder();
    const memo = order.payment.transferContent;
    assert.equal((await webhook({ transactionId: uid('T'), amount: order.totalAmount, content: 'tien an trua' })).data.result, 'IGNORED');
    assert.equal((await webhook({ transactionId: uid('T'), amount: 1000, content: 'NSVORD00000000000' })).data.result, 'UNKNOWN_ORDER');
    assert.equal((await webhook({ transactionId: uid('T'), amount: order.totalAmount, content: memo, accountNumber: '999999' })).data.result, 'WRONG_ACCOUNT');
    const short = await webhook({ transactionId: uid('T'), amount: order.totalAmount - 1, content: memo });
    assert.equal(short.data.result, 'AMOUNT_MISMATCH');
    const after = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.equal(after.data.paymentStatus, 'PENDING');
    assert.equal(after.data.status, 'PENDING');
  });

  test('Đơn chuyển khoản chưa thanh toán không thể chuyển sang xử lý/giao hàng', async () => {
    const admin = await login(SEED.admin);
    const { order } = await newOrder();
    assert.equal((await api('PUT', `/admin/orders/${order.id}/status`, { token: admin.token, body: { status: 'CONFIRMED' } })).status, 200);
    const r = await api('PUT', `/admin/orders/${order.id}/status`, { token: admin.token, body: { status: 'PROCESSING' } });
    assert.equal(r.status, 400, r.text);
    assert.match(r.json.message, /chưa được thanh toán/);
  });

  test('Tiền về đủ → ghi nhận thanh toán, tự xác nhận đơn, QR biến mất; nội dung có chữ thường/ký tự thừa vẫn nhận diện được', async () => {
    const { c, order } = await newOrder();
    const txn = uid('BANK');
    const r = await webhook({ transactionId: txn, amount: order.totalAmount, content: `MBVCB.${order.payment.transferContent.toLowerCase()}.CT tu NGUYEN VAN A` });
    assert.equal(r.status, 200);
    assert.equal(r.data.result, 'PAID');
    assert.equal(r.data.orderCode, order.orderCode);
    const after = await api('GET', `/orders/${order.id}`, { token: c.token });
    assert.equal(after.data.status, 'CONFIRMED');
    assert.equal(after.data.paymentStatus, 'SUCCESS');
    assert.equal(after.data.payment.transactionCode, txn);
    assert.ok(after.data.payment.paidAt);
    assert.equal(after.data.payment.qrPayload ?? null, null, 'đã thanh toán thì không còn QR');
    // sau khi thanh toán admin xử lý tiếp được
    const admin = await login(SEED.admin);
    assert.equal((await api('PUT', `/admin/orders/${order.id}/status`, { token: admin.token, body: { status: 'PROCESSING' } })).status, 200);
  });

  test('IDEMPOTENT: cùng mã giao dịch gửi lại nhiều lần chỉ ghi nhận một lần, thời điểm thanh toán không đổi', async () => {
    const { c, order } = await newOrder();
    const body = { transactionId: uid('BANK'), amount: order.totalAmount, content: order.payment.transferContent };
    assert.equal((await webhook(body)).data.result, 'PAID');
    const paidAt = (await api('GET', `/orders/${order.id}/payment`, { token: c.token })).data.paidAt;
    for (let i = 0; i < 3; i++) assert.equal((await webhook(body)).data.result, 'DUPLICATE');
    assert.equal((await api('GET', `/orders/${order.id}/payment`, { token: c.token })).data.paidAt, paidAt);
  });

  test('IDEMPOTENT + đồng thời: 8 webhook giống hệt gửi cùng lúc → đúng 1 PAID, 7 DUPLICATE', async () => {
    const { order } = await newOrder();
    const body = { transactionId: uid('BANK'), amount: order.totalAmount, content: order.payment.transferContent };
    const res = await Promise.all(Array.from({ length: 8 }, () => webhook(body)));
    assert.ok(res.every((r) => r.status === 200), res.map((r) => r.status).join());
    const results = res.map((r) => r.data.result);
    assert.equal(results.filter((x) => x === 'PAID').length, 1, results.join());
    assert.equal(results.filter((x) => x === 'DUPLICATE').length, 7, results.join());
  });

  test('Nhiều giao dịch KHÁC mã cho cùng một đơn gửi đồng thời → chỉ một giao dịch được ghi nhận, các giao dịch còn lại báo ALREADY_PAID', async () => {
    const { c, order } = await newOrder();
    const txns = Array.from({ length: 5 }, () => uid('BANK'));
    const res = await Promise.all(txns.map((t) => webhook({ transactionId: t, amount: order.totalAmount, content: order.payment.transferContent })));
    const results = res.map((r) => r.data.result);
    assert.equal(results.filter((x) => x === 'PAID').length, 1, results.join());
    assert.equal(results.filter((x) => x === 'ALREADY_PAID').length, 4, results.join());
    const winner = (await api('GET', `/orders/${order.id}/payment`, { token: c.token })).data.transactionCode;
    assert.ok(txns.includes(winner));
  });

  test('Một mã giao dịch không thể dùng để thanh toán cho hai đơn khác nhau', async () => {
    const [a, b] = [await newOrder(), await newOrder()];
    const txn = uid('BANK');
    assert.equal((await webhook({ transactionId: txn, amount: a.order.totalAmount, content: a.order.payment.transferContent })).data.result, 'PAID');
    const second = await webhook({ transactionId: txn, amount: b.order.totalAmount, content: b.order.payment.transferContent });
    assert.equal(second.data.result, 'DUPLICATE');
    assert.equal((await api('GET', `/orders/${b.order.id}`, { token: b.c.token })).data.paymentStatus, 'PENDING');
  });

  test('Tiền về cho đơn đã hủy không được ghi nhận (cần hoàn tiền)', async () => {
    const admin = await login(SEED.admin);
    const { c, order } = await newOrder();
    assert.equal((await api('PUT', `/admin/orders/${order.id}/status`, { token: admin.token, body: { status: 'CANCELLED' } })).status, 200);
    const r = await webhook({ transactionId: uid('BANK'), amount: order.totalAmount, content: order.payment.transferContent });
    assert.equal(r.data.result, 'ORDER_CANCELLED');
    assert.equal((await api('GET', `/orders/${order.id}`, { token: c.token })).data.paymentStatus, 'PENDING');
  });
});

describe('Chuyển khoản: admin xác nhận thủ công', () => {
  test('Xác nhận thủ công đúng một lần (idempotent), khách không được gọi, đơn COD bị từ chối', async () => {
    const admin = await login(SEED.admin);
    const { c, order } = await newOrder();
    const url = `/admin/orders/${order.id}/payment/confirm`;
    assert.equal((await api('PUT', url, { token: c.token, body: {} })).status, 403);
    const first = await api('PUT', url, { token: admin.token, body: { transactionCode: uid('MANUAL') } });
    assert.equal(first.status, 200, first.text);
    assert.equal(first.data.status, 'SUCCESS');
    const second = await api('PUT', url, { token: admin.token, body: { transactionCode: 'KHAC-HAN' } });
    assert.equal(second.status, 200);
    assert.equal(second.data.transactionCode, first.data.transactionCode, 'lần gọi lại không đổi mã giao dịch');
    assert.equal(second.data.paidAt, first.data.paidAt);
    assert.equal((await api('GET', `/orders/${order.id}`, { token: c.token })).data.status, 'CONFIRMED');
    const cod = await newOrder({ method: 'COD' });
    assert.equal((await api('PUT', `/admin/orders/${cod.order.id}/payment/confirm`, { token: admin.token, body: {} })).status, 400);
  });
});

describe('Idempotency-Key khi đặt hàng', () => {
  test('Gửi lại cùng khóa + cùng nội dung → trả về đúng đơn đã tạo (200, Idempotent-Replayed), không tạo thêm đơn', async () => {
    const key = uid('order');
    const { c, body, order } = await newOrder({ key });
    const again = await api('POST', '/orders', { token: c.token, body, headers: { 'Idempotency-Key': key } });
    assert.equal(again.status, 200, again.text);
    assert.equal(again.headers.get('idempotent-replayed'), 'true');
    assert.equal(again.data.id, order.id);
    assert.equal(again.data.orderCode, order.orderCode);
    assert.equal(again.data.payment.transferContent, order.payment.transferContent, 'cùng mã QR');
    const orders = (await api('GET', '/orders', { token: c.token })).data;
    assert.equal(orders.length, 1, 'không sinh thêm đơn');
  });

  test('Cùng khóa nhưng nội dung khác → 409; khóa sai định dạng → 400', async () => {
    const key = uid('order');
    const { c, body } = await newOrder({ key });
    const diff = await api('POST', '/orders', { token: c.token, body: { ...body, paymentMethod: 'COD' }, headers: { 'Idempotency-Key': key } });
    assert.equal(diff.status, 409, diff.text);
    for (const bad of ['short', 'has space inside', "x'; DROP TABLE orders;--", 'a'.repeat(65)]) {
      const r = await api('POST', '/orders', { token: c.token, body, headers: { 'Idempotency-Key': bad } });
      assert.equal(r.status, 400, `${bad}: ${r.status}`);
    }
  });

  test('Không có khóa: đặt lại khi giỏ đã trống vẫn bị từ chối như cũ (400)', async () => {
    const { c, body } = await newOrder();
    assert.equal((await api('POST', '/orders', { token: c.token, body })).status, 400);
  });

  test('Khóa chỉ có hiệu lực theo từng khách: hai khách dùng cùng khóa tạo hai đơn riêng', async () => {
    const key = uid('shared');
    const [a, b] = [await newOrder({ key }), await newOrder({ key })];
    assert.notEqual(a.order.id, b.order.id);
  });

  test('ĐỒNG THỜI: 6 request cùng khóa → chỉ có 1 đơn, mọi phản hồi cùng trỏ tới đơn đó', async () => {
    const c = await registerCustomer('idem');
    const p = await firstProduct();
    const addr = await createAddress(c.token);
    await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1 } });
    const key = uid('race');
    const body = { addressId: addr.id, paymentMethod: 'BANK_TRANSFER' };
    const res = await Promise.all(Array.from({ length: 6 }, () => api('POST', '/orders', { token: c.token, body, headers: { 'Idempotency-Key': key } })));
    const statuses = res.map((r) => r.status);
    assert.ok(res.every((r) => r.status === 200 || r.status === 201), statuses.join());
    assert.equal(new Set(res.map((r) => r.data.id)).size, 1, 'mọi phản hồi cùng một đơn');
    assert.equal(res.filter((r) => r.status === 201).length, 1, `đúng 1 request tạo đơn mới: ${statuses.join()}`);
    assert.equal((await api('GET', '/orders', { token: c.token })).data.length, 1);
  });
});
