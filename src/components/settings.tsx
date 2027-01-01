'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { PACKS, type Heat } from '@/lib/content';
import { COUNTS, act, begin, cleanCustom, cleanSettings, createGame, type Ask, type CustomCard, type Settings } from '@/lib/engine';
import { play } from '@/lib/sound';
import { CardFront } from './cards';
import { AdultGate, Button, Hint, Name, Panel, Remove, Row, Segments, Stepper, Toggle } from './ui';

export const HEATS = [[0, 'Off'], [1, 'Flirty'], [2, 'Flirty + 18+']] as const;
const MILD = PACKS.filter((p) => p.heat === 0);

export function SettingsPanels({ settings, adult, onAdult, onChange }: { settings: Settings; adult: boolean; onAdult: () => void; onChange: (s: Settings) => void }) {
  const [asking, setAsking] = useState<Heat | null>(null);
  const set = (patch: Partial<Settings>) => onChange(cleanSettings({ ...settings, ...patch }));
  return (
    <>
      {asking !== null && <AdultGate onNo={() => setAsking(null)} onYes={() => { onAdult(); set({ heat: asking }); setAsking(null); }} />}
      <Panel title="Cards">
        <div className="grid gap-0.5 border-b-2 border-black/30 bg-black/30 sm:grid-cols-2">
          {MILD.map((p) => (
            <label key={p.id} className="flex items-center gap-3 bg-coal px-4 py-3 has-checked:bg-coal-up has-checked:shadow-[inset_4px_0_#e08a4b] has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-gold">
              <input type="checkbox" className="size-6 flex-none appearance-none border-2 border-edge bg-well outline-0 checked:bg-[#e08a4b] checked:shadow-[inset_0_0_0_4px_var(--color-well)]"
                checked={settings.packs.includes(p.id)} disabled={settings.packs.length === 1 && settings.packs[0] === p.id}
                onChange={(e) => { play('click'); set({ packs: e.target.checked ? [...settings.packs, p.id] : settings.packs.filter((x) => x !== p.id) }); }} />
              <span className="flex-1"><Name>{p.name}</Name><Hint>{p.blurb}</Hint></span>
              <span className="font-pixel text-[17px] text-dim">{COUNTS[p.id]}</span>
            </label>
          ))}
        </div>
        <Row stack label="Spicy cards" hint={settings.heat ? 'Skipping a spicy card never costs anything.' : 'Off by default. Adults only.'}>
          <Segments label="Spicy cards" value={settings.heat} options={HEATS} tint={(h) => ['bg-orange', 'bg-flirty', 'bg-adult'][h]!}
            onChange={(heat) => { if (heat > 0 && !adult) setAsking(heat); else set({ heat }); }} />
        </Row>
        {settings.heat > 0 && <Stepper<Settings['mix']> label="How much spice" hint="Share of cards that are spicy." value={settings.mix} options={[['some', 'A pinch'], ['half', 'Half'], ['all', 'Only spicy']]} onChange={(mix) => set({ mix })} />}
        <Toggle label="Chaos cards" hint="Now and then, a card hits the whole group." value={settings.chaos} onChange={(chaos) => set({ chaos })} />
      </Panel>
      <Panel title="Rules">
        <Stepper<Settings['place']> label="Where are you?" hint="On a call removes every dare that needs sharing a room." value={settings.place} options={[['room', 'Same room'], ['remote', 'On a call']]} onChange={(place) => set({ place })} />
        <Stepper<Settings['order']> label="Turn order" value={settings.order} options={[['circle', 'In a circle'], ['random', 'Random']]} onChange={(order) => set({ order })} />
        <Stepper<Settings['skips']> label="Skips each" hint="Out of skips? You get a forfeit." value={settings.skips} options={[[0, 'None'], [1, 'One'], [3, 'Three'], [-1, 'Unlimited']]} onChange={(skips) => set({ skips })} />
        <Stepper<Settings['timer']> label="Dare timer" hint="You start it when the dare starts." value={settings.timer} options={[[0, 'Off'], [30, '30 sec'], [60, '60 sec'], [90, '90 sec']]} onChange={(timer) => set({ timer })} />
        <Stepper<Settings['goal']> label="Play to" hint="Truth is 1 point, dare is 2." value={settings.goal} options={[[0, 'Endless'], [10, '10 points'], [20, '20 points'], [30, '30 points']]} onChange={(goal) => set({ goal })} />
        <Toggle label="No hiding" hint="After two truths in a row, you have to take a dare." value={settings.noHiding} onChange={(noHiding) => set({ noHiding })} />
      </Panel>
    </>
  );
}

