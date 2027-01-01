// Truth or Dare rules. Pure and shared: the browser runs this for one-phone games,
// the server runs the same code for online rooms.
import { PACKS, CHAOS, FORFEITS } from './content.ts';
import { cleanSeen, draw, drawFromPiles, pick, type Rng } from './deck.ts';
import type { Heat } from './packs.ts';
import { MAX_SEEN, MIX, RuleError, cleanCustom, cleanSettings, cleanText, customFor, type CustomCard, type Seat, type Settings } from './settings.ts';

export type Ask = 'truth' | 'dare';
export type Kind = Ask | 'chaos' | 'forfeit';

export interface Card { id: string; text: string; pack: string; heat: Heat }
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
  mode: 'tod';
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

interface PileCard extends Card { place?: Settings['place'] }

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

const plain = (texts: string[], pack: string): PileCard[] => texts.map((text, i) => ({ id: `${pack}-${i}`, text, pack, heat: 0 }));

export function createGame({ players, settings, custom = [], seen = [] }: {
  players: Seat[]; settings: unknown; custom?: unknown; seen?: unknown;
}): Game {
  if (players.length < 2) throw new RuleError('You need at least two players.');
  const game: Game = {
    mode: 'tod', phase: 'pick', players: [], settings: cleanSettings(settings), custom: customFor('tod', cleanCustom(custom)),
    used: cleanSeen(seen, MAX_SEEN),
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
    game.turn.card = face(draw(game, plain(CHAOS, 'chaos'), rng));
  }
}

const face = ({ id, text, pack, heat }: PileCard): Card => ({ id, text, pack, heat });

function deal(game: Game, turn: Turn, kind: Ask, rng: Rng): Card {
  const s = game.settings;
  const piles = (list: typeof BUILT_IN) =>
    list.map((p) => p[kind].filter((c) => !c.place || c.place === s.place)).filter((p) => p.length);
  const mild = piles(BUILT_IN.filter((p) => p.heat === 0 && s.packs.includes(p.id)));
  const own = game.custom.flatMap((c, i): PileCard[] =>
    c.kind === kind ? [{ id: `custom-${i}`, text: c.text, pack: 'custom', heat: 0 }] : []);
  if (own.length) mild.push(own);
  const hot = piles(BUILT_IN.filter((p) => p.heat > 0 && p.heat <= s.heat));
  const card = face(drawFromPiles(game, hot.length && rng() < MIX[s.mix] ? hot : mild, rng));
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
          turn.card = face(draw(game, plain(FORFEITS, 'forfeit'), rng));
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
