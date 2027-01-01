import test from 'node:test';
import assert from 'node:assert/strict';
import { VOTE_CARDS } from '../src/lib/content.ts';
import { joinGame, leaveGame, playAction, setAway, startGame, viewFor } from '../src/lib/games.ts';
import type { VoteMode } from '../src/lib/packs.ts';
import { DEFAULTS, type Settings } from '../src/lib/settings.ts';
import type { VoteGame } from '../src/lib/vote.ts';

const MODES: VoteMode[] = ['likely', 'never', 'rather'];
const people = (n = 3) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player${i}`, color: '#fff' }));
const game = (mode: VoteMode, settings: Partial<Settings> = {}, custom: unknown = []) =>
  startGame(mode, { players: people(), settings: { ...DEFAULTS, ...settings }, custom }) as VoteGame;
const vote = (g: VoteGame, ...values: string[]) => values.forEach((value, i) => playAction(g, { type: 'vote', value }, `p${i}`));
const by = (g: VoteGame, key: 'score' | 'lives') => g.players.map((p) => p[key]);

test('300+ unique cards per game at every spice level', () => {
  for (const mode of MODES) {
    for (const [heat, list] of VOTE_CARDS[mode].entries()) assert.ok(list.length >= 300, `${mode} heat ${heat} has ${list.length}`);
    const all = VOTE_CARDS[mode].flat();
    assert.equal(new Set(all.map((c) => c.toLowerCase())).size, all.length);
    if (mode === 'rather') for (const c of all) assert.equal(c.split(' | ').length, 2, c);
  }
});

test('spice level is respected', () => {
  for (const mode of MODES) for (const heat of [0, 1] as const) {
    const g = game(mode, { heat, mix: 'all', rounds: 0 });
    for (let i = 0; i < 350; i++) { assert.equal(g.round!.card.heat, heat); playAction(g, { type: 'skip' }); }
  }
});

test('votes stay secret until everyone has voted', () => {
  const g = game('likely');
  vote(g, 'p2', 'p2');
  const view = viewFor(g, 'p0') as VoteGame;
  assert.deepEqual(view.round!.votes, { p0: 'p2' });
  assert.deepEqual(view.round!.voted, ['p0', 'p1']);
  assert.equal(view.used, undefined);
  assert.equal(view.custom, undefined);
  playAction(g, { type: 'vote', value: 'p0' }, 'p2');
  assert.equal(g.phase, 'reveal');
  assert.deepEqual(g.round!.picked, ['p2']);
  assert.deepEqual(by(g, 'score'), [0, 0, 1]);
  assert.equal(g.players[2]!.titles.length, 1);
});

test('never: confessions cost lives and the last one standing wins', () => {
  const g = game('never', { lives: 3, rounds: 0 });
  for (let i = 0; i < 3; i++) { vote(g, 'have', 'have', 'pass'); playAction(g, { type: 'next' }); }
  assert.equal(g.phase, 'over');
  assert.deepEqual(by(g, 'lives'), [0, 0, 3]);
  assert.equal(g.winnerId, 'p2');
});

test('rather: only the minority scores, ties score nobody', () => {
  const g = game('rather');
  vote(g, 'a', 'a', 'b');
  assert.deepEqual(by(g, 'score'), [0, 0, 1]);
  playAction(g, { type: 'next' });
  vote(g, 'a', 'b', 'pass');
  assert.deepEqual(by(g, 'score'), [0, 0, 1]);
});

test('bad votes, late votes and early reveals are refused', () => {
  const g = game('rather');
  assert.throws(() => playAction(g, { type: 'vote', value: 'c' }, 'p0'));
  assert.throws(() => playAction(g, { type: 'vote', value: 'a' }, 'nobody'));
  assert.throws(() => playAction(g, { type: 'reveal' }), /voted/);
  const { n } = g.round!;
  playAction(g, { type: 'skip', n });
  playAction(g, { type: 'vote', value: 'a', n }, 'p0');
  assert.deepEqual(g.round!.votes, {});
});

test('a dropped or removed player never blocks the reveal', () => {
  const g = game('likely');
  vote(g, 'p1', 'p0');
  setAway(g, ['p2']);
  assert.equal(g.phase, 'reveal');
  playAction(g, { type: 'next' });
  setAway(g, []);
  vote(g, 'p2', 'p0');
  leaveGame(g, 'p2');
  assert.equal(g.phase, 'vote'); // p0 voted for the player who left and gets to vote again
  assert.deepEqual(g.round!.voted, ['p1']);
  joinGame(g, { id: 'p9', name: 'Late', color: '#fff' });
  leaveGame(g, 'p9');
  leaveGame(g, 'p1');
  assert.equal(g.phase, 'over');
});

test('round limit ignores skipped cards; one phone can tally', () => {
  const g = game('likely', { rounds: 10 }, [{ kind: 'likely', text: 'win' }, { kind: 'truth', text: 'not this one' }]);
  assert.equal(g.custom.length, 1);
  for (let i = 0; i < 5; i++) playAction(g, { type: 'skip' });
  for (let i = 0; i < 10; i++) { assert.equal(g.phase, 'vote'); playAction(g, { type: 'tally', picked: ['p1', 'ghost'] }); playAction(g, { type: 'next' }); }
  assert.equal(g.phase, 'over');
  assert.deepEqual(by(g, 'score'), [0, 10, 0]);
});
