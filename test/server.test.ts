import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { attachRooms } from '../server/sockets.ts';

const http = createServer();
const rooms = attachRooms(http);
await new Promise<void>((ok) => http.listen(0, ok));
const { port } = http.address() as AddressInfo;
test.after(() => { rooms.close(); http.close(); });

// Tests read many message shapes, so the inbox stays loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Msg = any;

function client() {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const inbox: Msg[] = [];
  const waiting: (() => void)[] = [];
  ws.on('message', (raw) => {
    inbox.push(JSON.parse(String(raw)));
    for (const check of [...waiting]) check();
  });
  return {
    ws,
    open: () => new Promise<void>((ok) => ws.once('open', ok)),
    closed: () => new Promise<number>((ok) => ws.once('close', ok)),
    send: (msg: Msg) => ws.send(JSON.stringify(msg)),
    until: (match: (m: Msg) => unknown) => new Promise<Msg>((ok, no) => {
      const timer = setTimeout(() => no(new Error('timed out')), 2000);
      const check = () => {
        const at = inbox.findIndex(match);
        if (at < 0) return;
        const [hit] = inbox.splice(0, at + 1).slice(-1);
        clearTimeout(timer);
        waiting.splice(waiting.indexOf(check), 1);
        ok(hit);
      };
      waiting.push(check);
      check();
    }),
  };
}
const join = async (msg: Msg) => {
  const c = client();
  await c.open();
  c.send(msg);
  return c;
};

test('full room flow: join, turn ownership, reconnect, kick', async () => {
  const host = await join({ type: 'create', name: 'Ana', settings: { chaos: false } });
  const { code, token } = await host.until((m) => m.type === 'seat');
  const guest = await join({ type: 'join', code: code.toLowerCase(), name: 'ana' });
  const lobby = await guest.until((m) => m.type === 'room' && m.players.length === 2);
  assert.equal(lobby.players[1].name, 'ana 2');
  assert.ok(!JSON.stringify(lobby).includes(token));

  guest.send({ type: 'start' });
  assert.match((await guest.until((m) => m.type === 'error')).message, /host/);
  host.send({ type: 'start' });
  const { game } = await guest.until((m) => m.game);
  assert.equal(game.turn.playerId, lobby.players[0].id);
  guest.send({ type: 'act', action: { type: 'choose', kind: 'dare' } });
  assert.match((await guest.until((m) => m.type === 'error')).message, /turn/);
  host.send({ type: 'act', action: { type: 'choose', kind: 'dare' } });
  const dealt = await guest.until((m) => m.game?.phase === 'card');
  assert.equal(dealt.game.used, undefined);

  host.ws.close();
  await guest.until((m) => m.type === 'room' && !m.players[0].online);
  const back = await join({ type: 'join', code, token });
  const view = await back.until((m) => m.type === 'room');
  assert.equal(view.you, view.hostId);
  assert.equal(view.game.turn.card.text, dealt.game.turn.card.text);

  const gone = guest.closed();
  back.send({ type: 'kick', id: lobby.players[1].id });
  assert.equal(await gone, 4002);
  back.ws.close();
});

test('spicy rooms need every player to confirm 18+', async () => {
  const host = await join({ type: 'create', name: 'Bo', settings: { heat: 2 } });
  const { code } = await host.until((m) => m.type === 'seat');
  assert.equal((await host.until((m) => m.type === 'room')).settings.heat, 0);
  const guest = await join({ type: 'join', code, name: 'Cy' });
  await guest.until((m) => m.type === 'room');
  host.send({ type: 'settings', settings: { heat: 2 } });
  await host.until((m) => m.type === 'error');
  host.send({ type: 'adult' });
  host.send({ type: 'settings', settings: { heat: 2 } });
  await host.until((m) => m.settings?.heat === 2);
  host.send({ type: 'start' });
  assert.match((await host.until((m) => m.type === 'error')).message, /Everyone/);
  const late = await join({ type: 'join', code, name: 'Di' });
  assert.equal((await late.until((m) => m.type === 'error')).code, 'adult');
  guest.send({ type: 'adult' });
  await host.until((m) => m.players?.every((p: Msg) => p.adult));
  host.send({ type: 'start' });
  await guest.until((m) => m.game?.phase);
  for (const c of [host, guest, late]) c.ws.close();
});

test('voting rooms: host switches game, votes stay secret, guests can veto spicy only', async () => {
  const host = await join({ type: 'create', name: 'Ed', adult: true, mode: 'likely', settings: { heat: 0 } });
  const { code } = await host.until((m) => m.type === 'seat');
  const guest = await join({ type: 'join', code, name: 'Flo', adult: true });
  const lobby = await guest.until((m) => m.type === 'room' && m.players.length === 2);
  assert.equal(lobby.mode, 'likely');
  guest.send({ type: 'mode', mode: 'never' });
  assert.match((await guest.until((m) => m.type === 'error')).message, /host/);
  host.send({ type: 'mode', mode: 'rather' });
  host.send({ type: 'start' });
  await guest.until((m) => m.game?.mode === 'rather');
  guest.send({ type: 'act', action: { type: 'skip' } });
  await guest.until((m) => m.type === 'error');
  guest.send({ type: 'act', action: { type: 'tally', votes: {} } });
  await guest.until((m) => m.type === 'error');
  host.send({ type: 'act', action: { type: 'vote', value: 'a' } });
  const mid = await guest.until((m) => m.game?.round?.voted.length === 1);
  assert.deepEqual(mid.game.round.votes, {});
  guest.send({ type: 'act', action: { type: 'vote', value: 'b' } });
  const shown = await host.until((m) => m.game?.phase === 'reveal');
  assert.deepEqual(Object.values(shown.game.round.votes).sort(), ['a', 'b']);
  host.ws.close();
  guest.ws.close();
});
