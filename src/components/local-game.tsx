'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { joinGame, leaveGame, playAction, startGame, type AnyAction, type AnyGame } from '@/lib/games';
import { gameInfo, type Mode } from '@/lib/packs';
import { COLORS, MAX_PLAYERS, RuleError, cleanCustom, cleanText, customFor } from '@/lib/settings';
import { play } from '@/lib/sound';
import { localGame, names, patchPrefs, prefs, seen, useMounted, useStore } from '@/lib/store';
import { GameMenu } from './board-parts';
import { CustomCards, Preview, SettingsPanels } from './settings';
import { TruthOrDareBoard, TruthOrDareOver } from './truth-or-dare';
import { Bar, Button, Face, Footer, Input, Name, Page, Panel, Remove, Title, useToast } from './ui';
import { VoteBoard, VoteOver } from './vote-board';

const colorAt = (i: number) => COLORS[i % COLORS.length]!;

export function LocalGame({ mode }: { mode: Mode }) {
  const mounted = useMounted();
  const router = useRouter();
  const saved = useStore(localGame);
  const game = saved?.mode === mode ? saved : null;
  const people = useStore(names);
  const { settings, adult, custom } = useStore(prefs);
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const lastAct = useRef(0);
  const [toastView, toast] = useToast();
  if (!mounted) return <Page><Bar /></Page>;

  const start = () => {
    localGame.set(startGame(mode, { players: people.map((n, i) => ({ id: `p${i}`, name: n, color: colorAt(i) })), settings, custom, seen: seen.get() }));
    scrollTo(0, 0);
  };
  const change = (edit: (next: AnyGame) => void) => {
    if (!game) return;
    const next = structuredClone(game);
    try {
      edit(next);
      localGame.set(next);
    } catch (err) {
      if (!(err instanceof RuleError)) throw err;
      toast(err.message);
    }
  };
  const doAct = (action: AnyAction) => {
    // A double tap on "Done" must not answer for the next player.
    if (Date.now() - lastAct.current < 300) return;
    lastAct.current = Date.now();
    change((next) => playAction(next, action));
  };
  /** A usable new name, or nothing after telling people why not. */
  const fresh = (raw: string) => {
    const clean = cleanText(raw, 14);
    if (!clean) return;
    if (people.length >= MAX_PLAYERS) return void toast(`That's the limit: ${MAX_PLAYERS} players.`);
    if (people.some((n) => n.toLowerCase() === clean.toLowerCase())) return void toast(`${clean} is already in.`);
    play('click');
    names.set([...people, clean]);
    return clean;
  };
  const addName = (e: FormEvent) => {
    e.preventDefault();
    if (fresh(name)) setName('');
    field.current?.focus();
  };

  if (game?.phase === 'over') {
    const exits = <><Button onClick={() => localGame.set(null)}>Change setup</Button><Button tone="orange" onClick={() => (people.length < 2 ? localGame.set(null) : start())}>Play again</Button></>;
    return game.mode === 'tod' ? <TruthOrDareOver game={game} bar={<Bar />}>{exits}</TruthOrDareOver> : <VoteOver game={game} bar={<Bar />}>{exits}</VoteOver>;
  }
  if (game) {
    const menu = (
      <GameMenu players={game.players} onEnd={() => change((next) => playAction(next, { type: 'end' }))}
        onAdd={(raw) => { const clean = fresh(raw); if (clean) change((next) => joinGame(next, { id: `p${Date.now()}`, name: clean, color: colorAt(people.length) })); }}
        onRemove={(id) => { names.set(people.filter((n) => n !== game.players.find((p) => p.id === id)?.name)); change((next) => leaveGame(next, id)); }} />
    );
    const bar = <Bar>{menu}</Bar>;
    if (game.mode === 'tod' && game.turn) return <>{toastView}<TruthOrDareBoard game={game} turn={game.turn} onAct={doAct} bar={bar} /></>;
    if (game.mode !== 'tod' && game.round) return <>{toastView}<VoteBoard game={game} round={game.round} onAct={doAct} bar={bar} /></>;
  }
  const missing = 2 - people.length;
  return (
    <Page>
      {toastView}
      <Bar />
      <div className="grid gap-4"><Title className="text-[clamp(34px,8.6vw,56px)]">{gameInfo(mode).name}</Title><p className="text-[#cfccc6]">{gameInfo(mode).how}</p></div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <Panel title="Players">
            <form onSubmit={addName} className="flex gap-2.5 p-4">
              <label htmlFor="player-name" className="sr-only">Player name</label>
              <Input id="player-name" ref={field} maxLength={14} autoComplete="off" placeholder="Add a name" value={name} disabled={people.length >= MAX_PLAYERS} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" disabled={!name.trim()}>Add</Button>
            </form>
            {people.length ? (
              <ul className="grid gap-x-4 px-4 pb-3 sm:grid-cols-2">{people.map((n, i) => <li key={n} className="flex min-h-12 items-center gap-2.5"><Face color={colorAt(i)} /><Name className="min-w-0 flex-1 truncate">{n}</Name><Remove label={`Remove ${n}`} onClick={() => names.set(people.filter((x) => x !== n))} /></li>)}</ul>
            ) : <p className="px-4 pb-4 text-dim">Add everyone who&apos;s playing{mode === 'tod' && ", in the order you're sitting"}.</p>}
          </Panel>
          <SettingsPanels mode={mode} settings={settings} adult={adult} onAdult={() => patchPrefs({ adult: true })} onChange={(s) => patchPrefs({ settings: s })} />
          <CustomCards mode={mode} cards={customFor(mode, custom)} onAdd={(c) => patchPrefs({ custom: cleanCustom([...custom, c]) })} onRemove={(c) => patchPrefs({ custom: custom.filter((x) => x !== c) })} />
        </div>
        <aside className="max-lg:hidden lg:sticky lg:top-4"><Preview mode={mode} settings={settings} /></aside>
      </div>
      <Footer><Button className="min-h-14!" onClick={() => router.push('/')}>Back</Button><Button tone="orange" className="min-h-14! flex-1! text-xl!" disabled={missing > 0} onClick={start}>{missing > 0 ? `Add ${missing} more` : `Start with ${people.length}`}</Button></Footer>
    </Page>
  );
}
