// Online rooms, kept in memory. One process owns every room, so run one replica.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { WebSocket } from 'ws';
import { joinGame, leaveGame, playAction, setAway, startGame, viewFor, type AnyAction, type AnyGame } from '../src/lib/games.ts';
import { isMode, type Mode } from '../src/lib/packs.ts';
import { COLORS, MAX_CUSTOM, MAX_PLAYERS, RuleError, cleanCustom, cleanSettings, cleanText, customFor, type CustomCard, type Settings } from '../src/lib/settings.ts';
import { SHOUTS, type RoomView, type ServerMsg, type Shout } from '../src/lib/protocol.ts';

/** Parsed JSON from a client. Nothing in it is trusted until it is checked. */
export type Incoming = Record<string, unknown>;
export interface Member {
  id: string;
  token: string;
  name: string;
  color: string;
  adult: boolean;
  ws: WebSocket | null;
  leftAt: number | null;
  shoutAt: number;
}
export interface Room {
  code: string;
  players: Member[];
  hostId: string;
  mode: Mode;
  settings: Settings;
  custom: CustomCard[];
  seen: unknown;
  game: AnyGame | null;
  touched: number;
}

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so codes never spell words
const MAX_ROOMS = 2000;
const HOST_GRACE = 20_000;
const EMPTY_TTL = 15 * 60_000;
const IDLE_TTL = 12 * 3600_000;
const builtIn = (game: AnyGame) => game.used.filter((id) => !id.startsWith('custom-'));

export class Rooms {
  map = new Map<string, Room>();

