import { backendGet, BackendError } from './backend.js';
import { config } from './config.js';
import { complete } from './llm.js';
import { SYSTEM_PROMPT } from './prompt.js';
import { productsForCustomer, relatedProducts } from './recommend.js';

const MAX_TOOL_ROUNDS = 5;
const MAX_HISTORY = 10;
const MAX_RESULTS = 5;

const prop = (type, description) => ({ type, description });
const fn = (name, description, properties, required = []) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});

export const TOOLS = [
  fn(
    'search_products',
    "Tìm sản phẩm đang bán. keyword là MỘT từ khóa ngắn (1-3 từ, vd 'cà chua', 'xoài'); category là tên nhóm hàng (vd 'rau củ', 'trái cây', 'gạo', 'đặc sản'); bỏ trống cả hai để xem sản phẩm mới nhất. Chỉ điền region/max_price khi khách nêu rõ. Trả về tối đa 5 sản phẩm.",
    {
      keyword: prop('string', "Một từ khóa ngắn, vd 'cà chua'"),
      category: prop('string', "Tên nhóm hàng, vd 'trái cây' (khớp gần đúng với danh mục của cửa hàng)"),
      region: prop('string', "Vùng miền, vd 'Đà Lạt' (chỉ khi khách nêu)"),
      max_price: prop('number', 'Giá tối đa (đồng), chỉ khi khách nêu; phải > 0'),
    },
  ),
  fn(
    'get_product_details',
    'Lấy chi tiết một sản phẩm: mô tả, ghi chú độ tươi/bảo quản, quy trình canh tác, ngày thu hoạch, hạn dùng, nhà vườn.',
    { product_id: prop('integer', 'ID sản phẩm lấy từ kết quả search_products') },
    ['product_id'],
  ),
  fn(
    'get_recommendations',
    'Gợi ý sản phẩm. Truyền product_id để lấy sản phẩm tương tự; bỏ trống để gợi ý theo lịch sử mua của khách (hoặc theo mùa vụ nếu chưa có).',
    { product_id: prop('integer', 'ID sản phẩm làm gốc (không bắt buộc)') },
  ),
  fn(
    'get_my_order_status',
    'Tra cứu trạng thái đơn hàng của khách đang đăng nhập. Bỏ trống order_code để lấy đơn gần nhất.',
    { order_code: prop('string', 'Mã đơn hàng (không bắt buộc)') },
  ),
];

const summary = (p) => ({
  id: p.id,
  name: p.name,
  category: p.categoryName,
  priceVnd: p.price,
  unit: p.unit,
  region: p.region,
  season: p.season,
  certifications: p.certifications,
  status: p.status,
});

const card = (p) => ({
  id: p.id,
  name: p.name,
  price: p.price,
  unit: p.unit,
  imageUrl: p.imageUrls?.[0] ?? null,
});

