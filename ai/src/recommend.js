import { backendGet } from './backend.js';

const W_CATEGORY = 3;
const W_REGION = 2;
const W_SEASON = 1;
const W_IN_SEASON_NOW = 0.5;
const MAX_LIMIT = 20;

export function currentSeason(date = new Date()) {
  const m = date.getMonth() + 1;
  if (m >= 3 && m <= 5) return 'SPRING';
  if (m >= 6 && m <= 8) return 'SUMMER';
  if (m >= 9 && m <= 11) return 'AUTUMN';
  return 'WINTER';
}

// Hồ sơ sở thích: trọng số theo danh mục / vùng miền / mùa vụ, chuẩn hóa về [0,1] khi chấm điểm
export function buildProfile(entries) {
  const profile = { categories: new Map(), regions: new Map(), seasons: new Map() };
  const bump = (map, key, w) => key != null && map.set(key, (map.get(key) || 0) + w);
  for (const { product, weight } of entries) {
    bump(profile.categories, product.categoryId, weight);
    bump(profile.regions, product.region, weight);
    bump(profile.seasons, product.season, weight);
  }
  return profile;
}

const norm = (map, key) => {
  const max = Math.max(0, ...map.values());
  return max === 0 || key == null ? 0 : (map.get(key) || 0) / max;
};

export function rank(profile, candidates, excludeIds, limit, now = new Date()) {
  const season = currentSeason(now);
  const size = Math.max(1, Math.min(limit || 4, MAX_LIMIT));
  return candidates
    .filter((p) => !excludeIds.has(p.id) && p.status !== 'OUT_OF_STOCK' && p.status !== 'HIDDEN')
    .map((p) => {
      let score =
        W_CATEGORY * norm(profile.categories, p.categoryId) +
        W_REGION * norm(profile.regions, p.region) +
        W_SEASON * norm(profile.seasons, p.season);
      if (p.season === season || p.season === 'ALL_YEAR') score += W_IN_SEASON_NOW;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || b.p.id - a.p.id)
    .slice(0, size)
    .map((x) => x.p);
}

// Danh sách sản phẩm đang bán (backend đã ẩn sản phẩm HIDDEN); catalog nhỏ nên lấy một trang lớn rồi chấm điểm tại AI service
async function loadCandidates(token) {
  const page = await backendGet('/products?size=100&sort=newest', token);
  return page?.content ?? [];
}

export async function relatedProducts(productId, limit, token) {
  const candidates = await loadCandidates(token);
  const base = candidates.find((p) => p.id === productId) ?? (await backendGet(`/products/${productId}`, token));
  return rank(buildProfile([{ product: base, weight: 1 }]), candidates, new Set([base.id]), limit);
}

// Gợi ý theo lịch sử mua; chưa có đơn nào (hoặc chưa đăng nhập) thì gợi ý theo mùa vụ hiện tại
export async function productsForCustomer(limit, token) {
  const candidates = await loadCandidates(token);
  const byId = new Map(candidates.map((p) => [p.id, p]));
  const entries = [];
  const bought = new Set();
  if (token) {
    const orders = await backendGet('/orders', token);
    // Đơn mới hơn có trọng số lớn hơn; đơn đã hủy không phản ánh sở thích
    (orders ?? []).forEach((order, i) => {
      if (order.status === 'CANCELLED') return;
      for (const item of order.items ?? []) {
        bought.add(item.productId);
        const product = byId.get(item.productId);
        if (product) entries.push({ product, weight: 1 / (1 + i * 0.25) });
      }
    });
  }
  return rank(buildProfile(entries), candidates, bought, limit);
}
