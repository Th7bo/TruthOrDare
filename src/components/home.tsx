'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { gameInfo, type Mode } from '@/lib/packs';
import { localGame, patchPrefs, prefs, seat, useStore } from '@/lib/store';
import { GamePicker } from './game-picker';
import { Bar, Button, Input, Page, Panel, Plaque, Title } from './ui';

export function Home({ counts }: { counts: Record<Mode, number> }) {
  const router = useRouter();
  const { mode } = useStore(prefs);
  const saved = useStore(localGame);
  const room = useStore(seat);
  const [code, setCode] = useState('');
  const game = gameInfo(mode);
  const ongoing = saved && saved.phase !== 'over' ? saved : null;
  return (
    <Page>
      <Bar />
      <Title className="pt-3 text-center text-[clamp(50px,14vw,100px)] !leading-[.95] md:pt-6">Pick a game</Title>
      {(ongoing || room) && (
        <div className="flex flex-wrap justify-center gap-3">
          {ongoing && <Button onClick={() => router.push(`/play/${ongoing.mode}`)}>Continue {gameInfo(ongoing.mode).name}</Button>}
          {room && <Button onClick={() => router.push(`/r/${room.code}`)}>Back to room {room.code}</Button>}
        </div>
      )}
      <div className="pt-2"><GamePicker value={mode} onChange={(next) => patchPrefs({ mode: next })} counts={counts} /></div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={game.name}>
          <div className="grid gap-4 p-4">
            <p aria-live="polite" className="min-h-12">{game.how}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5"><Button tone="orange" className="min-h-14! text-xl!" onClick={() => router.push('/r/new')}>Online room</Button><p className="text-center text-sm text-dim">Everyone on their own phone</p></div>
              <div className="grid gap-1.5"><Button tone="orange" className="min-h-14! text-xl!" onClick={() => router.push(`/play/${mode}`)}>One phone</Button><p className="text-center text-sm text-dim">Share this screen</p></div>
            </div>
          </div>
        </Panel>
        <Panel title="Join a room">
          <form className="grid gap-4 p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); if (code.length === 4) router.push(`/r/${code}?join`); }}>
            <label htmlFor="room-code" className="md:min-h-12">Type the four letters on the host&apos;s screen.</label>
            <div className="flex gap-2.5">
              <Input id="room-code" maxLength={4} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} className="font-pixel min-h-14! text-3xl! tracking-[.2em]" />
              <Button type="submit" tone={code.length === 4 ? 'orange' : undefined} disabled={code.length !== 4} className="min-h-14! text-xl!">Join</Button>
            </div>
          </form>
        </Panel>
      </div>
      <Plaque className="grid gap-4 px-4 pt-4 pb-5 text-center md:grid-cols-3">
        {[['No repeats', 'Until you run out of cards'], ['Add your own', 'Inside jokes welcome'], ['Spicy is optional', '18+, and off until you ask']].map(([head, text]) => <div key={head}><b className="font-pixel ink-shadow block text-[22px]/7 text-[#fbe9b0]">{head}</b>{text}</div>)}
      </Plaque>
    </Page>
  );
}
