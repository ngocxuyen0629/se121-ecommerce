// Security: JWT, role authorization, IDOR, input validation, password hashing, CORS, brute-force, race condition
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { describe, test } from 'node:test';
import { API, api, call, createAddress, login, registerCustomer, SEED, uniqueEmail } from '../lib/api.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const forge = (header, payload, secret = 'attacker-secret-attacker-secret-attacker-secret') => {
  const data = `${b64(header)}.${b64(payload)}`;
  const sig = secret ? crypto.createHmac('sha256', secret).update(data).digest('base64url') : '';
  return `${data}.${sig}`;
};

const firstProduct = async () => (await api('GET', '/products?size=1')).data.content[0];

describe('A. Xác thực & JWT', () => {
  const protectedCalls = [
    ['GET', '/cart'],
    ['POST', '/cart/items', { productId: 1, quantity: 1 }],
    ['GET', '/orders'],
    ['POST', '/orders', { addressId: 1, paymentMethod: 'COD' }],
    ['POST', '/checkout/preview', {}],
    ['GET', '/addresses'],
    ['GET', '/users/me'],
    ['PUT', '/users/me', { name: 'x' }],
    ['POST', '/vouchers/apply', { code: 'WELCOME10' }],
    ['GET', '/reviews/eligibility?productId=1'],
    ['POST', '/reviews/products/1', { rating: 5 }],
    ['GET', '/admin/orders'],
    ['GET', '/admin/vouchers'],
    ['POST', '/admin/products', {}],
  ];

  test('API cần đăng nhập trả 401 khi không có token', async () => {
    for (const [m, p, body] of protectedCalls) {
      const r = await api(m, p, { body });
      assert.equal(r.status, 401, `${m} ${p} phải 401, thực tế ${r.status}`);
    }
  });

  test('API công khai truy cập tự do: sản phẩm, danh mục, vùng, truy xuất', async () => {
    for (const p of ['/products', '/categories', '/products/regions']) assert.equal((await api('GET', p)).status, 200, p);
  });

  test('Token giả mạo bị từ chối (401): chuỗi bậy, chữ ký sai khóa, alg=none, sửa payload thành ADMIN', async () => {
    const now = Math.floor(Date.now() / 1000);
    const payload = { sub: SEED.admin.email, userId: 1, role: 'ADMIN', iat: now, exp: now + 3600 };
    const tokens = {
      'chuỗi bậy': 'abc.def.ghi',
      'ký bằng khóa kẻ tấn công': forge({ alg: 'HS256', typ: 'JWT' }, payload),
      'alg=none': forge({ alg: 'none', typ: 'JWT' }, payload, ''),
      'token rỗng': '',
    };
    const real = await login(SEED.customer);
    const [h, , sig] = real.token.split('.');
    tokens['sửa payload thành ADMIN giữ nguyên chữ ký'] = `${h}.${b64({ ...payload, sub: SEED.customer.email })}.${sig}`;
    for (const [name, token] of Object.entries(tokens)) {
      const r = await api('GET', '/admin/orders', { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      assert.equal(r.status, 401, `${name} phải bị từ chối, thực tế ${r.status}`);
    }
  });

  test('Token đã hết hạn bị từ chối', async () => {
    const past = Math.floor(Date.now() / 1000) - 7200;
    const expired = forge({ alg: 'HS256', typ: 'JWT' }, { sub: SEED.customer.email, iat: past - 900, exp: past });
    assert.equal((await api('GET', '/users/me', { headers: { Authorization: `Bearer ${expired}` } })).status, 401);
  });

  test('Header Authorization sai định dạng (Basic/không có Bearer) bị từ chối', async () => {
    const real = await login(SEED.customer);
    for (const value of [`Basic ${real.token}`, real.token, 'Bearer']) {
      assert.equal((await api('GET', '/users/me', { headers: { Authorization: value } })).status, 401, value.slice(0, 15));
    }
  });

  test('Refresh token không hợp lệ không cấp được access token', async () => {
    const r = await api('POST', '/auth/refresh-token', { body: { refreshToken: crypto.randomUUID() } });
    assert.ok([400, 401, 403].includes(r.status), `thực tế ${r.status}`);
    assert.equal(r.data?.accessToken, undefined);
  });

  test('Đăng xuất thu hồi refresh token: sau logout không làm mới được access token', async () => {
    const c = await registerCustomer('logout');
    const out = await api('POST', '/auth/logout', { token: c.token, body: { refreshToken: c.refreshToken } });
    assert.ok([200, 204].includes(out.status), `POST /auth/logout thực tế ${out.status}`);
    const again = await api('POST', '/auth/refresh-token', { body: { refreshToken: c.refreshToken } });
    assert.ok([400, 401, 403].includes(again.status), `refresh sau logout phải bị từ chối, thực tế ${again.status}`);
  });

  test('Sai mật khẩu và email không tồn tại cho cùng phản hồi (không lộ email đã đăng ký)', async () => {
    const wrongPass = await api('POST', '/auth/login', { body: { email: SEED.customer.email, password: 'sai-mat-khau-1' } });
    const noUser = await api('POST', '/auth/login', { body: { email: 'khong.ton.tai@test.local', password: 'sai-mat-khau-1' } });
    assert.equal(wrongPass.status, 401);
    assert.equal(noUser.status, 401);
    assert.equal(wrongPass.json.message, noUser.json.message);
  });

  test('Chống dò mật khẩu: nhiều lần đăng nhập sai liên tiếp bị chặn (429)', async () => {
    const email = uniqueEmail('brute');
    await api('POST', '/auth/register', { body: { email, password: 'Test@12345', fullName: 'B' } });
    const codes = [];
    for (let i = 0; i < 25; i++) codes.push((await api('POST', '/auth/login', { body: { email, password: `sai-${i}-xxxx` } })).status);
    assert.ok(codes.includes(429), `25 lần sai liên tiếp phải bị 429, thực tế: ${[...new Set(codes)]}`);
    // khi bị khóa, ngay cả mật khẩu đúng cũng chưa được vào
    const right = await api('POST', '/auth/login', { body: { email, password: 'Test@12345' } });
    assert.equal(right.status, 429);
  });
});

describe('B. Phân quyền theo vai trò', () => {
  const adminCalls = [
    ['GET', '/admin/orders'],
    ['PUT', '/admin/orders/1/status', { status: 'CONFIRMED' }],
    ['GET', '/admin/vouchers'],
    ['POST', '/admin/vouchers', { code: 'HACK', discountType: 'FIXED', discountValue: 1 }],
    ['GET', '/admin/products'],
    ['POST', '/admin/products', { name: 'x', categoryId: 1, price: 1, unit: 'KG' }],
    ['DELETE', '/admin/products/1'],
    ['GET', '/admin/batches'],
    ['POST', '/categories', { name: 'hack' }],
    ['PUT', '/categories/1', { name: 'hack' }],
    ['DELETE', '/categories/1'],
  ];

  test('Khách hàng gọi API quản trị bị 403', async () => {
    const c = await registerCustomer('rbac');
    for (const [m, p, body] of adminCalls) {
      const r = await api(m, p, { token: c.token, body });
      assert.equal(r.status, 403, `${m} ${p} phải 403, thực tế ${r.status}`);
    }
  });

  test('Vendor gọi API quản trị bị 403', async () => {
    const v = await registerCustomer('vendor', { role: 'VENDOR' });
    for (const [m, p, body] of adminCalls.slice(0, 5)) {
      const r = await api(m, p, { token: v.token, body });
      assert.equal(r.status, 403, `${m} ${p} phải 403, thực tế ${r.status}`);
    }
  });

  test('Không thể tự đăng ký quyền ADMIN (leo thang đặc quyền)', async () => {
    const email = uniqueEmail('evil');
    const r = await api('POST', '/auth/register', { body: { email, password: 'Test@12345', fullName: 'Evil', role: 'ADMIN' } });
    if (r.status === 201) {
      assert.notEqual(r.data.role, 'ADMIN', 'đăng ký không được tạo tài khoản ADMIN');
      assert.equal((await api('GET', '/admin/orders', { token: r.data.accessToken })).status, 403);
    } else {
      assert.ok([400, 403].includes(r.status));
    }
  });

  test('Không thể tự nâng quyền qua cập nhật profile (mass assignment)', async () => {
    const c = await registerCustomer('mass');
    await api('PUT', '/users/me', { token: c.token, body: { name: 'Hack', role: 'ADMIN', email: 'admin@agrimarket.vn', status: 'ACTIVE' } });
    assert.equal((await api('GET', '/admin/orders', { token: c.token })).status, 403);
    const me = await api('GET', '/users/me', { token: c.token });
    assert.equal(me.data.email, c.email, 'không đổi được email qua profile');
  });
});

describe('C. Quyền sở hữu dữ liệu (IDOR)', () => {
  test('Khách B không đọc/ghi được đơn, địa chỉ, giỏ hàng của khách A', async () => {
    const a = await registerCustomer('ownerA');
    const b = await registerCustomer('otherB');
    const p = await firstProduct();
    const addrA = await createAddress(a.token);
    const cartA = await api('POST', '/cart/items', { token: a.token, body: { productId: p.id, quantity: 1 } });
    const itemA = cartA.data.items[0];
    const orderA = await api('POST', '/orders', { token: a.token, body: { addressId: addrA.id, paymentMethod: 'COD' } });
    assert.equal(orderA.status, 201);

    // đơn hàng của A
    const read = await api('GET', `/orders/${orderA.data.id}`, { token: b.token });
    assert.ok([403, 404].includes(read.status), `đọc đơn người khác: ${read.status}`);
    const listB = await api('GET', '/orders', { token: b.token });
    assert.equal(listB.data.some((o) => o.id === orderA.data.id), false);

    // địa chỉ của A
    const upd = await api('PUT', `/addresses/${addrA.id}`, { token: b.token, body: { receiverName: 'Hack', receiverPhone: '0987654321', detailAddress: 'x' } });
    assert.ok([403, 404].includes(upd.status), `sửa địa chỉ người khác: ${upd.status}`);
    const del = await api('DELETE', `/addresses/${addrA.id}`, { token: b.token });
    assert.ok([403, 404].includes(del.status), `xóa địa chỉ người khác: ${del.status}`);
    const setDef = await api('PATCH', `/addresses/${addrA.id}/default`, { token: b.token });
    assert.ok([403, 404].includes(setDef.status), `đặt mặc định địa chỉ người khác: ${setDef.status}`);

    // đặt hàng bằng địa chỉ của A
    await api('POST', '/cart/items', { token: b.token, body: { productId: p.id, quantity: 1 } });
    const useAddr = await api('POST', '/orders', { token: b.token, body: { addressId: addrA.id, paymentMethod: 'COD' } });
    assert.ok([403, 404].includes(useAddr.status), `dùng địa chỉ người khác để đặt hàng: ${useAddr.status}`);

    // dòng giỏ hàng của A
    const putItem = await api('PUT', `/cart/items/${itemA.id}`, { token: b.token, body: { quantity: 99 } });
    assert.ok([403, 404].includes(putItem.status), `sửa dòng giỏ của người khác: ${putItem.status}`);
    const delItem = await api('DELETE', `/cart/items/${itemA.id}`, { token: b.token });
    assert.ok([403, 404].includes(delItem.status), `xóa dòng giỏ của người khác: ${delItem.status}`);
  });

  test('Khách không thể tự đổi trạng thái đơn hàng của mình (chỉ admin)', async () => {
    const c = await registerCustomer('selfdeliver');
    const p = await firstProduct();
    const addr = await createAddress(c.token);
    await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1 } });
    const o = await api('POST', '/orders', { token: c.token, body: { addressId: addr.id, paymentMethod: 'COD' } });
    const r = await api('PUT', `/admin/orders/${o.data.id}/status`, { token: c.token, body: { status: 'DELIVERED' } });
    assert.equal(r.status, 403);
    const sneaky = await api('PUT', `/orders/${o.data.id}/status`, { token: c.token, body: { status: 'DELIVERED' } });
    assert.ok([403, 404, 405].includes(sneaky.status), `không có endpoint cho khách đổi trạng thái: ${sneaky.status}`);
    assert.equal((await api('GET', `/orders/${o.data.id}`, { token: c.token })).data.status, 'PENDING');
  });
});

