'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { skipIsFree, truthLocked, type Action, type GameView, type Turn } from '@/lib/engine';
import { SHOUTS, type Shout } from '@/lib/protocol';
import { play } from '@/lib/sound';
import { markSeen } from '@/lib/store';
import { Burst, CardBack, CardFront } from './cards';
import { Button, Face, Hint, Input, Page, Panel, Plaque, Sub, TextButton, Title } from './ui';

export interface LiveShout { key: number; text: Shout; name: string; color: string; x: number; y: number }

/** Seconds left. `offset` is how far the server clock is ahead of ours. */
function Countdown({ deadline, total, offset }: { deadline: number; total: number; offset: number }) {
  const left = () => Math.max(0, Math.min(total, Math.ceil((deadline - Date.now() - offset) / 1000)));
  const [secs, setSecs] = useState(left);
  const last = useRef(secs);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = left();
      if (now === last.current) return;
      last.current = now;
      setSecs(now);
      if (now === 0) { play('buzzer'); navigator.vibrate?.([80, 40, 120]); } else if (now <= 10) play('tick');
    }, 200);
    return () => clearInterval(timer);
  });
  const cells = 20;
  return (
    <div role="timer" className="flex items-center gap-3">
      <div aria-hidden="true" className="flex h-7 flex-1 gap-0.5 border-2 border-edge bg-well p-0.5">
        {Array.from({ length: cells }, (_, i) => <i key={i} className={`flex-1 ${i < Math.ceil((secs / total) * cells) ? (secs <= 10 ? 'bg-[#ff6a5e]' : 'bg-gold') : ''}`} />)}
      </div>
      <b className="font-pixel text-3xl/none text-white tabular-nums">{secs || "Time's up"}</b>
    </div>
  );
}

function Answer({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form className="flex gap-2.5" onSubmit={(e: FormEvent) => { e.preventDefault(); onSend(text); }}>
      <label htmlFor="answer" className="sr-only">Your answer</label>
      <Input id="answer" maxLength={300} placeholder="Type it, or say it on the call" value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" disabled={!text.trim()}>Send</Button>
    </form>
  );
}

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const grab = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (gone) await next?.release(); else lock = next;
      } catch { /* low battery or unsupported */ }
    };
    void grab();
    document.addEventListener('visibilitychange', grab);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', grab);
      void lock?.release();
    };
  }, []);
}

