import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildProfile, currentSeason, rank } from '../src/recommend.js';

const product = (id, categoryId, region, season, status = 'AVAILABLE') => ({ id, categoryId, region, season, status });
const NOW = new Date('2026-01-15'); // mùa đông

test('currentSeason theo tháng', () => {
  assert.equal(currentSeason(new Date('2026-04-01')), 'SPRING');
  assert.equal(currentSeason(new Date('2026-07-01')), 'SUMMER');
  assert.equal(currentSeason(new Date('2026-10-01')), 'AUTUMN');
  assert.equal(currentSeason(new Date('2026-12-01')), 'WINTER');
});

test('ưu tiên cùng danh mục + vùng miền, loại chính sản phẩm gốc', () => {
  const base = product(1, 10, 'Đà Lạt', 'WINTER');
  const candidates = [
    base,
    product(4, 20, 'Cần Thơ', 'SUMMER'),
    product(3, 10, 'Bến Tre', 'WINTER'),
    product(2, 10, 'Đà Lạt', 'WINTER'),
  ];
  const ids = rank(buildProfile([{ product: base, weight: 1 }]), candidates, new Set([1]), 3, NOW).map((p) => p.id);
  assert.deepEqual(ids, [2, 3, 4]);
});

test('bỏ sản phẩm hết hàng / ẩn', () => {
  const base = product(1, 10, 'Đà Lạt', 'WINTER');
  const candidates = [product(2, 10, 'Đà Lạt', 'WINTER', 'OUT_OF_STOCK'), product(3, 10, 'Đà Lạt', 'WINTER', 'HIDDEN'), product(4, 10, 'Đà Lạt', 'WINTER')];
  const ids = rank(buildProfile([{ product: base, weight: 1 }]), candidates, new Set([1]), 5, NOW).map((p) => p.id);
  assert.deepEqual(ids, [4]);
});

test('khách chưa có lịch sử: gợi ý theo mùa hiện tại', () => {
  const candidates = [product(1, 10, 'A', 'SUMMER'), product(2, 10, 'A', 'WINTER'), product(3, 10, 'A', 'ALL_YEAR')];
  const ids = rank(buildProfile([]), candidates, new Set(), 3, NOW).map((p) => p.id);
  assert.deepEqual(ids.slice(0, 2).sort(), [2, 3]);
  assert.equal(ids[2], 1);
});
