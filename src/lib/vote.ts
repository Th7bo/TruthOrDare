// Rules for the voting games: Most Likely To, Never Have I Ever and Would You Rather.
// Online, everyone votes in secret. On one phone, somebody taps in what the group did.
import { VOTE_CARDS } from './content.ts';
import { cleanSeen, drawFromPiles, type Rng } from './deck.ts';
import type { Heat, VoteMode } from './packs.ts';
import { MAX_SEEN, MIX, RuleError, cleanCustom, cleanSettings, customFor, options, type CustomCard, type Seat, type Settings } from './settings.ts';

export interface VoteCard { id: string; text: string; heat: Heat; custom?: boolean }
export interface VotePlayer extends Seat {
  away: boolean;
  /** likely: times picked. never: confessions. rather: times in the minority. */
  score: number;
  /** Never Have I Ever only */
  lives: number;
  /** Most Likely To only: what the group decided about them */
  titles: string[];
}
export interface Round {
  n: number;
  card: VoteCard;
  /** Player id to answer. Before the reveal, viewers only get their own. */
  votes: Record<string, string>;
  voted: string[];
  /** After the reveal. likely: player ids. never: who has. rather: the winning side(s). */
  picked: string[];
}
export interface VoteView {
  mode: VoteMode;
  phase: 'vote' | 'reveal' | 'over';
  players: VotePlayer[];
  settings: Settings;
  round: Round | null;
  count: number;
  skipped: number;
  winnerId: string | null;
}
export interface VoteGame extends VoteView { custom: CustomCard[]; used: string[] }
export type VoteAction =
  | { type: 'vote'; value: string; n?: number }
  | { type: 'tally'; votes?: Record<string, string>; picked?: string[]; n?: number }
  | { type: 'reveal' | 'next' | 'skip' | 'end'; n?: number };

export const PASS = 'pass';

export function createVote(mode: VoteMode, { players, settings, custom = [], seen = [] }: { players: Seat[]; settings: unknown; custom?: unknown; seen?: unknown }): VoteGame {
  if (players.length < 2) throw new RuleError('You need at least two players.');
  const game: VoteGame = {
    mode, phase: 'vote', players: [], settings: cleanSettings(settings), round: null, count: 0, skipped: 0, winnerId: null,
    custom: customFor(mode, cleanCustom(custom)), used: cleanSeen(seen, MAX_SEEN),
  };
  for (const p of players) addVoter(game, p);
  return game;
}

export function addVoter(game: VoteGame, { id, name, color }: Seat) {
  // Someone joining late starts level with the player who is furthest behind.
  const alive = game.players.map((p) => p.lives).filter((n) => n > 0);
  game.players.push({ id, name, color, away: false, score: 0, lives: alive.length ? Math.min(...alive) : game.settings.lives, titles: [] });
}

export function removeVoter(game: VoteGame, id: string) {
  game.players = game.players.filter((p) => p.id !== id);
  if (game.round) {
    delete game.round.votes[id];
    game.round.voted = game.round.voted.filter((v) => v !== id);
    for (const [voter, value] of Object.entries(game.round.votes)) {
      if (value !== id) continue;
      delete game.round.votes[voter];
      game.round.voted = game.round.voted.filter((v) => v !== voter);
    }
  }
  if (game.phase === 'over') return;
  if (game.players.length < 2) finish(game);
  else settle(game);
}

export function nextCard(game: VoteGame, rng: Rng = Math.random) {
  const { heat, mix } = game.settings;
  const piles = VOTE_CARDS[game.mode].map((list, h) => list.map((text, i): VoteCard => ({ id: `${game.mode}-${h}-${i}`, text, heat: h as Heat })));
  const mild = [piles[0]!];
  if (game.custom.length) mild.push(game.custom.map((c, i) => ({ id: `custom-${i}`, text: c.text, heat: 0, custom: true })));
  const hot = piles.slice(1, heat + 1);
  const card = drawFromPiles(game, hot.length && rng() < MIX[mix] ? hot : mild, rng);
  game.phase = 'vote';
  game.round = { n: ++game.count, card, votes: {}, voted: [], picked: [] };
}

function finish(game: VoteGame) {
  game.phase = 'over';
  game.round = null;
  // Never Have I Ever is won by whoever confessed least, the others by the highest score.
  const rank = (p: VotePlayer) => (game.mode === 'never' ? -p.score : p.score);
  const top = Math.max(...game.players.map(rank));
  const best = game.players.filter((p) => rank(p) === top);
  game.winnerId = best.length === 1 && (game.mode === 'never' || top > 0) ? best[0]!.id : null;
}

