// Admin E2E: quản lý người dùng — danh sách thật, khóa / mở khóa, khóa thì không đăng nhập / làm mới token được
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { api, login, registerCustomer, SEED } from '../lib/api.js';

describe('Admin E2E: quản lý người dùng', () => {
  const s = {};

  test('1. Danh sách người dùng: chỉ ADMIN xem được, có tài khoản mới với vai trò và số liệu', async () => {
    const admin = await login(SEED.admin);
    s.adminToken = admin.token;
    s.adminId = admin.user.userId;
    s.customer = await registerCustomer('admin-users');

    const r = await api('GET', '/admin/users', { token: s.adminToken });
    assert.equal(r.status, 200, r.text);
    assert.ok(Array.isArray(r.data));
    const me = r.data.find((u) => u.id === s.adminId);
    assert.ok(me?.roles.includes('ADMIN'));

    const c = r.data.find((u) => u.email === s.customer.email);
    assert.ok(c, 'tài khoản vừa đăng ký có trong danh sách');
    s.customerId = c.id;
    assert.deepEqual(c.roles, ['CUSTOMER']);
    assert.equal(c.status, 'ACTIVE');
    assert.equal(c.ordersCount, 0);
    assert.equal(Number(c.totalSpent), 0);
    // Mới nhất trước
    const times = r.data.map((u) => u.createdAt).filter(Boolean);
    assert.deepEqual([...times].sort().reverse(), times);

    assert.equal((await api('GET', '/admin/users', { token: s.customer.token })).status, 403);
    assert.equal((await api('GET', '/admin/users')).status, 401);
    assert.equal(
      (await api('PATCH', `/admin/users/${s.customerId}/status`, { token: s.customer.token, body: { status: 'BANNED' } })).status,
      403,
    );
  });

  test('2. Không tự khóa mình, không khóa admin, trạng thái lạ bị từ chối', async () => {
    const self = await api('PATCH', `/admin/users/${s.adminId}/status`, { token: s.adminToken, body: { status: 'BANNED' } });
    assert.equal(self.status, 400);
    assert.match(self.json.message, /chính mình/);

    const bad = await api('PATCH', `/admin/users/${s.customerId}/status`, { token: s.adminToken, body: { status: 'PENDING' } });
    assert.equal(bad.status, 400);
    assert.equal((await api('PATCH', '/admin/users/99999999/status', { token: s.adminToken, body: { status: 'BANNED' } })).status, 404);
  });

  test('3. Khóa: không đăng nhập, không làm mới token, token cũ bị từ chối; mở khóa thì dùng lại được', async () => {
    assert.equal((await api('GET', '/users/me', { token: s.customer.token })).status, 200);

    const lock = await api('PATCH', `/admin/users/${s.customerId}/status`, { token: s.adminToken, body: { status: 'BANNED' } });
    assert.equal(lock.status, 200, lock.text);
    assert.equal(lock.data.status, 'BANNED');

    assert.equal((await api('GET', '/users/me', { token: s.customer.token })).status, 401, 'access token cũ bị từ chối');
    const relog = await api('POST', '/auth/login', { body: { email: s.customer.email, password: s.customer.password } });
    assert.equal(relog.status, 400);
    const refresh = await api('POST', '/auth/refresh-token', { body: { refreshToken: s.customer.refreshToken } });
    assert.notEqual(refresh.status, 200, 'refresh token đã bị thu hồi');

    const unlock = await api('PATCH', `/admin/users/${s.customerId}/status`, { token: s.adminToken, body: { status: 'ACTIVE' } });
    assert.equal(unlock.status, 200, unlock.text);
    assert.equal(unlock.data.status, 'ACTIVE');
    const again = await login({ email: s.customer.email, password: s.customer.password });
    assert.equal((await api('GET', '/users/me', { token: again.token })).status, 200);
  });
});
