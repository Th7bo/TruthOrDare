'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { COLORS, MAX_PLAYERS, RuleError, act, begin, cleanCustom, cleanText, createGame, type Action } from '@/lib/engine';
import { play } from '@/lib/sound';
import { localGame, names, patchPrefs, prefs, seen, useMounted, useStore } from '@/lib/store';
import { GameBoard, GameOver } from './game-board';
import { CustomCards, Preview, SettingsPanels } from './settings';
import { Bar, BarButton, Button, Face, Footer, Input, Name, Page, Panel, Remove, Title, useToast } from './ui';

const colorAt = (i: number) => COLORS[i % COLORS.length]!;

export function LocalGame() {
  const mounted = useMounted();
  const router = useRouter();
  const game = useStore(localGame);
  const people = useStore(names);
  const { settings, adult, custom } = useStore(prefs);
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const [toastView, toast] = useToast();
  if (!mounted) return <Page><Bar /></Page>;

  const start = () => {
    const fresh = createGame({ players: people.map((n, i) => ({ id: `p${i}`, name: n, color: colorAt(i) })), settings, custom, seen: seen.get() });
    begin(fresh);
    localGame.set(fresh);
    scrollTo(0, 0);
  };
  const doAct = (action: Action) => {
    if (!game) return;
    const next = structuredClone(game);
    try {
      act(next, action);
      localGame.set(next);
    } catch (err) {
      if (!(err instanceof RuleError)) throw err;
      toast(err.message);
    }
  };
  const addName = (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanText(name, 14);
    if (!clean) return;
    if (people.some((n) => n.toLowerCase() === clean.toLowerCase())) return toast(`${clean} is already in.`);
    play('click');
    names.set([...people, clean]);
    setName('');
    field.current?.focus();
  };

  if (game?.phase === 'over') {
    return <GameOver game={game} bar={<Bar />}><Button onClick={() => localGame.set(null)}>Change setup</Button><Button tone="orange" onClick={() => (people.length < 2 ? localGame.set(null) : start())}>Play again</Button></GameOver>;
  }
  if (game?.turn) {
    return <>{toastView}<GameBoard game={game} turn={game.turn} onAct={doAct} bar={<Bar><BarButton onClick={() => doAct({ type: 'end' })}>End game</BarButton></Bar>} /></>;
  }
  const missing = 2 - people.length;
  return (
    <Page>
      {toastView}
      <Bar />
      <Title className="text-[clamp(34px,8vw,52px)]">One phone</Title>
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
            ) : <p className="px-4 pb-4 text-dim">Add everyone who&apos;s playing, in the order you&apos;re sitting.</p>}
          </Panel>
          <SettingsPanels settings={settings} adult={adult} onAdult={() => patchPrefs({ adult: true })} onChange={(s) => patchPrefs({ settings: s })} />
          <CustomCards cards={custom} onAdd={(c) => patchPrefs({ custom: cleanCustom([...custom, c]) })} onRemove={(i) => patchPrefs({ custom: custom.filter((_, j) => j !== i) })} />
        </div>
        <aside className="lg:sticky lg:top-4"><Preview settings={settings} /></aside>
      </div>
      <Footer><Button className="min-h-14" onClick={() => router.push('/')}>Back</Button><Button tone="orange" className="min-h-14 flex-1! text-xl" disabled={missing > 0} onClick={start}>{missing > 0 ? `Add ${missing} more` : `Start with ${people.length}`}</Button></Footer>
    </Page>
  );
}