  #code() {
    for (;;) {
      const code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]!).join('');
      if (!this.map.has(code)) return code;
    }
  }

  #seat(room: Room, msg: Incoming, ws: WebSocket): Member {
    const base = cleanText(msg.name, 14);
    if (!base) throw new RuleError('Enter a name first.');
    let name = base;
    for (let i = 2; room.players.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) name = `${base} ${i}`;
    const free = COLORS.filter((c) => !room.players.some((p) => p.color === c));
    const player: Member = {
      id: randomBytes(6).toString('hex'), token: randomBytes(18).toString('hex'),
      name, color: free[0] ?? COLORS[room.players.length % COLORS.length]!,
      adult: msg.adult === true, ws, leftAt: null, shoutAt: 0,
    };
    room.players.push(player);
    return player;
  }

  create(ws: WebSocket, msg: Incoming) {
    if (this.map.size >= MAX_ROOMS) throw new RuleError('All rooms are full right now. Try again in a few minutes.');
    const room: Room = {
      code: this.#code(), players: [], hostId: '', mode: isMode(msg.mode) ? msg.mode : 'tod', settings: cleanSettings(msg.settings),
      custom: cleanCustom(msg.custom), seen: msg.seen, game: null, touched: Date.now(),
    };
    if (msg.adult !== true) room.settings.heat = 0;
    const player = this.#seat(room, msg, ws);
    room.hostId = player.id;
    this.map.set(room.code, room);
    return { room, player };
  }

  join(ws: WebSocket, msg: Incoming) {
    const room = this.map.get(cleanText(msg.code, 8).toUpperCase());
    if (!room) throw new RuleError('No room with that code. Check it with the host.', 'no_room');
    if (typeof msg.token === 'string') {
      const given = Buffer.from(msg.token);
      const known = room.players.find((p) => given.length === p.token.length && timingSafeEqual(given, Buffer.from(p.token)));
      if (known) {
        if (known.ws !== ws) known.ws?.close(4001, 'replaced');
        known.ws = ws;
        known.leftAt = null;
        this.#presence(room);
        return { room, player: known };
      }
    }
    if (!msg.name) throw new RuleError('You left this room. Join again with your name.', 'no_seat');
    if (room.players.length >= MAX_PLAYERS) throw new RuleError(`This room is full (${MAX_PLAYERS} players).`);
    if (room.settings.heat > 0 && msg.adult !== true) {
      throw new RuleError('This room has spicy cards on. You need to be 18 or older.', 'adult');
    }
    const player = this.#seat(room, msg, ws);
    if (room.game && room.game.phase !== 'over') joinGame(room.game, player);
    return { room, player };
  }

  #presence(room: Room) {
    if (room.game) setAway(room.game, this.#offline(room));
  }

  #offline(room: Room) {
    return room.players.filter((p) => !p.ws).map((p) => p.id);
  }

  drop(room: Room, player: Member, ws: WebSocket) {
    if (player.ws !== ws) return; // an older socket of someone who already came back
    player.ws = null;
    player.leftAt = Date.now();
    this.#presence(room);
    this.broadcast(room);
  }

  #remove(room: Room, id: string) {
    const at = room.players.findIndex((p) => p.id === id);
    if (at < 0) return;
    const [gone] = room.players.splice(at, 1);
    if (room.game) leaveGame(room.game, id);
    if (!room.players.length) this.map.delete(room.code);
    else if (room.hostId === id) room.hostId = (room.players.find((p) => p.ws) ?? room.players[0]!).id;
    return gone;
  }

  handle(room: Room, me: Member, msg: Incoming) {
    room.touched = Date.now();
    const host = room.hostId === me.id;
    const needHost = () => { if (!host) throw new RuleError('Only the host can do that.'); };
    const playing = room.game && room.game.phase !== 'over';
    switch (msg.type) {
      case 'adult': me.adult = true; break;
      case 'mode':
        needHost();
        if (playing) throw new RuleError('Finish this game before switching.');
        if (isMode(msg.mode)) room.mode = msg.mode;
        break;
      case 'settings': {
        needHost();
        if (playing) throw new RuleError('Finish this game before changing settings.');
        const settings = cleanSettings(msg.settings);
        if (settings.heat > 0 && !me.adult) throw new RuleError('Confirm you are 18 or older first.');
        room.settings = settings;
        break;
      }
      case 'custom': {
        if (playing) throw new RuleError('Add cards between games.');
        const [card] = cleanCustom([msg.card]);
        if (!card) throw new RuleError('Write at least a few letters.');
        if (room.custom.length >= MAX_CUSTOM) throw new RuleError('The custom pile is full.');
        room.custom.push(card);
        break;
      }
      case 'clearCustom':
        needHost();
        if (!playing) room.custom = room.custom.filter((c) => !customFor(room.mode, [c]).length);
        break;
      case 'start': {
        needHost();
        if (playing) return;
        if (room.settings.heat > 0 && room.players.some((p) => !p.adult)) {
          throw new RuleError('Everyone has to confirm they are 18 or older before spicy cards can start.');
        }
        // Carry dealt cards over so a rematch stays fresh.
        const seen = room.game ? builtIn(room.game) : room.seen;
        room.game = startGame(room.mode, { players: room.players, settings: room.settings, custom: room.custom, seen }, this.#offline(room));
        break;
      }
      case 'lobby':
        needHost();
        if (room.game?.phase === 'over') {
          room.seen = builtIn(room.game);
          room.game = null;
        }
        break;
      case 'act': {
        if (!room.game || !playing || !msg.action || typeof msg.action !== 'object') return;
        const action = msg.action as AnyAction; // the rules reject anything they don't know
        this.#allow(room.game, me, host, action.type);
        playAction(room.game, action, me.id);
        break;
      }
      case 'shout': {
        const now = Date.now();
        if (!SHOUTS.includes(msg.text as Shout) || now - me.shoutAt < 400) return;
        me.shoutAt = now;
        for (const p of room.players) send(p.ws, { type: 'shout', text: msg.text as Shout, name: me.name, color: me.color });
        return;
      }
      case 'kick': {
        needHost();
        if (typeof msg.id !== 'string' || msg.id === me.id) return;
        const gone = this.#remove(room, msg.id);
        gone?.ws?.close(4002, 'kicked');
        break;
      }
      case 'leave': {
        const { ws } = me;
        this.#remove(room, me.id);
        ws?.close(4003, 'left');
        break;
      }
      default: throw new RuleError('Unknown message.');
    }
    this.broadcast(room);
  }

  /** Who may do what in a running game. */
  #allow(game: AnyGame, me: Member, host: boolean, type: AnyAction['type']) {
    if (game.mode === 'tod') {
      const mine = game.turn?.playerId === me.id;
      if (type === 'end' || type === 'pass') { if (!host) throw new RuleError('Only the host can do that.'); }
      else if (type === 'answer' ? !mine : !mine && !host) throw new RuleError('Wait for your turn.');
      return;
    }
    if (type === 'tally') throw new RuleError('Everyone votes for themselves in a room.');
    // Anyone can veto a spicy card. Everything else that moves the game is up to the host.
    const open = type === 'vote' || (type === 'skip' && (game.round?.card.heat ?? 0) > 0);
    if (!open && !host) throw new RuleError('Only the host can do that.');
  }

  view(room: Room, me: Member): RoomView {
    return {
      type: 'room', now: Date.now(), code: room.code, you: me.id, hostId: room.hostId,
      mode: room.mode, settings: room.settings,
      customCount: customFor(room.mode, room.custom).length, game: room.game && viewFor(room.game, me.id),
      players: room.players.map((p) => ({ id: p.id, name: p.name, color: p.color, adult: p.adult, online: !!p.ws })),
    };
  }

  broadcast(room: Room) {
    for (const p of room.players) if (p.ws) send(p.ws, this.view(room, p));
  }

  sweep(now = Date.now()) {
    for (const room of this.map.values()) {
      const online = room.players.filter((p) => p.ws);
      if (!online.length) {
        if (now - Math.max(...room.players.map((p) => p.leftAt ?? 0)) > EMPTY_TTL) this.map.delete(room.code);
        continue;
      }
      if (now - room.touched > IDLE_TTL) {
        this.map.delete(room.code);
        for (const p of online) p.ws?.close(4004, 'idle');
        continue;
      }
      const host = room.players.find((p) => p.id === room.hostId);
      if (!host?.ws && now - (host?.leftAt ?? 0) > HOST_GRACE) {
        room.hostId = online[0]!.id;
        this.broadcast(room);
      }
    }
  }
}

export const send = (ws: WebSocket | null, data: ServerMsg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(data)); };
