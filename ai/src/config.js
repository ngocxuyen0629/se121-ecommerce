import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Ưu tiên ai/.env, sau đó .env ở thư mục gốc của repo (loadEnvFile không ghi đè biến đã có)
for (const rel of ['../.env', '../../.env']) {
  const file = fileURLToPath(new URL(rel, import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);
}

export const config = {
  port: Number(process.env.AI_PORT) || 8090,
  backendUrl: (process.env.BACKEND_URL || 'http://localhost:8080/api/v1').replace(/\/+$/, ''),
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
  },
};