export function GameBoard({ game, turn, me, isHost = false, offset = 0, shouts = [], onAct, onShout, bar }: {
  game: GameView; turn: Turn; me?: string; isHost?: boolean; offset?: number; shouts?: LiveShout[]; onAct: (a: Action) => void; onShout?: (s: Shout) => void; bar: ReactNode;
}) {
  const { settings } = game;
  const player = game.players.find((p) => p.id === turn.playerId)!;
  const online = me !== undefined;
  const mine = !online || me === player.id;
  const canAct = mine || isHost;
  const { card, kind } = turn;
  const cardKey = card && `${turn.n}:${card.id}`;
  useWakeLock();
  useEffect(() => {
    if (!card) return;
    markSeen(card.id);
    play('deal');
    navigator.vibrate?.(40);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per dealt card, not per server update
  }, [cardKey]);

  const go = (type: 'swap' | 'timer' | 'done' | 'skip' | 'pass') => onAct({ type, n: turn.n });
  const choose = (pick: 'truth' | 'dare' | 'random') => { play('click'); onAct({ type: 'choose', kind: pick, n: turn.n }); };
  const locked = truthLocked(game, player);
  const asked = kind === 'truth' || kind === 'dare';
  const skipLabel = kind === 'forfeit' ? 'Refuse (-1 point)' : skipIsFree(game) ? 'Skip for free' : player.skipsLeft > 0 ? `Skip (${player.skipsLeft} left)` : 'Skip, take a forfeit';

  return (
    <Page narrow>
      {bar}
      <div className="relative grid gap-4">
        {card && kind ? (
          <>
            <Burst key={`b${cardKey}`} />
            <div aria-live="polite">
              <CardFront key={cardKey} kind={kind} card={card} who={kind === 'chaos' ? `${player.name} reads it out` : `for ${player.name}`}>
                {turn.deadline && <Countdown key={turn.deadline} deadline={turn.deadline} total={settings.timer} offset={offset} />}
                {turn.answer && <p className="bg-black/30 px-3 py-2.5 text-lg/6 break-words text-white">{player.name}: {turn.answer}</p>}
              </CardFront>
            </div>
          </>
        ) : (
          <>
            <Plaque className="px-4 pt-4 pb-5 text-center"><Title>{player.name}</Title><Sub className="mt-3">{mine ? 'Truth or dare?' : 'is choosing'}</Sub></Plaque>
            <div className="grid grid-cols-2 gap-3">
              <CardBack kind="truth" disabled={!canAct || locked} note={locked ? 'Two in a row. No hiding.' : '1 point'} onClick={() => choose('truth')} />
              <CardBack kind="dare" disabled={!canAct} note="2 points" onClick={() => choose('dare')} />
            </div>
            {canAct && <Button onClick={() => choose('random')}>Pick for me</Button>}
          </>
        )}
        {shouts.map((s) => (
          <div key={s.key} style={{ left: `${s.x}%`, top: `${s.y}%` }} className="animate-shout pointer-events-none absolute z-2 grid justify-items-center">
            <Title as="p" className="text-4xl">{s.text}</Title><span style={{ background: s.color }} className="mt-2 px-1.5 text-sm font-extrabold text-night">{s.name}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-2.5">
        {card && mine && online && kind === 'truth' && settings.place === 'remote' && <Answer key={cardKey} onSend={(text) => onAct({ type: 'answer', text, n: turn.n })} />}
        {card && canAct && (
          <>
            {kind === 'dare' && settings.timer > 0 && !turn.deadline && <Button onClick={() => go('timer')}>Start the {settings.timer} second timer</Button>}
            <div className="flex gap-2.5 *:min-h-14 *:flex-1">
              {kind !== 'chaos' && <Button onClick={() => go('skip')}>{skipLabel}</Button>}
              <Button tone="orange" onClick={() => go('done')}>{kind === 'truth' ? 'Done, +1' : kind === 'dare' ? 'Done, +2' : 'Done'}</Button>
            </div>
            {asked && !turn.swapped && <TextButton onClick={() => go('swap')}>Doesn&apos;t fit? Swap it once</TextButton>}
          </>
        )}
        {card && !canAct && <p className="text-center text-dim">Waiting for {player.name} to finish.</p>}
        {online && !mine && isHost && <TextButton onClick={() => go('pass')}>{player.name} isn&apos;t there? Pass their turn</TextButton>}
        {onShout && (
          <div role="group" aria-label="Shout" className="flex gap-2">
            {SHOUTS.map((s) => <button key={s} type="button" onClick={() => onShout(s)} className="font-pixel min-h-11 flex-1 border-2 border-lit bg-well text-[17px] font-bold text-gold active:scale-95">{s}</button>)}
          </div>
        )}
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {game.players.map((p) => (
          <li key={p.id} aria-current={p.id === player.id || undefined} className="font-pixel flex items-center gap-2 border-2 border-edge bg-coal py-1 pr-2.5 pl-1 aria-current:bg-[#3a3b41] aria-current:shadow-[inset_0_-3px_#e08a4b]">
            <Face color={p.color} off={p.away} /><span>{p.name}</span><b className="text-lg/none text-gold">{p.score}</b>
          </li>
        ))}
      </ul>
    </Page>
  );
}

const AWARDS = [['dares', 'Most reckless', 'dare', 'done'], ['truths', 'Open book', 'truth', 'told'], ['skipped', 'Biggest chicken', 'card', 'skipped']] as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export function GameOver({ game, bar, children }: { game: GameView; bar: ReactNode; children: ReactNode }) {
  const ranked = [...game.players].sort((a, b) => b.score - a.score);
  const winner = game.players.find((p) => p.id === game.winnerId);
  const tied = !winner && ranked[0]!.score > 0;
  const awards = AWARDS.flatMap(([key, name, unit, verb]) => {
    const top = [...ranked].sort((a, b) => b[key] - a[key])[0];
    return top && top[key] > 0 ? [{ name, text: `${top.name}, ${plural(top[key], unit)} ${verb}` }] : [];
  });
  useEffect(() => play('win'), []);
  return (
    <Page narrow>
      {bar}
      <div className="relative">
        {winner && <Burst />}
        <Plaque className="px-4 pt-7 pb-8 text-center"><Title className="text-[clamp(38px,11vw,68px)]">{winner ? `${winner.name} wins` : tied ? "It's a tie" : 'No winner'}</Title><Sub className="mt-4">{winner ? `${winner.score} points and no dignity` : tied ? `${ranked[0]!.score} points each at the top` : 'Nobody scored a point'}</Sub></Plaque>
      </div>
      <Panel title="Final score">
        <ol>{ranked.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b-2 border-black/30 px-4 py-2.5 last:border-0">
            <Face color={p.color} /><div className="flex-1"><b className="font-pixel text-xl/6 font-semibold">{p.name}</b><Hint>{plural(p.truths, 'truth')}, {plural(p.dares, 'dare')}</Hint></div><b className="font-pixel text-3xl/none text-gold">{p.score}</b>
          </li>))}
        </ol>
      </Panel>
      {awards.length > 0 && <Plaque className="grid gap-4 px-4 pt-4 pb-5 text-center sm:auto-cols-fr sm:grid-flow-col">{awards.map((a) => <div key={a.name}><b className="font-pixel ink-shadow block text-xl/7 text-[#fbe9b0]">{a.name}</b>{a.text}</div>)}</Plaque>}
      <div className="flex items-center gap-3 *:min-h-14 *:flex-1">{children}</div>
    </Page>
  );
}
