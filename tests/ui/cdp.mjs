// Điều khiển Edge/Chrome headless qua DevTools Protocol bằng WebSocket có sẵn của Node (không cần cài thêm gói).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const BROWSER =
  process.env.BROWSER_PATH ||
  ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));

export class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id) {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? p?.reject(new Error(m.error.message)) : p?.resolve(m.result);
      } else this.handlers.forEach((h) => h(m));
    });
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });
    return new Cdp(ws);
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(cb) {
    this.handlers.push(cb);
  }
  close() {
    this.ws.close();
  }
}

export async function launchBrowser(port) {
  if (!BROWSER) throw new Error('Không tìm thấy Edge/Chrome. Đặt BROWSER_PATH.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-test-'));
  const proc = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) return { proc, dir };
    } catch {
      // chưa sẵn sàng
    }
    await sleep(250);
  }
  throw new Error('Trình duyệt không khởi động được');
}

export async function closeBrowser({ proc, dir }) {
  proc.kill();
  await sleep(1500);
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  } catch {
    // Windows có thể còn giữ khóa thư mục hồ sơ tạm; không ảnh hưởng kết quả
  }
}

export async function newTab(port) {
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  return { tab, cdp: await Cdp.connect(tab.webSocketDebuggerUrl) };
}

export async function closeTab(port, tab, cdp) {
  cdp.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`).catch(() => {});
}
