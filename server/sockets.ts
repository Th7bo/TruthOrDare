// WebSocket endpoint for online rooms, attached to the same HTTP server as Next.
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { RuleError } from '../src/lib/settings.ts';
import { Rooms, send, type Incoming, type Member, type Room } from './rooms.ts';

type Upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => unknown;

/** `otherwise` gets every upgrade that isn't ours, such as hot reload in development. */
export function attachRooms(http: Server, otherwise?: Upgrade) {
  const rooms = new Rooms();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const alive = new WeakSet<WebSocket>();

  http.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] === '/ws') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    else if (otherwise) otherwise(req, socket, head);
    else socket.destroy();
  });

  wss.on('connection', (ws) => {
    let seat: { room: Room; player: Member } | null = null;
    let tokens = 20; // token bucket: bursts of 20, then 8 messages a second
    let last = Date.now();
    let misses = 0;
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('error', () => {});
    ws.on('close', () => { if (seat) rooms.drop(seat.room, seat.player, ws); });
    ws.on('message', (raw) => {
      const now = Date.now();
      tokens = Math.min(20, tokens + ((now - last) / 1000) * 8);
      last = now;
      if (--tokens < 0) return;
      let msg: Incoming;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      try {
        if (seat) return rooms.handle(seat.room, seat.player, msg);
        if (msg.type !== 'create' && msg.type !== 'join') return;
        seat = rooms[msg.type](ws, msg);
        send(ws, { type: 'seat', code: seat.room.code, token: seat.player.token });
        rooms.broadcast(seat.room);
      } catch (err) {
        const known = err instanceof RuleError;
        if (!known) console.error(err);
        send(ws, { type: 'error', code: (known && err.code) || null, message: known ? err.message : 'Something broke on our side. Try again.' });
        if (known && err.code === 'no_room' && ++misses >= 8) ws.close(4008, 'slow down'); // no code guessing
      }
    });
  });

  // Keeps proxies from dropping quiet connections and clears out dead ones.
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.delete(ws)) ws.terminate();
      else ws.ping();
    }
  }, 25_000);
  const sweep = setInterval(() => rooms.sweep(), 5_000);

  return {
    close() {
      clearInterval(beat);
      clearInterval(sweep);
      for (const ws of wss.clients) ws.close(1012, 'restarting');
      setTimeout(() => wss.clients.forEach((ws) => ws.terminate()), 1000).unref();
    },
  };
}