/** Reveals once everyone who is here has voted. */
export function settle(game: VoteGame) {
  const here = game.players.filter((p) => !p.away);
  if (game.phase === 'vote' && game.round && here.length && here.every((p) => game.round!.voted.includes(p.id))) reveal(game, game.round);
}

function reveal(game: VoteGame, round: Round, tapped?: string[]) {
  const tally = new Map<string, number>();
  for (const value of Object.values(round.votes)) if (value !== PASS) tally.set(value, (tally.get(value) ?? 0) + 1);
  const top = Math.max(0, ...tally.values());
  const leading = [...tally].filter(([, n]) => n === top).map(([value]) => value);
  if (game.mode === 'likely') {
    round.picked = tapped ?? leading;
    for (const p of game.players) if (round.picked.includes(p.id)) { p.score++; p.titles.push(round.card.text); }
  } else if (game.mode === 'never') {
    round.picked = game.players.filter((p) => round.votes[p.id] === 'have').map((p) => p.id);
    for (const p of game.players) if (round.picked.includes(p.id)) { p.score++; p.lives = Math.max(0, p.lives - 1); }
  } else {
    round.picked = leading;
    // A tie or a unanimous vote has no odd ones out.
    if (leading.length === 1) for (const p of game.players) { const v = round.votes[p.id]; if (v && v !== PASS && v !== leading[0]) p.score++; }
  }
  game.phase = 'reveal';
}

const allowed = (game: VoteGame, value: unknown): value is string =>
  typeof value === 'string' && (value === PASS || (game.mode === 'likely' ? game.players.some((p) => p.id === value) : (game.mode === 'never' ? ['have', 'never'] : ['a', 'b']).includes(value)));

export function actVote(game: VoteGame, action: VoteAction, { by, rng = Math.random }: { by?: string; rng?: Rng } = {}): void {
  if (action.type === 'end') {
    if (game.phase !== 'over') finish(game);
    return;
  }
  const { round } = game;
  if (game.phase === 'over' || !round) throw new RuleError('This game is over.');
  // Only the card the sender was looking at counts.
  if (action.n !== undefined && action.n !== round.n) return;
  switch (action.type) {
    case 'vote': {
      if (game.phase !== 'vote') return;
      const voter = game.players.find((p) => p.id === by);
      if (!voter || !allowed(game, action.value)) throw new RuleError("That vote doesn't count.");
      round.votes[voter.id] = action.value;
      if (!round.voted.includes(voter.id)) round.voted.push(voter.id);
      return settle(game);
    }
    case 'tally': {
      if (game.phase !== 'vote') return;
      for (const p of game.players) {
        const value = action.votes?.[p.id];
        if (allowed(game, value)) round.votes[p.id] = value;
      }
      return reveal(game, round, action.picked?.filter((id) => game.players.some((p) => p.id === id)));
    }
    case 'reveal':
      if (game.phase !== 'vote') return;
      if (!round.voted.length) throw new RuleError('Nobody has voted yet.');
      return reveal(game, round);
    case 'skip':
      if (game.phase !== 'vote') return;
      // The number keeps rising so a late vote can't land on the new card, and the limit moves along.
      game.skipped++;
      return nextCard(game, rng);
    case 'next': {
      if (game.phase !== 'reveal') return;
      const { lives, rounds } = game.settings;
      const standing = game.players.filter((p) => p.lives > 0).length;
      if ((rounds && game.count - game.skipped >= rounds) || (game.mode === 'never' && lives && standing <= 1)) return finish(game);
      return nextCard(game, rng);
    }
    default:
      throw new RuleError('Unknown action.');
  }
}

/** What one player may see: nobody else's vote until the reveal, and never the deck. */
export function voteView(g: VoteGame, viewer: string): VoteView {
  const own = g.round?.votes[viewer];
  const round = g.round && (g.phase === 'vote' ? { ...g.round, votes: own === undefined ? {} : { [viewer]: own } } : g.round);
  return { mode: g.mode, phase: g.phase, players: g.players, settings: g.settings, round, count: g.count, skipped: g.skipped, winnerId: g.winnerId };
}

export const voteOptions = (card: VoteCard) => options(card.text);
