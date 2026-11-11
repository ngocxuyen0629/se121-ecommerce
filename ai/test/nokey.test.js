import './nokey.env.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mockFetch } from './helpers.js';

const { chat } = await import('../src/chat.js');

test('chưa cấu hình OPENAI_API_KEY: chatbot báo tạm ngưng và không gọi mạng', async () => {
  const calls = mockFetch(() => {
    throw new Error('không được gọi');
  });
  const r = await chat({ message: 'hi', history: [] }, null);
  assert.match(r.reply, /tạm ngưng/);
  assert.equal(calls.length, 0);
});
