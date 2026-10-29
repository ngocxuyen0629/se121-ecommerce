import cors from 'cors';
import express from 'express';
import { BackendError } from './backend.js';
import { chat } from './chat.js';
import { config } from './config.js';
import { productsForCustomer, relatedProducts } from './recommend.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50kb' }));

const bearer = (req) => {
  const m = /^Bearer (.+)$/i.exec(req.headers.authorization || '');
  return m ? m[1] : null;
};
const limitOf = (req, fallback) => Math.max(1, Math.min(Number(req.query.limit) || fallback, 20));

// Giới hạn tần suất đơn giản theo IP để endpoint công khai không làm cạn quota LLM
const hits = new Map();
const rateLimit = (max, windowMs) => (req, res, next) => {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) return res.status(429).json({ message: 'Bạn hỏi hơi nhanh, vui lòng thử lại sau ít giây nhé!' });
  recent.push(now);
  hits.set(req.ip, recent);
  next();
};

app.get('/health', (_req, res) => res.json({ status: 'ok', llmConfigured: Boolean(config.openai.apiKey) }));

app.post('/chat', rateLimit(20, 60_000), async (req, res) => {
  const { message, history = [] } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ message: 'Vui lòng nhập câu hỏi' });
  if (message.length > 1000) return res.status(400).json({ message: 'Câu hỏi tối đa 1000 ký tự' });
  if (!Array.isArray(history) || history.some((t) => typeof t?.content !== 'string' || typeof t?.role !== 'string')) {
    return res.status(400).json({ message: 'Lịch sử hội thoại không hợp lệ' });
  }
  // Câu trả lời dài của chính trợ lý không được làm hỏng các lượt sau: giữ lại 20 lượt cuối và cắt bớt nội dung quá dài
  const recent = history.slice(-20).map((t) => ({ role: t.role, content: t.content.slice(0, 2000) }));
  res.json(await chat({ message: message.trim(), history: recent }, bearer(req)));
});

app.get('/products/:id/recommendations', async (req, res, next) => {
  try {
    res.json(await relatedProducts(Number(req.params.id), limitOf(req, 4), bearer(req)));
  } catch (e) {
    next(e);
  }
});

app.get('/recommendations', async (req, res, next) => {
  try {
    res.json(await productsForCustomer(limitOf(req, 8), bearer(req)));
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Nội dung gửi lên quá lớn' });
  if (err instanceof BackendError) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'AI service gặp sự cố' });
});

app.listen(config.port, () => {
  console.log(`AI service chạy tại http://localhost:${config.port} (backend: ${config.backendUrl}, LLM key: ${config.openai.apiKey ? 'có' : 'chưa có'})`);
});
