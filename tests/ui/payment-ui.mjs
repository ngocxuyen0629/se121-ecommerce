// UI thanh toán chuyển khoản trên trình duyệt thật: trang đặt hàng thành công hiện mã QR + thông tin tài khoản,
// và tự chuyển sang "Đã nhận thanh toán" khi webhook ngân hàng báo tiền về (không cần tải lại trang).
//
//   WEB_URL=http://localhost:4173 API_URL=http://localhost:8082/api/v1 node ui/payment-ui.mjs
import fs from 'node:fs';
import path from 'node:path';
import { API, api, createAddress, registerCustomer } from '../lib/api.js';
import { closeBrowser, closeTab, launchBrowser, newTab, sleep } from './cdp.mjs';

const WEB = (process.env.WEB_URL || 'http://localhost:4173').replace(/\/+$/, '');
const SECRET = process.env.WEBHOOK_SECRET || 'test-webhook-secret';
const SHOTS = process.env.SHOT_DIR;
const PORT = 9337;

let failed = 0;
const check = (ok, name, extra = '') => {
  console.log(`${ok ? '✔' : '✖'} ${name}${extra ? ` (${extra})` : ''}`);
  if (!ok) failed++;
};

// 1. Khách mới đặt đơn chuyển khoản qua API
const c = await registerCustomer('ui-pay');
const product = (await api('GET', '/products?size=1')).data.content[0];
const addr = await createAddress(c.token);
await api('POST', '/cart/items', { token: c.token, body: { productId: product.id, quantity: 2 } });
const created = await api('POST', '/orders', { token: c.token, body: { addressId: addr.id, paymentMethod: 'BANK_TRANSFER' } });
if (created.status !== 201) throw new Error(`Không tạo được đơn chuyển khoản: ${created.status} ${created.text}`);
const order = created.data;

const browser = await launchBrowser(PORT);
try {
  const { tab, cdp } = await newTab(PORT);
  const problems = [];
  cdp.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') problems.push(`Ngoại lệ JS: ${m.params.exceptionDetails.exception?.description?.split('\n')[0]}`);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 160)}`);
    if (m.method === 'Network.responseReceived' && m.params.response.url.startsWith(API) && m.params.response.status >= 400) problems.push(`API ${m.params.response.status}: ${m.params.response.url}`);
  });
  await Promise.all(['Page', 'Runtime', 'Network'].map((d) => cdp.send(`${d}.enable`)));
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('accessToken', ${JSON.stringify(c.token)}); localStorage.setItem('refreshToken', ${JSON.stringify(c.refreshToken)}); localStorage.setItem('user', ${JSON.stringify(JSON.stringify(c.user))});`,
  });
  const ev = async (expr) => (await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
  const waitFor = async (expr, ms = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if ((await ev(expr).catch(() => false)) === true) return Date.now() - t0;
      await sleep(100);
    }
    return -1;
  };
  const shot = async (name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(r.data, 'base64'));
  };

  // 2. Trang đặt hàng thành công hiện QR và thông tin chuyển khoản
  await cdp.send('Page.navigate', { url: `${WEB}/order-success?id=${order.id}` });
  const tQr = await waitFor(`!!document.querySelector('.bank-box__qr') && document.querySelector('.bank-box__qr').naturalWidth > 0`);
  check(tQr >= 0, 'Hiển thị mã QR thanh toán', `${tQr}ms`);
  const text = await ev('document.body.innerText');
  check(text.includes(order.payment.transferContent), 'Hiển thị nội dung chuyển khoản', order.payment.transferContent);
  check(text.includes(order.payment.bank.accountNumber), 'Hiển thị số tài khoản nhận');
  check(!text.includes('Đã nhận thanh toán'), 'Chưa báo đã thanh toán khi tiền chưa về');
  await shot('payment_pending');

  // 3. Ngân hàng báo tiền về → trang tự cập nhật (polling 5s)
  const hook = await api('POST', '/payments/bank-transfer/webhook', {
    headers: { 'X-Webhook-Secret': SECRET },
    body: { transactionId: `UI-${Date.now()}`, amount: order.totalAmount, content: `CK ${order.payment.transferContent}` },
  });
  check(hook.data?.result === 'PAID', 'Webhook ngân hàng ghi nhận thanh toán', hook.data?.result);
  const tPaid = await waitFor(`document.body.innerText.includes('Đã nhận thanh toán')`, 15000);
  check(tPaid >= 0 && tPaid <= 10000, 'Trang tự cập nhật "Đã nhận thanh toán" mà không cần tải lại', `${tPaid}ms`);
  check((await ev(`!document.querySelector('.bank-box__qr')`)) === true, 'Mã QR được ẩn sau khi đã thanh toán');
  await shot('payment_paid');

  check(problems.length === 0, 'Không có lỗi console/API', problems.join(' | '));
  await closeTab(PORT, tab, cdp);
} finally {
  await closeBrowser(browser);
}
console.log(failed ? `\n${failed} kiểm tra thất bại` : '\nTất cả kiểm tra đạt');
process.exit(failed ? 1 : 0);
