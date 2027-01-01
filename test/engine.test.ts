import test from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, CHAOS, FORFEITS } from '../src/lib/content.ts';
import { act, begin, createGame, removePlayer } from '../src/lib/engine.ts';
import { DEFAULTS, cleanSettings, type Settings } from '../src/lib/settings.ts';

const people = (n = 3) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player${i}`, color: '#fff' }));
const game = (settings: Partial<Settings> = {}, extra: { custom?: unknown } = {}) => {
  const g = createGame({ players: people(), settings: { ...DEFAULTS, chaos: false, ...settings }, ...extra });
  begin(g);
  return g;
};

test('no duplicate cards and only known markers', () => {
  const all = [...PACKS.flatMap((p) => [...p.truths, ...p.dares]), ...CHAOS, ...FORFEITS];
  assert.equal(new Set(all.map((s) => s.toLowerCase())).size, all.length);
  for (const line of all) assert.doesNotMatch(line.replaceAll('{p}', ''), /[{}]/);
});

test('every pack has 300+ cards, in one room and on a call', () => {
  for (const p of PACKS) {
    for (const other of ['@', '#']) {
      const count = [...p.truths, ...p.dares].filter((line) => line[0] !== other).length;
      assert.ok(count >= 300, `${p.id} has ${count} cards once "${other}" cards are filtered out`);
    }
  }
});

test('mild games never deal spicy cards, and heat 1 never deals 18+', () => {
  for (const heat of [0, 1] as const) {
    const g = game({ heat, mix: 'all' });
    for (let i = 0; i < 600; i++) {
      act(g, { type: 'choose', kind: 'random' });
      assert.ok(g.turn!.card!.heat <= heat);
      assert.doesNotMatch(g.turn!.card!.text, /\{p\}|^[@#]/);
      act(g, { type: 'done' });
    }
  }
});

test('"all" mix deals only spicy', () => {
  const g = game({ heat: 2, mix: 'all' });
  for (let i = 0; i < 100; i++) {
    act(g, { type: 'choose', kind: 'random' });
    assert.ok(g.turn!.card!.heat > 0);
    act(g, { type: 'done' });
  }
});

test('remote games never deal same-room dares', () => {
  const roomOnly = new Set(PACKS.flatMap((p) => p.dares.map((d, i) => d[0] === '@' ? `${p.id}-d${i}` : '')));
  const g = game({ place: 'remote', heat: 2, noHiding: false });
  for (let i = 0; i < 800; i++) {
    act(g, { type: 'choose', kind: 'dare' });
    assert.ok(!roomOnly.has(g.turn!.card!.id));
    act(g, { type: 'done' });
  }
});

test('no repeats until the pile runs out', () => {
  const g = game({ noHiding: false });
  const total = PACKS.filter((p) => p.heat === 0).reduce((n, p) => n + p.truths.length, 0);
  const ids = new Set<string>();
  for (let i = 0; i < total; i++) {
    act(g, { type: 'choose', kind: 'truth' });
    ids.add(g.turn!.card!.id);
    act(g, { type: 'done' });
  }
  assert.equal(ids.size, total);
  act(g, { type: 'choose', kind: 'truth' });
  assert.ok(g.turn!.card!.text);
});

test('third truth in a row is refused', () => {
  const g = game();
  const first = g.turn!.playerId;
  for (let i = 0; i < 6; i++) { act(g, { type: 'choose', kind: 'truth' }); act(g, { type: 'done' }); }
  assert.equal(g.turn!.playerId, first);
  assert.throws(() => act(g, { type: 'choose', kind: 'truth' }), /dare/);
  act(g, { type: 'choose', kind: 'random' });
  assert.equal(g.turn!.kind, 'dare');
});

test('running out of skips means a forfeit; spicy skips are free', () => {
  const g = game({ skips: 0 });
  const id = g.turn!.playerId;
  act(g, { type: 'choose', kind: 'dare' });
  act(g, { type: 'skip' });
  assert.equal(g.turn!.kind, 'forfeit');
  assert.equal(g.turn!.playerId, id);
  act(g, { type: 'skip' });
  assert.notEqual(g.turn!.playerId, id);
  const hot = game({ skips: 0, heat: 2, mix: 'all' });
  act(hot, { type: 'choose', kind: 'dare' });
  act(hot, { type: 'skip' });
  assert.equal(hot.phase, 'pick');
});

test('goal ends the game, stale actions are ignored', () => {
  const g = game({ goal: 10 });
  const { n } = g.turn!;
  act(g, { type: 'choose', kind: 'dare', n });
  act(g, { type: 'done', n });
  act(g, { type: 'pass', n });
  assert.equal(g.turn!.n, n + 1);
  for (let i = 0; g.phase !== 'over' && i < 50; i++) { act(g, { type: 'choose', kind: 'dare' }); act(g, { type: 'done' }); }
  assert.equal(g.phase, 'over');
  assert.equal(g.winnerId, 'p0');
});

test('chaos cards return the turn to the same player', () => {
  const g = game({ chaos: true });
  let seen = 0;
  for (let i = 0; i < 200; i++) {
    if (g.turn!.kind === 'chaos') {
      const { playerId } = g.turn!;
      act(g, { type: 'done' });
      assert.equal(g.turn!.playerId, playerId);
      assert.equal(g.phase, 'pick');
      seen++;
    }
    act(g, { type: 'choose', kind: 'dare' });
    act(g, { type: 'done' });
  }
  assert.ok(seen > 10);
});

test('leaving mid-turn hands over to the next seat, and two players are the minimum', () => {
  const g = game();
  removePlayer(g, 'p0');
  assert.equal(g.turn!.playerId, 'p1');
  removePlayer(g, 'p2');
  assert.equal(g.phase, 'over');
});

test('custom cards get dealt, names stay literal, junk settings are cleaned', () => {
  const g = game({ packs: ['classic'] }, { custom: [{ kind: 'dare', text: 'Ask {p}' }] });
  g.players.forEach((p) => { p.name = '$&'; });
  const texts = new Set<string>();
  for (let i = 0; i < 80; i++) { act(g, { type: 'choose', kind: 'dare' }); texts.add(g.turn!.card!.text); act(g, { type: 'done' }); }
  assert.ok(texts.has('Ask $&'));
  assert.deepEqual(cleanSettings({ heat: 9, packs: ['afterdark'], skips: 'x' }), cleanSettings({}));
});
