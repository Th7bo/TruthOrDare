// Game rules. Pure and shared: the browser runs this for one-phone games,
// the server runs the same code for online rooms.
import { PACKS, CHAOS, FORFEITS, type Heat } from './content.ts';

export const MAX_PLAYERS = 16;
export const MAX_CUSTOM = 100;
/** How many dealt cards to remember, comfortably more than exist. */
export const MAX_SEEN = 4000;
export const COLORS = ['#e5484d', '#4f7fe0', '#f2a33a', '#4fae5b', '#b06ad9', '#35b5b0', '#e77fb0', '#c9b458'];

export type Ask = 'truth' | 'dare';
export type Kind = Ask | 'chaos' | 'forfeit';

export interface Settings {
  packs: string[];
  /** 0 off, 1 flirty, 2 flirty + 18+ */
  heat: Heat;
  /** How much of the deck is spicy once heat > 0 */
  mix: 'some' | 'half' | 'all';
  place: 'room' | 'remote';
  order: 'circle' | 'random';
  /** -1 is unlimited */
  skips: 0 | 1 | 3 | -1;
  /** Seconds for dares, 0 is off */
  timer: 0 | 30 | 60 | 90;
  /** Points to win, 0 is endless */
  goal: 0 | 10 | 20 | 30;
  chaos: boolean;
  /** Two truths in a row, then it has to be a dare */
  noHiding: boolean;
}
export interface CustomCard { kind: Ask; text: string }
export interface Card { id: string; text: string; pack: string; heat: Heat }
export interface Seat { id: string; name: string; color: string }
export interface Player extends Seat {
  score: number;
  truths: number;
  dares: number;
  skipped: number;
  turns: number;
  skipsLeft: number;
  /** Truths in a row */
  streak: number;
  away: boolean;
}
export interface Turn {
  n: number;
  playerId: string;
  kind: Kind | null;
  card: Card | null;
  swapped: boolean;
  deadline: number | null;
  answer: string;
}
/** What every player may see. */
export interface GameView {
  phase: 'pick' | 'card' | 'over';
  players: Player[];
  settings: Settings;
  turn: Turn | null;
  count: number;
  winnerId: string | null;
}
export interface Game extends GameView {
  custom: CustomCard[];
  used: string[];
  sinceChaos: number;
}
export type Action =
  | { type: 'choose'; kind: Ask | 'random'; n?: number }
  | { type: 'answer'; text: string; n?: number }
  | { type: 'swap' | 'timer' | 'done' | 'skip' | 'pass' | 'end'; n?: number };

type Rng = () => number;
interface PileCard extends Card { place?: Settings['place'] }

const MILD = PACKS.filter((p) => p.heat === 0).map((p) => p.id);
export const DEFAULTS: Settings = {
  packs: MILD, heat: 0, mix: 'half', place: 'room', order: 'circle', skips: 3, timer: 60, goal: 0, chaos: true, noHiding: true,
};
const CHOICES: { [K in Exclude<keyof Settings, 'packs'>]: readonly Settings[K][] } = {
  heat: [0, 1, 2], mix: ['some', 'half', 'all'], place: ['room', 'remote'], order: ['circle', 'random'],
  skips: [0, 1, 3, -1], timer: [0, 30, 60, 90], goal: [0, 10, 20, 30], chaos: [true, false], noHiding: [true, false],
};
const MIX = { some: 0.25, half: 0.5, all: 1 };

export class RuleError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Accepts anything (network input, old localStorage) and returns valid settings. */
export function cleanSettings(raw: unknown): Settings {
  const src = isRecord(raw) ? raw : {};
  const one = <K extends keyof typeof CHOICES>(key: K): Settings[K] =>
    (CHOICES[key] as readonly Settings[K][]).find((v) => v === src[key]) ?? DEFAULTS[key];
  const { packs: wanted } = src;
  const packs = Array.isArray(wanted) ? MILD.filter((id) => wanted.includes(id)) : MILD;
  return {
    packs: packs.length ? packs : MILD,
    heat: one('heat'), mix: one('mix'), place: one('place'), order: one('order'), skips: one('skips'),
    timer: one('timer'), goal: one('goal'), chaos: one('chaos'), noHiding: one('noHiding'),
  };
}

export const cleanText = (s: unknown, max: number) =>
  (typeof s === 'string' ? s : '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function cleanCustom(list: unknown): CustomCard[] {
  if (!Array.isArray(list)) return [];
  return list
    .flatMap((c: unknown): CustomCard[] =>
      isRecord(c) && (c.kind === 'truth' || c.kind === 'dare') ? [{ kind: c.kind, text: cleanText(c.text, 200) }] : [])
    .filter((c) => c.text.length >= 3)
    .slice(0, MAX_CUSTOM);
}