describe('D. Kiểm tra dữ liệu đầu vào', () => {
  test('Đăng ký: email sai định dạng, mật khẩu ngắn, thiếu trường, chuỗi quá dài → 400 (không 500)', async () => {
    const base = { email: uniqueEmail('val'), password: 'Test@12345', fullName: 'A' };
    const cases = [
      { ...base, email: 'khong-phai-email' },
      { ...base, password: '123' },
      { ...base, fullName: '' },
      { password: 'Test@12345', fullName: 'A' },
      { ...base, email: `${'a'.repeat(300)}@test.local` },
      { ...base, fullName: 'N'.repeat(100_000) },
      { ...base, role: 'SUPERUSER' },
    ];
    for (const [i, body] of cases.entries()) {
      const r = await api('POST', '/auth/register', { body });
      assert.ok(r.status >= 400 && r.status < 500, `case ${i} phải là lỗi 4xx, thực tế ${r.status}: ${r.text?.slice(0, 120)}`);
    }
  });

  test('JSON hỏng, sai kiểu dữ liệu, tham số đường dẫn sai kiểu → 400 (không 500)', async () => {
    const c = await registerCustomer('json');
    assert.equal((await api('POST', '/auth/login', { body: '{"email": ' })).status, 400);
    assert.equal((await api('POST', '/cart/items', { token: c.token, body: { productId: 'abc', quantity: 1 } })).status, 400);
    assert.equal((await api('POST', '/cart/items', { token: c.token, body: { productId: 1, quantity: 'nhiều' } })).status, 400);
    assert.equal((await api('GET', '/products/abc')).status, 400);
    assert.equal((await api('GET', '/products?categoryId=xyz')).status, 400);
    assert.equal((await api('GET', '/products?sort=1;DROP TABLE products')).status, 200, 'sort lạ rơi về mặc định');
    assert.equal((await api('GET', '/products?season=MUA_LA')).status, 400);
  });

  test('Số lượng bất thường trong giỏ hàng bị từ chối: âm, 0, số khổng lồ, quá nhiều chữ số thập phân', async () => {
    const c = await registerCustomer('qty');
    const p = await firstProduct();
    for (const q of [-5, 0, 1001, 1e15, 99999999999999999999]) {
      const r = await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: q } });
      assert.ok(r.status >= 400 && r.status < 500, `quantity=${q} phải 4xx, thực tế ${r.status}`);
    }
  });

  test('SQL injection trong từ khóa/đăng nhập/mã voucher không gây lỗi hay lộ dữ liệu', async () => {
    const payloads = [`' OR '1'='1`, `'; DROP TABLE products; --`, `" OR 1=1 --`, `%' UNION SELECT password FROM users --`];
    const total = (await api('GET', '/products?size=1')).data.totalElements;
    for (const kw of payloads) {
      const r = await api('GET', `/products?keyword=${encodeURIComponent(kw)}&size=100`);
      assert.equal(r.status, 200, kw);
      assert.equal(r.data.totalElements, 0, `keyword ${kw} không được khớp mọi sản phẩm`);
      assert.equal(r.text.includes('$2'), false, 'không lộ hash mật khẩu');
      const l = await api('POST', '/auth/login', { body: { email: `${kw}@x.com`, password: kw } });
      assert.ok([400, 401, 429].includes(l.status), `login với payload SQLi: ${l.status}`);
    }
    assert.equal((await api('GET', '/products?size=1')).data.totalElements, total, 'bảng products còn nguyên');
  });

  test('XSS: nội dung đánh giá/địa chỉ được lưu nguyên văn dưới dạng chuỗi JSON (frontend React tự escape), không gây lỗi', async () => {
    const c = await registerCustomer('xss');
    const addr = await createAddress(c.token, { receiverName: '<script>alert(1)</script>' });
    assert.equal(addr.receiverName, '<script>alert(1)</script>');
    const list = await api('GET', '/addresses', { token: c.token });
    assert.match(list.headers.get('content-type'), /application\/json/, 'luôn trả JSON, không phải HTML');
  });

  test('Phân trang: size/page bất thường được chặn trần, không 500', async () => {
    const big = await api('GET', '/products?size=100000');
    assert.equal(big.status, 200);
    assert.ok(big.data.content.length <= 100, 'chặn trần kích thước trang');
    for (const q of ['page=-1', 'size=0', 'size=-5', 'page=999999']) assert.equal((await api('GET', `/products?${q}`)).status, 200, q);
  });

  test('Method không hỗ trợ → 405, route lạ → 404 (không 500)', async () => {
    assert.equal((await api('DELETE', '/products')).status === 405 || (await api('DELETE', '/products')).status === 401, true);
    assert.equal((await api('GET', '/khong-co-route')).status === 404 || (await api('GET', '/khong-co-route')).status === 401, true);
  });

  test('Giá/tổng tiền do client gửi lên bị bỏ qua: tổng đơn luôn tính ở backend', async () => {
    const c = await registerCustomer('tamper');
    const p = await firstProduct();
    const addr = await createAddress(c.token);
    await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1, unitPrice: 1, price: 1 } });
    const preview = await api('POST', '/checkout/preview', { token: c.token, body: {} });
    const o = await api('POST', '/orders', {
      token: c.token,
      body: { addressId: addr.id, paymentMethod: 'COD', totalAmount: 1, subtotal: 1, shippingFee: 0, discountAmount: 999999, status: 'DELIVERED' },
    });
    assert.equal(o.status, 201);
    assert.equal(o.data.totalAmount, preview.data.totalAmount);
    assert.equal(o.data.status, 'PENDING');
    assert.equal(o.data.items[0].unitPrice, p.price);
  });

  test('Voucher không dùng được cho đơn chưa đạt tối thiểu và không vượt trần giảm giá', async () => {
    const c = await registerCustomer('vchcap');
    const cheap = (await api('GET', '/products?maxPrice=20000&size=1')).data.content[0];
    await api('POST', '/cart/items', { token: c.token, body: { productId: cheap.id, quantity: 1 } });
    // WELCOME10 yêu cầu đơn tối thiểu 100.000đ
    assert.equal((await api('POST', '/vouchers/apply', { token: c.token, body: { code: 'WELCOME10' } })).status, 400);
    await api('POST', '/cart/items', { token: c.token, body: { productId: cheap.id, quantity: 999 } });
    const big = await api('POST', '/vouchers/apply', { token: c.token, body: { code: 'WELCOME10' } });
    assert.equal(big.status, 200);
    assert.ok(Number(big.data.discountAmount) <= 50000, 'trần giảm giá 50.000đ');
  });
});

