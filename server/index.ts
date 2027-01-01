// One process serves the Next.js app and the room WebSocket.
import { createServer } from 'node:http';
import next from 'next';
import { attachRooms } from './sockets.ts';

const port = Number(process.env.PORT) || 3000;
const app = next({ dev: process.env.NODE_ENV !== 'production', port });
await app.prepare();
const handle = app.getRequestHandler();

const http = createServer((req, res) => {
  if (req.url === '/healthz') res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
  else void handle(req, res);
});
const rooms = attachRooms(http, app.getUpgradeHandler());
http.listen(port, '0.0.0.0', () => console.log(`Truth or Dare is listening on port ${port}`));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    rooms.close();
    http.close(() => process.exit(0));
    http.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
