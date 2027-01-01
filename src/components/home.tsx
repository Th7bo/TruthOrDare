'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { PACKS } from '@/lib/content';
import { TOTAL, cleanText, type Ask, type Card } from '@/lib/engine';
import { play } from '@/lib/sound';
import { localGame, patchPrefs, prefs, useStore } from '@/lib/store';
import { CardBack, CardFront } from './cards';
import { Bar, Button, Input, Page, Panel, Plaque, Title, useToast } from './ui';

// Teaser cards: harmless ones without a name or place marker.
const TEASERS: Record<Ask, Card[]> = { truth: [], dare: [] };
for (const p of PACKS.filter((p) => p.id === 'classic' || p.id === 'silly')) {
  for (const [kind, lines] of [['truth', p.truths], ['dare', p.dares]] as const) {
    for (const text of lines) if (!/^[@#]|\{p\}/.test(text) && text.length < 75) TEASERS[kind].push({ id: text, text, pack: p.id, heat: 0 });
  }
}

function Teaser({ kind, tilt }: { kind: Ask; tilt: string }) {
  const [card, setCard] = useState<Card | null>(null);
  const draw = () => { play('deal'); setCard(TEASERS[kind][Math.floor(Math.random() * TEASERS[kind].length)]!); };
  return (
    <div className={`${tilt} grid transition-transform duration-200 ease-[steps(4)] hover:rotate-0`}>
      {card
        ? <button type="button" onClick={draw} className="grid text-left *:min-h-[clamp(210px,38dvh,320px)]" aria-label={`${card.text} Tap for another.`}><CardFront key={card.id} compact kind={kind} card={card} /></button>
        : <CardBack kind={kind} onClick={draw} />}
    </div>
  );
}

export function Home() {
  const router = useRouter();
  const ongoing = useStore(localGame)?.turn;
  const { name } = useStore(prefs);
  const [code, setCode] = useState('');
  const [toastView, toast] = useToast();

  const ready = () => {
    if (cleanText(name, 14)) return true;
    toast('Enter your name first.');
    document.getElementById('my-name')?.focus();
    return false;
  };
  const join = (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 4) return toast('Room codes are 4 letters.');
    if (ready()) router.push(`/r/${code}?join`);
  };
  return (
    <Page>
      {toastView}
      <Bar />
      <section className="grid items-center gap-7 pt-2 pb-3 md:grid-cols-2 md:gap-10 md:py-8">
        <div className="grid gap-5 max-md:text-center">
          <Title className="text-[clamp(56px,16vw,104px)] !leading-[.95]">Truth or dare</Title>
          <p className="text-lg/7 text-[#cfccc6]">{TOTAL} cards, your own rules, and a spicy mode for when the kids are gone. Tap a card to try one.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 px-1"><Teaser kind="truth" tilt="-rotate-3" /><Teaser kind="dare" tilt="rotate-3" /></div>
      </section>
      <div className="grid items-stretch gap-5 md:grid-cols-2">
        <Panel title="Online room">
          <form onSubmit={join} className="grid gap-4 p-4">
            <label className="font-pixel grid gap-1.5 text-[17px]/5">Your name<Input id="my-name" maxLength={14} autoComplete="nickname" value={name} onChange={(e) => patchPrefs({ name: e.target.value })} /></label>
            <Button tone="orange" className="min-h-14 text-xl" onClick={() => { if (ready()) router.push('/r/new'); }}>Create a room</Button>
            <div className="flex items-end gap-2.5 border-t-2 border-black/30 pt-4">
              <label className="font-pixel grid min-w-0 flex-1 gap-1.5 text-[17px]/5">Got a code?<Input id="room-code" maxLength={4} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} className="text-2xl! tracking-[.2em]" /></label>
              <Button type="submit" disabled={code.length !== 4}>Join</Button>
            </div>
          </form>
        </Panel>
        <Panel title="One phone" className="flex flex-col">
          <div className="grid flex-1 content-between gap-4 p-4"><p>Put in everyone&apos;s names and pass it around. Your game is saved on this phone, so closing the tab won&apos;t lose it.</p>
            <Button tone="orange" className="min-h-14 text-xl" onClick={() => router.push('/play')}>{ongoing ? 'Continue your game' : 'Pass the phone'}</Button></div>
        </Panel>
      </div>
      <Plaque className="grid gap-4 px-4 pt-4 pb-5 text-center md:grid-cols-3">
        {[['No repeats', 'Until you run out of cards'], ['Add your own', 'Inside jokes welcome'], ['Spicy is optional', '18+, and off until you ask']].map(([head, text]) => <div key={head}><b className="font-pixel ink-shadow block text-[22px]/7 text-[#fbe9b0]">{head}</b>{text}</div>)}
      </Plaque>
    </Page>
  );
}