describe('E. Mật khẩu & lộ thông tin', () => {
  test('Mật khẩu được băm BCrypt trong DB và không bao giờ xuất hiện trong response', async () => {
    const c = await registerCustomer('hash');
    for (const r of [await api('GET', '/users/me', { token: c.token }), await api('POST', '/auth/login', { body: { email: c.email, password: c.password } })]) {
      assert.equal(r.text.includes(c.password), false);
      assert.equal(/"password"/i.test(r.text), false, 'response không có trường password');
    }
    let rows;
    try {
      rows = execFileSync('docker', ['exec', 'agri-postgres-test', 'psql', '-U', 'postgres', '-d', 'agri_test', '-tAc', `select password from users where email='${c.email}'`], { encoding: 'utf8' }).trim();
    } catch {
      return; // không có docker: bỏ qua kiểm tra DB
    }
    assert.match(rows, /^\$2[aby]\$\d{2}\$/, 'mật khẩu phải là hash BCrypt');
    assert.notEqual(rows, c.password);
  });

  test('Thông báo lỗi không lộ chi tiết nội bộ (stack trace, tên lớp, SQL)', async () => {
    const probes = [
      await api('POST', '/auth/login', { body: '{bad json' }),
      await api('GET', '/products/abc'),
      await api('POST', '/auth/register', { body: { email: 'x', password: 'y' } }),
    ];
    for (const r of probes) {
      assert.equal(/Exception|at com\.|org\.springframework|hibernate|SQL|jdbc|java\.|NullPointer/i.test(r.text), false, `lộ thông tin nội bộ: ${r.text.slice(0, 200)}`);
    }
  });

  test('Response không để lộ header công nghệ/stack nhạy cảm (X-Powered-By)', async () => {
    const r = await api('GET', '/products?size=1');
    assert.equal(r.headers.get('x-powered-by'), null);
  });
});

