// Admin E2E: kiểm duyệt đánh giá — danh sách, phân quyền, ẩn (khách không thấy, không tính điểm) → hiện lại
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { api, login, registerCustomer, SEED } from '../lib/api.js';

describe('Admin E2E: kiểm duyệt đánh giá', () => {
  const s = {};

  test('1. Chỉ ADMIN gọi được /admin/reviews', async () => {
    s.token = (await login(SEED.admin)).token;
    const r = await api('GET', '/admin/reviews', { token: s.token });
    assert.equal(r.status, 200, r.text);
    assert.ok(Array.isArray(r.data));
    s.reviews = r.data;

    assert.equal((await api('GET', '/admin/reviews')).status, 401, 'chưa đăng nhập');
    const customer = await registerCustomer('review-admin');
    assert.equal((await api('GET', '/admin/reviews', { token: customer.token })).status, 403, 'khách hàng bị chặn');
  });

  test('2. Danh sách mới nhất trước, có đủ thông tin, lọc được theo trạng thái', async () => {
    for (let i = 1; i < s.reviews.length; i++) {
      assert.ok(s.reviews[i - 1].createdAt >= s.reviews[i].createdAt, 'sắp xếp mới nhất trước');
    }
    for (const r of s.reviews) {
      assert.ok(r.customerName && r.productId && r.productName);
      assert.ok(['VISIBLE', 'HIDDEN'].includes(r.status));
    }
    const hidden = await api('GET', '/admin/reviews?status=HIDDEN', { token: s.token });
    assert.equal(hidden.status, 200);
    assert.ok(hidden.data.every((r) => r.status === 'HIDDEN'));
  });

  test('3. Ẩn đánh giá → khách không thấy, không tính điểm; hiện lại → khôi phục', async (t) => {
    const target = s.reviews.find((r) => r.status === 'VISIBLE');
    if (!target) return t.skip('Chưa có đánh giá đang hiển thị trong DB');
    const publicList = () => api('GET', `/products/${target.productId}/reviews?size=50`).then((r) => {
      assert.equal(r.status, 200, r.text);
      return r.data;
    });
    const before = await publicList();

    const hide = await api('PATCH', `/admin/reviews/${target.id}/visibility`, {
      token: s.token,
      body: { status: 'HIDDEN', reason: 'E2E kiểm duyệt' },
    });
    assert.equal(hide.status, 200, hide.text);
    assert.equal(hide.data.status, 'HIDDEN');
    assert.equal(hide.data.hiddenReason, 'E2E kiểm duyệt');
    try {
      const after = await publicList();
      assert.ok(!after.reviews.content.some((r) => r.id === target.id), 'đánh giá ẩn không hiển thị công khai');
      assert.equal(after.summary.total, before.summary.total - 1, 'không tính vào số lượt');
    } finally {
      const show = await api('PATCH', `/admin/reviews/${target.id}/visibility`, { token: s.token, body: { status: 'VISIBLE' } });
      assert.equal(show.status, 200, show.text);
      assert.equal(show.data.status, 'VISIBLE');
      assert.equal(show.data.hiddenReason, null);
    }
    assert.equal((await publicList()).summary.total, before.summary.total);
  });

  test('4. Validate: thiếu trạng thái → 400, id không tồn tại → 404', async () => {
    assert.equal((await api('PATCH', '/admin/reviews/1/visibility', { token: s.token, body: {} })).status, 400);
    assert.equal(
      (await api('PATCH', '/admin/reviews/99999999/visibility', { token: s.token, body: { status: 'HIDDEN' } })).status,
      404
    );
  });
});
