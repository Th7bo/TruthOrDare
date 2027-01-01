'use client';
// Pieces every game screen uses.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { SHOUTS, type Shout } from '@/lib/protocol';
import { Button, ConfirmButton, Dialog, Face, Input, Name, Remove, Title } from './ui';

export interface LiveShout { key: number; text: Shout; name: string; color: string; x: number; y: number }

export function useWakeLock() {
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

export const Shouts = ({ shouts }: { shouts: LiveShout[] }) => shouts.map((s) => (
  <div key={s.key} style={{ left: `${s.x}%`, top: `${s.y}%` }} className="animate-shout pointer-events-none absolute z-2 grid justify-items-center">
    <Title as="p" className="text-4xl">{s.text}</Title><span style={{ background: s.color }} className="mt-2 px-1.5 text-sm font-extrabold text-night">{s.name}</span>
  </div>
));
export const ShoutBar = ({ onShout }: { onShout: (s: Shout) => void }) => (
  <div role="group" aria-label="Shout" className="flex gap-2">
    {SHOUTS.map((s) => <button key={s} type="button" onClick={() => onShout(s)} className="font-pixel min-h-11 flex-1 border-2 border-lit bg-well text-[17px] font-bold text-gold active:scale-95">{s}</button>)}
  </div>
);

export interface Chip { id: string; name: string; color: string; away: boolean }
export const Chips = <T extends Chip>({ players, active, badge }: { players: T[]; active?: (p: T) => boolean; badge: (p: T) => ReactNode }) => (
  <ul className="flex flex-wrap gap-1.5">
    {players.map((p) => (
      <li key={p.id} aria-current={active?.(p) || undefined} className="font-pixel flex items-center gap-2 border-2 border-edge bg-coal py-1 pr-2.5 pl-1 aria-current:bg-[#3a3b41] aria-current:shadow-[inset_0_-3px_#e08a4b]">
        <Face color={p.color} off={p.away} /><span>{p.name}</span><b className="text-lg/none text-gold">{badge(p)}</b>
      </li>
    ))}
  </ul>
);

/** In-game menu: who is playing, and the ways out. */
export function GameMenu({ players, onAdd, onRemove, onEnd, onLeave, onShare, me }: {
  players: Chip[]; me?: string; onAdd?: (name: string) => void; onRemove?: (id: string) => void; onEnd?: () => void; onLeave?: () => void; onShare?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  return (
    <>
      <Button className="min-h-11! px-3! text-base/4!" onClick={() => setOpen(true)}>Menu</Button>
      {open && (
        <Dialog label="Menu" onClose={() => setOpen(false)}>
          <Title as="h2" className="text-4xl">Menu</Title>
          <ul className="max-h-[38dvh] overflow-auto border-2 border-edge bg-well">
            {players.map((p) => (
              <li key={p.id} className="flex min-h-12 items-center gap-2.5 pl-2.5"><Face color={p.color} off={p.away} /><Name className="min-w-0 flex-1 truncate">{p.name}{p.id === me && ' (you)'}</Name>
                {onRemove && p.id !== me && players.length > 2 && <Remove label={`Remove ${p.name}`} onClick={() => onRemove(p.id)} />}</li>
            ))}
          </ul>
          {onAdd && (
            <form className="flex gap-2.5" onSubmit={(e: FormEvent) => { e.preventDefault(); onAdd(name); setName(''); }}>
              <label htmlFor="late-name" className="sr-only">New player</label><Input id="late-name" maxLength={14} autoComplete="off" placeholder="Someone joined late?" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" disabled={!name.trim()}>Add</Button>
            </form>
          )}
          {onShare && <Button onClick={onShare}>Invite someone</Button>}
          <div className="flex flex-wrap gap-2.5 *:flex-[1_1_140px]">
            {onEnd && <ConfirmButton sure="Really end it?" onConfirm={() => { setOpen(false); onEnd(); }}>End game</ConfirmButton>}
            {onLeave && <ConfirmButton sure="Lose your score?" onConfirm={onLeave}>Leave room</ConfirmButton>}
          </div>
          <Button tone="orange" onClick={() => setOpen(false)}>Keep playing</Button>
        </Dialog>
      )}
    </>
  );
}
