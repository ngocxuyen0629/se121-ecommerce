// Proxy TCP thêm độ trễ giữa backend và Postgres để mô phỏng DB ở xa (production dùng DB hosting, đo được ~0,3s/truy vấn).
//   node perf/latency-proxy.js [listenPort=5545] [targetPort=5544] [delayMsMỗiChiều=150]
import net from 'node:net';

const [listen = 5545, target = 5544, delay = 150] = process.argv.slice(2).map(Number);

function pipe(from, to) {
  // giữ thứ tự gói tin: mỗi chunk được gửi sau đúng `delay` ms kể từ lúc nhận
  from.on('data', (chunk) => setTimeout(() => to.writable && to.write(chunk), delay));
  from.on('end', () => setTimeout(() => to.end(), delay));
  from.on('error', () => to.destroy());
}

net
  .createServer((client) => {
    const server = net.connect(target, '127.0.0.1');
    client.setNoDelay(true);
    server.setNoDelay(true);
    pipe(client, server);
    pipe(server, client);
    client.on('close', () => server.destroy());
    server.on('close', () => client.destroy());
  })
  .listen(listen, () => console.log(`Proxy :${listen} → :${target}, trễ ${delay}ms mỗi chiều (RTT ≈ ${delay * 2}ms)`));
