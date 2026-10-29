import http from 'node:http';

// LLM giả tương thích OpenAI /chat/completions: quyết định gọi tool theo nội dung câu hỏi, rồi trả lời dựa trên kết quả tool.
// Dùng để kiểm thử tích hợp AI service ↔ backend một cách xác định, không tốn tiền và không phụ thuộc mạng.
export function startFakeLlm(port) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw || '{}');
      requests.push({ url: req.url, auth: req.headers.authorization, body });
      const msgs = body.messages ?? [];
      const last = msgs.at(-1);
      const reply = (message) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ choices: [{ message }] }));
      };
      const call = (name, args) =>
        reply({ role: 'assistant', content: null, tool_calls: [{ id: `call_${name}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] });

      if (last?.role === 'tool') return reply({ role: 'assistant', content: `TOOL_RESULT: ${last.content}` });
      const q = (last?.content ?? '').toLowerCase();
      if (q.includes('đơn hàng')) return call('get_my_order_status', {});
      if (q.includes('gợi ý')) return call('get_recommendations', {});
      if (q.includes('chi tiết')) return call('get_product_details', { product_id: Number(q.match(/\d+/)?.[0] ?? 1) });
      if (q.includes('rau') || q.includes('tìm')) return call('search_products', { keyword: 'rau' });
      return reply({ role: 'assistant', content: 'Xin chào, mình là trợ lý nông sản.' });
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, requests, close: () => new Promise((r) => server.close(r)) })));
}
