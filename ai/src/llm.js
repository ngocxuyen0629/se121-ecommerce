import { config } from './config.js';

// Một lượt gọi OpenAI Chat Completions (hoặc gateway tương thích); trả về message của assistant.
// Timeout hoặc lỗi 5xx tạm thời thì thử lại một lần.
export async function complete(messages, tools) {
  try {
    return await completeOnce(messages, tools);
  } catch (e) {
    if (e.name === 'TimeoutError' || /HTTP 5\d\d/.test(e.message)) return completeOnce(messages, tools);
    throw e;
  }
}

async function completeOnce(messages, tools) {
  const res = await fetch(`${config.openai.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.openai.apiKey}` },
    body: JSON.stringify({ model: config.openai.model, messages, tools }),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`LLM trả về HTTP ${res.status}: ${text.slice(0, 500)}`);
  const message = JSON.parse(text)?.choices?.[0]?.message;
  if (!message) throw new Error(`LLM trả về dữ liệu không đúng định dạng: ${text.slice(0, 500)}`);
  return message;
}