const parse = (line: string, id: string, pack: string, heat: Heat): PileCard => {
  const place = line[0] === '@' ? 'room' : line[0] === '#' ? 'remote' : undefined;
  return { id, pack, heat, place, text: place ? line.slice(1) : line };
};
const BUILT_IN = PACKS.map((p) => ({
  id: p.id,
  heat: p.heat,
  truth: p.truths.map((l, i) => parse(l, `${p.id}-t${i}`, p.id, p.heat)),
  dare: p.dares.map((l, i) => parse(l, `${p.id}-d${i}`, p.id, p.heat)),
}));
export const COUNTS: Record<string, number> = Object.fromEntries(PACKS.map((p) => [p.id, p.truths.length + p.dares.length]));
export const TOTAL = Object.values(COUNTS).reduce((a, b) => a + b, 0) + CHAOS.length + FORFEITS.length;

const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]!;
const plain = (texts: string[], pack: string): PileCard[] => texts.map((text, i) => ({ id: `${pack}-${i}`, text, pack, heat: 0 }));

export function createGame({ players, settings, custom = [], seen = [] }: {
  players: Seat[]; settings: unknown; custom?: unknown; seen?: unknown;
}): Game {
  if (players.length < 2) throw new RuleError('You need at least two players.');
  const game: Game = {
    phase: 'pick', players: [], settings: cleanSettings(settings), custom: cleanCustom(custom),
    used: Array.isArray(seen) ? seen.filter((s): s is string => typeof s === 'string' && s.length < 24).slice(-MAX_SEEN) : [],
    turn: null, count: 0, sinceChaos: 0, winnerId: null,
  };
  for (const p of players) addPlayer(game, p);
  return game;
}

export function addPlayer(game: Game, { id, name, color }: Seat) {
  const turns = game.players.length ? Math.min(...game.players.map((p) => p.turns)) : 0;
  game.players.push({
    id, name, color, score: 0, truths: 0, dares: 0, skipped: 0, turns, skipsLeft: game.settings.skips, streak: 0, away: false,
  });
}

export function removePlayer(game: Game, id: string, rng: Rng = Math.random) {
  const at = game.players.findIndex((p) => p.id === id);
  if (at < 0) return;
  const wasTurn = game.turn?.playerId === id;
  game.players.splice(at, 1);
  if (game.phase === 'over') return;
  if (game.players.length < 2) return finish(game);
  // Step back one seat so the player after the one who left goes next.
  if (wasTurn) startTurn(game, game.players.at(at - 1)!.id, rng);
}

function finish(game: Game) {
  game.phase = 'over';
  game.turn = null;
  const top = Math.max(...game.players.map((p) => p.score));
  const leaders = game.players.filter((p) => p.score === top);
  game.winnerId = leaders.length === 1 && top > 0 ? leaders[0]!.id : null;
}

export const begin = (game: Game, rng: Rng = Math.random) => startTurn(game, game.players.at(-1)!.id, rng);

function startTurn(game: Game, prevId: string, rng: Rng) {
  const present = game.players.filter((p) => !p.away);
  const pool = present.length ? present : game.players;
  let player: Player;
  if (game.settings.order === 'random') {
    const others = pool.filter((p) => p.id !== prevId);
    const open = others.length ? others : pool;
    const least = Math.min(...open.map((p) => p.turns));
    player = pick(open.filter((p) => p.turns <= least + 1), rng);
  } else {
    const at = game.players.findIndex((p) => p.id === prevId);
    const inOrder = [...game.players.slice(at + 1), ...game.players.slice(0, at + 1)];
    player = inOrder.find((p) => pool.includes(p))!;
  }
  game.count++;
  game.sinceChaos++;
  game.phase = 'pick';
  game.turn = { n: game.count, playerId: player.id, kind: null, card: null, swapped: false, deadline: null, answer: '' };
  if (game.settings.chaos && game.sinceChaos > 3 && rng() < 0.25) {
    game.sinceChaos = 0;
    game.phase = 'card';
    game.turn.kind = 'chaos';
    game.turn.card = drawFrom(game, plain(CHAOS, 'chaos'), rng);
  }
}

function drawFrom(game: Game, cards: PileCard[], rng: Rng): Card {
  const used = new Set(game.used);
  let fresh = cards.filter((c) => !used.has(c.id));
  if (!fresh.length) {
    // Everything was dealt: reshuffle this pile, keeping the most recent card out.
    const ids = new Set(cards.map((c) => c.id));
    const last = game.used.findLast((id) => ids.has(id));
    game.used = game.used.filter((id) => !ids.has(id) || id === last);
    fresh = cards.filter((c) => c.id !== last);
    if (!fresh.length) fresh = cards;
  }
  const { id, text, pack, heat } = pick(fresh, rng);
  game.used.push(id);
  return { id, text, pack, heat };
}

