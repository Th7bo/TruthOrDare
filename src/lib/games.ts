// One front door for every game, used by the server and by one-phone play.
import { act, addPlayer, begin, createGame, removePlayer, type Action, type Game, type GameView } from './engine.ts';
import type { Mode } from './packs.ts';
import type { Seat } from './settings.ts';
import { actVote, addVoter, createVote, nextCard, removeVoter, settle, voteView, type VoteAction, type VoteGame, type VoteView } from './vote.ts';

export type AnyGame = Game | VoteGame;
export type AnyView = GameView | VoteView;
export type AnyAction = Action | VoteAction;
interface Setup { players: Seat[]; settings: unknown; custom?: unknown; seen?: unknown }

export function startGame(mode: Mode, setup: Setup, away: string[] = []): AnyGame {
  if (mode === 'tod') {
    const game = createGame(setup);
    setAway(game, away);
    begin(game);
    return game;
  }
  const game = createVote(mode, setup);
  setAway(game, away);
  nextCard(game);
  return game;
}
export const joinGame = (game: AnyGame, seat: Seat) => (game.mode === 'tod' ? addPlayer(game, seat) : addVoter(game, seat));
export const leaveGame = (game: AnyGame, id: string) => (game.mode === 'tod' ? removePlayer(game, id) : removeVoter(game, id));
export function setAway(game: AnyGame, away: string[]) {
  for (const p of game.players) p.away = away.includes(p.id);
  if (game.mode !== 'tod') settle(game);
}
/** `by` is the player who sent it. One-phone games have no sender. */
export function playAction(game: AnyGame, action: AnyAction, by?: string) {
  if (game.mode === 'tod') act(game, action as Action);
  else actVote(game, action as VoteAction, { by });
}
/** Listed by hand so the deck and everyone's custom cards never leave the server. */
export function viewFor(g: AnyGame, viewer: string): AnyView {
  if (g.mode !== 'tod') return voteView(g, viewer);
  return { mode: g.mode, phase: g.phase, players: g.players, settings: g.settings, turn: g.turn, count: g.count, winnerId: g.winnerId };
}