const str = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
const num = (v) => {
  if (str(v) == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('Giá trị số không hợp lệ');
  return n;
};

const plain = (t) =>
  String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

let categoryCache = { at: 0, list: [] };
async function categoryIdFor(name, token) {
  if (!str(name)) return null;
  if (Date.now() - categoryCache.at > 5 * 60_000) {
    categoryCache = { at: Date.now(), list: (await backendGet('/categories', token)) ?? [] };
  }
  const want = plain(name);
  const hit = categoryCache.list.find((c) => {
    const have = plain(c.name);
    return have.includes(want) || want.includes(have);
  });
  return hit?.id ?? null;
}

// LLM đôi khi nhét nhiều từ khóa vào một chuỗi hoặc điền max_price = 0: tách từ khóa, thử từng từ và bỏ giá trị vô nghĩa
async function searchProducts(args, token) {
  const maxPrice = num(args.max_price);
  const terms = (str(args.keyword) ?? '')
    .split(/[,;]/)
    .map((t) => t.trim())
    .filter((t) => t && t.length <= 40)
    .slice(0, 3);
  const categoryId = await categoryIdFor(args.category, token);
  const found = new Map();
  const run = async (term, withCategory, withRegion = true) => {
    const q = new URLSearchParams({ size: String(MAX_RESULTS), sort: 'newest' });
    if (term) q.set('keyword', term);
    if (withCategory && categoryId) q.set('categoryId', String(categoryId));
    if (withRegion && str(args.region)) q.set('region', str(args.region));
    if (maxPrice != null && maxPrice > 0) q.set('maxPrice', String(maxPrice));
    for (const p of (await backendGet(`/products?${q}`, token))?.content ?? []) found.set(p.id, p);
  };
  // Nới lỏng dần bộ lọc: model hay điền vùng/danh mục lệch với dữ liệu nên dừng ở mức lọc chặt nhất còn có kết quả
  const strictness = [
    { withCategory: true, withRegion: true },
    { withCategory: true, withRegion: false },
    { withCategory: false, withRegion: false },
  ];
  for (const { withCategory, withRegion } of terms.length ? strictness : strictness.slice(0, 2)) {
    for (const term of terms.length ? terms : [null]) {
      await run(term, withCategory, withRegion);
      if (found.size >= MAX_RESULTS) break;
    }
    if (found.size) break;
  }
  // Từ khóa không khớp tên sản phẩm nhưng nhóm hàng có sản phẩm: trả theo nhóm hàng
  if (!found.size && categoryId) {
    const q = new URLSearchParams({ size: String(MAX_RESULTS), sort: 'newest', categoryId: String(categoryId) });
    if (maxPrice != null && maxPrice > 0) q.set('maxPrice', String(maxPrice));
    for (const p of (await backendGet(`/products?${q}`, token))?.content ?? []) found.set(p.id, p);
  }
  return [...found.values()].slice(0, MAX_RESULTS);
}

// Các công cụ LLM được phép gọi: chỉ đi qua API backend (kèm JWT của khách), không có đường truy cập DB trực tiếp
export async function executeTool(name, args, token, cards) {
  try {
    switch (name) {
      case 'search_products': {
        const found = await searchProducts(args, token);
        cards.push(...found.map(card));
        return { content: JSON.stringify(found.map(summary)) };
      }
      case 'get_product_details': {
        const id = num(args.product_id);
        if (id == null) throw new Error('Thiếu product_id');
        const p = await backendGet(`/products/${id}`, token);
        cards.push(card(p));
        return {
          content: JSON.stringify({
            ...summary(p),
            description: p.description,
            freshnessAndStorageNote: p.freshnessNote,
            cultivationProcess: p.cultivationProcess,
            harvestDate: p.harvestDate,
            expiryDate: p.expiryDate,
            vendor: p.vendorName,
          }),
        };
      }
      case 'get_recommendations': {
        // LLM đôi khi điền product_id = 0 thay vì bỏ trống
        const id = num(args.product_id) > 0 ? num(args.product_id) : null;
        const list =
          id != null ? await relatedProducts(id, MAX_RESULTS, token) : await productsForCustomer(MAX_RESULTS, token);
        cards.push(...list.map(card));
        return { content: JSON.stringify(list.map(summary)) };
      }
      case 'get_my_order_status': {
        if (!token) {
          return { error: true, content: 'Khách chưa đăng nhập nên chưa tra cứu được đơn hàng. Hãy mời khách đăng nhập.' };
        }
        const orders = (await backendGet('/orders', token)) ?? [];
        const code = str(args.order_code);
        const order = code ? orders.find((o) => o.orderCode === code) : orders[0];
        if (!order) {
          return { error: true, content: code ? `Không tìm thấy đơn hàng mã ${code} trong tài khoản của khách.` : 'Khách chưa có đơn hàng nào.' };
        }
        return {
          content: JSON.stringify({
            orderCode: order.orderCode,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt,
            items: (order.items ?? []).map((i) => `${i.productName} x${i.quantity} ${i.unit}`),
          }),
        };
      }
      default:
        return { error: true, content: `Công cụ không tồn tại: ${name}` };
    }
  } catch (e) {
    if (e instanceof BackendError && e.status === 401) {
      return { error: true, content: 'Phiên đăng nhập của khách đã hết hạn, hãy mời khách đăng nhập lại.' };
    }
    return { error: true, content: e.message || 'Không thực hiện được yêu cầu' };
  }
}

const dedupe = (cards) => [...new Map(cards.map((c) => [c.id, c])).values()].slice(0, MAX_RESULTS);

export async function chat({ message, history }, token) {
  if (!config.openai.apiKey) {
    return { reply: 'Trợ lý AI đang tạm ngưng hoạt động. Bạn vui lòng thử lại sau nhé!', products: [] };
  }
  const cards = [];
  // Chỉ nhận role user/assistant từ client; "system"/"tool" bị bỏ để không giả mạo chỉ dẫn
  const past = history
    .slice(-MAX_HISTORY)
    .filter((t) => t.role === 'user' || t.role === 'assistant')
    .map((t) => ({ role: t.role, content: t.content }));
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...past, { role: 'user', content: message }];

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const reply = await complete(messages, TOOLS);
      if (reply.tool_calls?.length) {
        messages.push(reply);
        for (const call of reply.tool_calls) {
          let args = {};
          try {
            args = JSON.parse(call.function.arguments || '{}') ?? {};
          } catch {
            // LLM trả arguments không phải JSON: coi như không có tham số
          }
          const r = await executeTool(call.function.name, args, token, cards);
          if (process.env.AI_DEBUG) console.log('[tool]', call.function.name, JSON.stringify(args), r.error ? 'ERR' : `${r.content.length}b`);
          messages.push({ role: 'tool', tool_call_id: call.id, content: r.error ? `LỖI: ${r.content}` : r.content });
        }
        continue;
      }
      const text = (reply.content || '').trim();
      return { reply: text || 'Mình chưa có câu trả lời phù hợp, bạn hỏi lại giúp mình nhé!', products: dedupe(cards) };
    }
    return { reply: 'Câu hỏi hơi phức tạp, bạn thử hỏi ngắn gọn hơn giúp mình nhé!', products: dedupe(cards) };
  } catch (e) {
    // Lỗi từ phía AI không được làm hỏng trải nghiệm mua hàng
    console.error('Chatbot lỗi khi gọi LLM:', e);
    return { reply: 'Trợ lý đang gặp sự cố, bạn vui lòng thử lại sau ít phút nhé!', products: [] };
  }
}