describe('F. CORS', () => {
  const preflight = (origin) =>
    call('OPTIONS', `${API}/products`, { headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' }, raw: true });

  test('Origin của frontend được phép', async () => {
    const r = await preflight('http://localhost:5173');
    assert.ok(r.status < 400);
    assert.ok(['http://localhost:5173', '*'].includes(r.headers.get('access-control-allow-origin')));
  });

  test('Origin lạ (trang độc hại) KHÔNG được phép gọi API', async () => {
    const r = await preflight('https://evil.example.com');
    const allow = r.headers.get('access-control-allow-origin');
    assert.ok(allow === null || r.status === 403, `Origin lạ không được cho phép, thực tế Access-Control-Allow-Origin=${allow}`);
  });
});

describe('G. Race condition', () => {
  test('Gửi 8 yêu cầu đặt hàng đồng thời từ cùng một giỏ: chỉ tạo đúng 1 đơn', async () => {
    const c = await registerCustomer('race');
    const p = await firstProduct();
    const addr = await createAddress(c.token);
    await api('POST', '/cart/items', { token: c.token, body: { productId: p.id, quantity: 1 } });
    const results = await Promise.all(Array.from({ length: 8 }, () => api('POST', '/orders', { token: c.token, body: { addressId: addr.id, paymentMethod: 'COD' } })));
    const created = results.filter((r) => r.status === 201).length;
    const orders = (await api('GET', '/orders', { token: c.token })).data;
    assert.equal(created, 1, `chỉ 1 request được tạo đơn, thực tế ${created} (${results.map((r) => r.status)})`);
    assert.equal(orders.length, 1, 'không sinh đơn trùng');
  });

  test('Voucher giới hạn lượt dùng không bị vượt khi nhiều khách dùng đồng thời', async () => {
    const admin = await login(SEED.admin);
    const code = `RACE${Date.now()}`.slice(0, 20);
    const v = await api('POST', '/admin/vouchers', { token: admin.token, body: { code, discountType: 'FIXED', discountValue: 1000, usageLimit: 2, active: true } });
    assert.equal(v.status, 201);
    const p = await firstProduct();
    const users = await Promise.all(Array.from({ length: 6 }, (_, i) => registerCustomer(`vr${i}`)));
    await Promise.all(
      users.map(async (u) => {
        u.addr = await createAddress(u.token);
        await api('POST', '/cart/items', { token: u.token, body: { productId: p.id, quantity: 1 } });
      }),
    );
    const res = await Promise.all(users.map((u) => api('POST', '/orders', { token: u.token, body: { addressId: u.addr.id, paymentMethod: 'COD', voucherCode: code } })));
    const ok = res.filter((r) => r.status === 201).length;
    assert.equal(ok, 2, `voucher usageLimit=2 chỉ dùng được 2 lần, thực tế ${ok}`);
    await api('DELETE', `/admin/vouchers/${v.data.id}`, { token: admin.token });
  });
});