export function CustomCards({ cards, hiddenCount, onAdd, onRemove, onClear }: {
  cards?: CustomCard[]; hiddenCount?: number; onAdd: (c: CustomCard) => void; onRemove?: (i: number) => void; onClear?: () => void;
}) {
  const [kind, setKind] = useState<Ask>('truth');
  const [text, setText] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const [card] = cleanCustom([{ kind, text }]);
    if (!card) return;
    play('click');
    onAdd(card);
    setText('');
  };
  return (
    <Panel title="Your own cards">
      <form onSubmit={add} className="grid gap-2.5 p-4">
        <Segments label="Card type" value={kind} options={[['truth', 'Truth'], ['dare', 'Dare']]} onChange={setKind} />
        <label htmlFor="custom-text" className="sr-only">Card text</label>
        <textarea id="custom-text" rows={2} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === 'truth' ? 'What did {p} do last summer?' : 'Let {p} pick your next snack.'}
          className="w-full border-2 border-edge bg-well px-3 py-2 text-[17px] shadow-[0_2px_var(--color-lit)]" />
        <div className="flex items-center justify-between gap-3">
          <Hint>{'{p}'} turns into a random player&apos;s name.{hiddenCount !== undefined && ' Nobody sees your card until it is dealt.'}</Hint>
          <Button type="submit" className="flex-none" disabled={text.trim().length < 3}>Add card</Button>
        </div>
      </form>
      {cards && cards.length > 0 && (
        <ul className="max-h-64 overflow-auto border-t-2 border-black/30">
          {cards.map((c, i) => (
            <li key={`${i}-${c.text}`} className="flex items-center gap-3 border-b-2 border-black/30 py-0.5 pr-1 pl-4 last:border-0">
              <b className="font-pixel w-11 text-orange-lit capitalize">{c.kind}</b><span className="min-w-0 flex-1 break-words">{c.text}</span>
              <Remove label="Remove card" onClick={() => onRemove?.(i)} />
            </li>
          ))}
        </ul>
      )}
      {!!hiddenCount && <div className="flex items-center justify-between gap-3 border-t-2 border-black/30 px-4 py-3"><Hint>{hiddenCount} custom {hiddenCount === 1 ? 'card' : 'cards'} in the pile.</Hint>{onClear && <Button onClick={onClear}>Clear pile</Button>}</div>}
    </Panel>
  );
}

function sample(settings: Settings) {
  const game = createGame({ players: [{ id: 'a', name: 'You', color: '' }, { id: 'b', name: 'Alex', color: '' }], settings: { ...settings, chaos: false, noHiding: false } });
  begin(game);
  act(game, { type: 'choose', kind: 'random' });
  return game.turn!;
}
/** A live sample card, so you see what the settings do before you start. */
export function Preview({ settings }: { settings: Settings }) {
  const [n, setN] = useState(0);
  const key = JSON.stringify([settings.packs, settings.heat, settings.mix, settings.place, n]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new card only when something that affects it changes
  const turn = useMemo(() => sample(settings), [key]);
  return (
    <Panel title="Preview">
      <div className="bg-well p-3"><CardFront key={key} compact kind={turn.kind!} card={turn.card!} /></div>
      <div className="flex items-center justify-between gap-3 border-t-2 border-edge px-4 py-3"><Hint>A sample from your settings.</Hint><Button onClick={() => setN(n + 1)}>Another</Button></div>
    </Panel>
  );
}
