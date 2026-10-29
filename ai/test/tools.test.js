import './helpers.js';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { backendFail, backendOk, mockFetch, product } from './helpers.js';

const { executeTool } = await import('../src/chat.js');

// Danh mục được cache 5 phút trong chat.js nên mọi test dùng chung một danh sách
const CATEGORIES = [{ id: 1, name: 'Rau củ hữu cơ' }, { id: 2, name: 'Trái cây nhiệt đới' }];

let cards;
beforeEach(() => {
  cards = [];
});

const urlOf = (call) => new URL(call.url);

test('search_products: tách từ khóa, bỏ max_price = 0, gom thẻ sản phẩm', async () => {
  const calls = mockFetch(() => backendOk({ content: [product(1), product(2)] }));
  const r = await executeTool('search_products', { keyword: 'cà chua, xoài', region: '', max_price: 0 }, null, cards);

  assert.equal(r.error, undefined);
  assert.equal(JSON.parse(r.content).length, 2);
  assert.deepEqual(cards.map((c) => c.id), [1, 2]);
  assert.equal(cards[0].imageUrl, 'http://img/1.png');
  const q = urlOf(calls[0]).searchParams;
  assert.equal(q.get('keyword'), 'cà chua');
  assert.equal(q.has('maxPrice'), false);
  assert.equal(q.has('region'), false);
});

test('search_products: nới lỏng bộ lọc khi vùng/danh mục làm kết quả rỗng', async () => {
  const calls = mockFetch((c) => {
    const u = urlOf(c);
    if (u.pathname.endsWith('/categories')) return backendOk(CATEGORIES);
    // chỉ trả kết quả khi không còn lọc vùng/danh mục
    return backendOk({ content: u.searchParams.has('region') || u.searchParams.has('categoryId') ? [] : [product(7)] });
  });
  const r = await executeTool('search_products', { keyword: 'cà chua', category: 'trái cây', region: 'Hà Nội' }, null, cards);

  assert.deepEqual(JSON.parse(r.content).map((p) => p.id), [7]);
  const searches = calls.filter((c) => urlOf(c).pathname.endsWith('/products'));
  assert.equal(searches.length, 3, 'chặt -> bỏ vùng -> bỏ danh mục');
  assert.equal(urlOf(searches[0]).searchParams.get('categoryId'), '2', 'danh mục khớp gần đúng không dấu/có dấu');
});

test('search_products: không có từ khóa nhưng có danh mục thì liệt kê theo danh mục', async () => {
  const calls = mockFetch((c) =>
    urlOf(c).pathname.endsWith('/categories')
      ? backendOk(CATEGORIES)
      : backendOk({ content: [product(3)] }),
  );
  const r = await executeTool('search_products', { category: 'rau củ' }, null, cards);
  assert.deepEqual(JSON.parse(r.content).map((p) => p.id), [3]);
  assert.equal(urlOf(calls.find((c) => urlOf(c).pathname.endsWith('/products'))).searchParams.get('categoryId'), '1');
});

test('get_product_details: trả mô tả/bảo quản và thêm thẻ sản phẩm', async () => {
  mockFetch(() => backendOk(product(5, { freshnessNote: 'Bảo quản ngăn mát 4-7°C', vendorName: 'HTX A' })));
  const r = await executeTool('get_product_details', { product_id: 5 }, null, cards);
  const d = JSON.parse(r.content);
  assert.equal(d.freshnessAndStorageNote, 'Bảo quản ngăn mát 4-7°C');
  assert.equal(d.vendor, 'HTX A');
  assert.equal(cards[0].id, 5);
});

test('get_product_details: thiếu product_id hoặc sản phẩm không tồn tại thì báo lỗi cho LLM', async () => {
  mockFetch(() => backendFail(404, 'Không tìm thấy sản phẩm với id: 9'));
  assert.equal((await executeTool('get_product_details', {}, null, cards)).error, true);
  const r = await executeTool('get_product_details', { product_id: 9 }, null, cards);
  assert.equal(r.error, true);
  assert.match(r.content, /Không tìm thấy/);
});

test('get_my_order_status: chưa đăng nhập thì không gọi backend', async () => {
  const calls = mockFetch(() => backendOk([]));
  const r = await executeTool('get_my_order_status', {}, null, cards);
  assert.equal(r.error, true);
  assert.match(r.content, /chưa đăng nhập/i);
  assert.equal(calls.length, 0);
});

test('get_my_order_status: chuyển tiếp JWT, tìm theo mã, lấy đơn gần nhất, mã sai', async () => {
  const orders = [
    { orderCode: 'A1', status: 'SHIPPING', paymentMethod: 'COD', paymentStatus: 'PENDING', totalAmount: 100000, createdAt: 't', items: [{ productName: 'Xoài', quantity: 1, unit: 'KG' }] },
    { orderCode: 'A0', status: 'DELIVERED', items: [] },
  ];
  const calls = mockFetch(() => backendOk(orders));

  const latest = JSON.parse((await executeTool('get_my_order_status', {}, 'jwt-123', cards)).content);
  assert.equal(latest.orderCode, 'A1');
  assert.deepEqual(latest.items, ['Xoài x1 KG']);
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer jwt-123');

  const byCode = JSON.parse((await executeTool('get_my_order_status', { order_code: 'A0' }, 'jwt-123', cards)).content);
  assert.equal(byCode.status, 'DELIVERED');

  const missing = await executeTool('get_my_order_status', { order_code: 'ZZZ' }, 'jwt-123', cards);
  assert.equal(missing.error, true);
  assert.match(missing.content, /ZZZ/);
});

test('get_my_order_status: token hết hạn (401) và khách chưa có đơn', async () => {
  mockFetch(() => backendFail(401, 'expired'));
  const expired = await executeTool('get_my_order_status', {}, 'old', cards);
  assert.equal(expired.error, true);
  assert.match(expired.content, /hết hạn/);

  mockFetch(() => backendOk([]));
  const none = await executeTool('get_my_order_status', {}, 'jwt', cards);
  assert.equal(none.error, true);
  assert.match(none.content, /chưa có đơn/);
});

test('get_recommendations: product_id = 0 được coi là bỏ trống (gợi ý theo khách)', async () => {
  const calls = mockFetch((c) => {
    const p = urlOf(c).pathname;
    if (p.endsWith('/orders')) return backendOk([{ status: 'DELIVERED', items: [{ productId: 1 }] }]);
    return backendOk({ content: [product(1), product(2), product(3)] });
  });
  const r = await executeTool('get_recommendations', { product_id: 0 }, 'jwt', cards);
  const ids = JSON.parse(r.content).map((p) => p.id);
  assert.equal(ids.includes(1), false, 'không gợi ý lại sản phẩm đã mua');
  assert.ok(calls.some((c) => urlOf(c).pathname.endsWith('/orders')));
});

test('công cụ không tồn tại', async () => {
  const r = await executeTool('drop_database', {}, null, cards);
  assert.equal(r.error, true);
});