function deal(game: Game, turn: Turn, kind: Ask, rng: Rng): Card {
  const s = game.settings;
  const piles = (list: typeof BUILT_IN) =>
    list.map((p) => p[kind].filter((c) => !c.place || c.place === s.place)).filter((p) => p.length);
  const mild = piles(BUILT_IN.filter((p) => p.heat === 0 && s.packs.includes(p.id)));
  const own = game.custom.flatMap((c, i): PileCard[] =>
    c.kind === kind ? [{ id: `custom-${i}`, text: c.text, pack: 'custom', heat: 0 }] : []);
  if (own.length) mild.push(own);
  const hot = piles(BUILT_IN.filter((p) => p.heat > 0 && p.heat <= s.heat));
  let from = hot.length && rng() < MIX[s.mix] ? hot : mild;
  const used = new Set(game.used);
  const unseen = from.filter((pile) => pile.some((c) => !used.has(c.id)));
  if (unseen.length) from = unseen;
  const card = drawFrom(game, pick(from, rng), rng);
  const others = game.players.filter((p) => p.id !== turn.playerId);
  const here = others.filter((p) => !p.away);
  const target = pick(here.length ? here : others, rng);
  // A function replacement, so "$&" in a name stays literal.
  return { ...card, text: card.text.replaceAll('{p}', () => target.name) };
}

export const truthLocked = (game: GameView, player: Player) => game.settings.noHiding && player.streak >= 2;
/** Spicy cards never cost anything to turn down. */
export const skipIsFree = (game: GameView) => (game.turn?.card?.heat ?? 0) > 0 || game.settings.skips === -1;

export function act(game: Game, action: Action, { rng = Math.random, now = Date.now() }: { rng?: Rng; now?: number } = {}): void {
  if (action.type === 'end') {
    if (game.phase !== 'over') finish(game);
    return;
  }
  const { turn } = game;
  const player = game.players.find((p) => p.id === turn?.playerId);
  if (game.phase === 'over' || !turn || !player) throw new RuleError('This game is over.');
  // Two taps or two people can race; only the turn the sender saw counts.
  if (action.n !== undefined && action.n !== turn.n) return;
  const next = () => startTurn(game, player.id, rng);

  if (action.type === 'pass') return next();

  if (action.type === 'choose') {
    if (game.phase !== 'pick') return;
    if (!['truth', 'dare', 'random'].includes(action.kind)) throw new RuleError('Pick truth or dare.');
    const locked = truthLocked(game, player);
    const kind: Ask = action.kind === 'random' ? (locked || rng() < 0.5 ? 'dare' : 'truth') : action.kind;
    if (kind === 'truth' && locked) throw new RuleError('Two truths in a row. This one has to be a dare.');
    turn.kind = kind;
    turn.card = deal(game, turn, kind, rng);
    game.phase = 'card';
    return;
  }

  if (game.phase !== 'card') return;
  switch (action.type) {
    case 'swap':
      if (turn.swapped || (turn.kind !== 'truth' && turn.kind !== 'dare')) throw new RuleError('No swap left for this card.');
      turn.swapped = true;
      turn.deadline = null;
      turn.answer = '';
      turn.card = deal(game, turn, turn.kind, rng);
      return;
    case 'timer':
      if (turn.kind === 'dare' && game.settings.timer && !turn.deadline) turn.deadline = now + game.settings.timer * 1000;
      return;
    case 'answer':
      if (turn.kind === 'truth') turn.answer = cleanText(action.text, 300);
      return;
    case 'done':
      if (turn.kind === 'chaos') {
        // The reader still gets their own turn.
        game.phase = 'pick';
        Object.assign(turn, { n: ++game.count, kind: null, card: null });
        return;
      }
      player.turns++;
      if (turn.kind === 'truth') { player.score += 1; player.truths++; player.streak++; }
      if (turn.kind === 'dare') { player.score += 2; player.dares++; player.streak = 0; }
      if (game.settings.goal && player.score >= game.settings.goal) return finish(game);
      return next();
    case 'skip':
      if (turn.kind === 'chaos') return act(game, { type: 'done' }, { rng, now });
      if (turn.kind === 'forfeit') player.score = Math.max(0, player.score - 1);
      else if (!skipIsFree(game)) {
        if (player.skipsLeft < 1) {
          turn.kind = 'forfeit';
          turn.deadline = null;
          turn.answer = '';
          turn.card = drawFrom(game, plain(FORFEITS, 'forfeit'), rng);
          return;
        }
        player.skipsLeft--;
      }
      player.skipped++;
      player.turns++;
      return next();
    default:
      throw new RuleError('Unknown action.');
  }
}
