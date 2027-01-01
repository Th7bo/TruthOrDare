'use client';
// Room connection with automatic reconnect. The seat token is kept, so a refresh,
// a locked phone or a dropped network puts you back in your own seat.
import type { ClientMsg, Hello, RoomView, ServerMsg } from './protocol.ts';
import { seat } from './store.ts';

const FINAL: Record<number, string> = {
  4001: 'You opened this room in another tab.',
  4002: 'The host removed you from the room.',
  4003: '',
  4004: 'The room closed because nobody was playing.',
  4008: 'Too many wrong codes. Wait a moment and try again.',
};
export interface End { message: string; code?: string | null }
interface Handlers {
  onRoom(room: RoomView): void;
  onShout(shout: Extract<ServerMsg, { type: 'shout' }>): void;
  onError(message: string): void;
  onLost(): void;
  onEnd(why: End): void;
}
export interface Connection { send(msg: ClientMsg): void; close(): void }

export function connect(hello: Hello, on: Handlers): Connection {
  let ws: WebSocket;
  let mine = 'token' in hello ? { code: hello.code, token: hello.token } : null;
  let tries = 0;
  let over = false;
  let timer: ReturnType<typeof setTimeout>;

  const stop = () => {
    over = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    ws.close();
  };
  const end = (why: End) => {
    if (over) return;
    stop();
    on.onEnd(why);
  };
  const open = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify(mine ? { type: 'join', ...mine } : hello));
    ws.onmessage = (e) => {
      if (over) return;
      const msg = JSON.parse(e.data as string) as ServerMsg;
      if (msg.type === 'seat') {
        mine = { code: msg.code, token: msg.token };
        seat.set(mine);
      } else if (msg.type === 'room') {
        tries = 0;
        on.onRoom(msg);
      } else if (msg.type === 'shout') on.onShout(msg);
      else {
        const gone = msg.code === 'no_room' || msg.code === 'no_seat';
        if (gone) seat.set(null);
        if (gone || !mine) end({ message: gone && mine ? 'That room is gone. It closed or the server restarted.' : msg.message, code: msg.code });
        else on.onError(msg.message);
      }
    };
    ws.onclose = (e) => {
      if (over) return;
      const final = FINAL[e.code];
      if (final !== undefined) {
        if (e.code !== 4001) seat.set(null);
        return end({ message: final });
      }
      if (!mine && tries > 3) return end({ message: "Can't reach the server. Check your connection and try again." });
      on.onLost();
      timer = setTimeout(open, Math.min(5000, 400 * 2 ** tries++));
    };
  };
  function wake() {
    if (document.visibilityState === 'visible' && ws.readyState === WebSocket.CLOSED) {
      clearTimeout(timer);
      open();
    }
  }
  open();
  document.addEventListener('visibilitychange', wake);
  return {
    send: (msg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); else on.onError('Reconnecting. Try again in a second.'); },
    close: stop,
  };
}
