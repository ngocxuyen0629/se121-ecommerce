// Cấu hình môi trường giả cho test: phải import TRƯỚC src/config.js (loadEnvFile không ghi đè biến đã có)
process.env.OPENAI_API_KEY = process.env.TEST_NO_KEY ? '' : 'test-key';
process.env.OPENAI_BASE_URL = 'http://llm.test/v1';
process.env.OPENAI_MODEL = 'test-model';
process.env.BACKEND_URL = 'http://backend.test/api/v1';

export const backendOk = (data) => ({ ok: true, status: 200, json: async () => ({ data }), text: async () => JSON.stringify({ data }) });
export const backendFail = (status, message) => ({ ok: false, status, json: async () => ({ message }), text: async () => JSON.stringify({ message }) });
export const llmOk = (message) => ({ ok: true, status: 200, json: async () => ({}), text: async () => JSON.stringify({ choices: [{ message }] }) });
export const llmFail = (status, body = 'err') => ({ ok: false, status, json: async () => ({}), text: async () => body });

export const product = (id, extra = {}) => ({
  id,
  name: `SP ${id}`,
  categoryId: 1,
  categoryName: 'Rau củ hữu cơ',
  price: 10000 * id,
  unit: 'KG',
  region: 'Lâm Đồng',
  season: 'ALL_YEAR',
  status: 'AVAILABLE',
  imageUrls: [`http://img/${id}.png`],
  ...extra,
});

// Thay global fetch bằng handler(url, opts); trả về danh sách lời gọi để assert
export function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const call = { url: String(url), opts, body: opts.body ? JSON.parse(opts.body) : null };
    calls.push(call);
    return handler(call);
  };
  return calls;
}
