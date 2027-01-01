'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { VOTE_CARDS } from '@/lib/content';
import { COUNTS, act, begin, createGame } from '@/lib/engine';
import { PACK_INFO, gameInfo, type Heat, type Mode } from '@/lib/packs';
import { cleanCustom, cleanSettings, options, type CustomCard, type CustomKind, type Settings } from '@/lib/settings';
import { play } from '@/lib/sound';
import { createVote, nextCard } from '@/lib/vote';
import { CardFront, PromptCard, promptText } from './cards';
import { AdultGate, Button, ConfirmButton, Hint, Input, Name, Panel, Remove, Row, Segments, Stepper, Toggle } from './ui';

export const HEATS = [[0, 'Off'], [1, 'Flirty'], [2, 'Flirty + 18+']] as const;
const MILD = PACK_INFO.filter((p) => p.heat === 0);

export function SettingsPanels({ mode, settings, adult, onAdult, onChange }: { mode: Mode; settings: Settings; adult: boolean; onAdult: () => void; onChange: (s: Settings) => void }) {
  const [asking, setAsking] = useState<Heat | null>(null);
  const set = (patch: Partial<Settings>) => onChange(cleanSettings({ ...settings, ...patch }));
  const tod = mode === 'tod';
  return (
    <>
      {asking !== null && <AdultGate onNo={() => setAsking(null)} onYes={() => { onAdult(); set({ heat: asking }); setAsking(null); }} />}
      <Panel title="Cards">
        {tod && <div className="grid gap-0.5 border-b-2 border-black/30 bg-black/30 sm:grid-cols-2">
          {MILD.map((p) => (
            <label key={p.id} className="flex items-center gap-3 bg-coal px-4 py-3 has-checked:bg-coal-up has-checked:shadow-[inset_4px_0_#e08a4b] has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-gold">
              <input type="checkbox" className="size-6 flex-none appearance-none border-2 border-edge bg-well outline-0 checked:bg-[#e08a4b] checked:shadow-[inset_0_0_0_4px_var(--color-well)]"
                checked={settings.packs.includes(p.id)} disabled={settings.packs.length === 1 && settings.packs[0] === p.id}
                onChange={(e) => { play('click'); set({ packs: e.target.checked ? [...settings.packs, p.id] : settings.packs.filter((x) => x !== p.id) }); }} />
              <span className="flex-1"><Name>{p.name}</Name><Hint>{p.blurb}</Hint></span>
              <span className="font-pixel text-[17px] text-dim">{COUNTS[p.id]}</span>
            </label>
          ))}
        </div>}
        <Row stack label="Spicy cards" hint={settings.heat ? 'Skipping a spicy card never costs anything.' : 'Off by default. Adults only.'}>
          <Segments label="Spicy cards" value={settings.heat} options={HEATS} tint={(h) => ['bg-orange', 'bg-flirty', 'bg-adult'][h]!}
            onChange={(heat) => { if (heat > 0 && !adult) setAsking(heat); else set({ heat }); }} />
        </Row>
        {settings.heat > 0 && <Stepper<Settings['mix']> label="How much spice" hint="Share of cards that are spicy." value={settings.mix} options={[['some', 'A pinch'], ['half', 'Half'], ['all', 'Only spicy']]} onChange={(mix) => set({ mix })} />}
        {tod && <Toggle label="Chaos cards" hint="Now and then, a card hits the whole group." value={settings.chaos} onChange={(chaos) => set({ chaos })} />}
      </Panel>
      <div className="lg:hidden"><Preview mode={mode} settings={settings} /></div>
      <Panel title="Rules">
        {tod ? (
          <>
            <Stepper<Settings['place']> label="Where are you?" hint="On a call removes every dare that needs sharing a room." value={settings.place} options={[['room', 'Same room'], ['remote', 'On a call']]} onChange={(place) => set({ place })} />
            <Stepper<Settings['order']> label="Turn order" value={settings.order} options={[['circle', 'In a circle'], ['random', 'Random']]} onChange={(order) => set({ order })} />
            <Stepper<Settings['skips']> label="Skips each" hint="Out of skips? You get a forfeit." value={settings.skips} options={[[0, 'None'], [1, 'One'], [3, 'Three'], [-1, 'Unlimited']]} onChange={(skips) => set({ skips })} />
            <Stepper<Settings['timer']> label="Dare timer" hint="You start it when the dare starts." value={settings.timer} options={[[0, 'Off'], [30, '30 sec'], [60, '60 sec'], [90, '90 sec']]} onChange={(timer) => set({ timer })} />
            <Stepper<Settings['goal']> label="Play to" hint="Truth is 1 point, dare is 2." value={settings.goal} options={[[0, 'Endless'], [10, '10 points'], [20, '20 points'], [30, '30 points']]} onChange={(goal) => set({ goal })} />
            <Toggle label="No hiding" hint="After two truths in a row, you have to take a dare." value={settings.noHiding} onChange={(noHiding) => set({ noHiding })} />
          </>
        ) : (
          <>
            {mode === 'never' && <Stepper<Settings['lives']> label="Lives" hint="Every confession costs one. Out of lives, out of the running." value={settings.lives} options={[[0, 'Off'], [3, '3 lives'], [5, '5 lives'], [10, '10 lives']]} onChange={(lives) => set({ lives })} />}
            <Stepper<Settings['rounds']> label="Cards" hint="How many before the final score." value={settings.rounds} options={[[10, '10 cards'], [20, '20 cards'], [30, '30 cards'], [0, 'Endless']]} onChange={(rounds) => set({ rounds })} />
          </>
        )}
      </Panel>
    </>
  );
}

const EXAMPLES: Record<CustomKind, string> = {
  truth: 'What did {p} do last summer?', dare: 'Let {p} pick your next snack.',
  likely: 'forget their own birthday.', never: 'eaten cereal for dinner.', rather: 'live on a boat',
};
export function CustomCards({ mode, cards, hiddenCount, onAdd, onRemove, onClear }: {
  mode: Mode; cards?: CustomCard[]; hiddenCount?: number; onAdd: (c: CustomCard) => void; onRemove?: (card: CustomCard) => void; onClear?: () => void;
}) {
  const [ask, setAsk] = useState<'truth' | 'dare'>('truth');
  const [text, setText] = useState('');
  const [other, setOther] = useState('');
  const kind: CustomKind = mode === 'tod' ? ask : mode;
  const pair = mode === 'rather';
  const [card] = cleanCustom([{ kind, text: pair ? `${text.replaceAll('|', '/')} | ${other.replaceAll('|', '/')}` : text }]);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!card) return;
    play('click');
    onAdd(card);
    setText('');
    setOther('');
  };
  return (
    <Panel title="Your own cards">
      <form onSubmit={add} className="grid gap-2.5 p-4">
        {mode === 'tod' ? <Segments label="Card type" value={ask} options={[['truth', 'Truth'], ['dare', 'Dare']]} onChange={setAsk} /> : <Name>{gameInfo(mode).lead}</Name>}
        <label htmlFor="custom-text" className="sr-only">{pair ? 'First option' : 'Card text'}</label>
        {pair ? (
          <>
            <Input id="custom-text" maxLength={90} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES.rather} />
            <label htmlFor="custom-other" className="font-pixel text-dim">or</label>
            <Input id="custom-other" maxLength={90} value={other} onChange={(e) => setOther(e.target.value)} placeholder="live in a treehouse" />
          </>
        ) : (
          <textarea id="custom-text" rows={2} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[kind]}
            className="w-full border-2 border-edge bg-well px-3 py-2 text-[17px] shadow-[0_2px_var(--color-lit)]" />
        )}
        <div className="flex items-center justify-between gap-3">
          <Hint>{mode === 'tod' && "{p} turns into a random player's name. "}{hiddenCount !== undefined ? 'Nobody sees your card until it is dealt.' : mode !== 'tod' && 'Inside jokes work best.'}</Hint>
          <Button type="submit" disabled={!card}>Add card</Button>
        </div>
      </form>
      {cards && cards.length > 0 && (
        <ul className="max-h-64 overflow-auto border-t-2 border-black/30">
          {cards.map((c, i) => (
            <li key={`${i}-${c.text}`} className="flex items-center gap-3 border-b-2 border-black/30 py-0.5 pr-1 pl-4 last:border-0">
              {mode === 'tod' && <b className="font-pixel w-11 text-orange-lit capitalize">{c.kind}</b>}<span className="min-w-0 flex-1 break-words">{pair ? options(c.text).join(' or ') : c.text}</span>
              <Remove label="Remove card" onClick={() => onRemove?.(c)} />
            </li>
          ))}
        </ul>
      )}
      {!!hiddenCount && <div className="flex items-center justify-between gap-3 border-t-2 border-black/30 px-4 py-3"><Hint>{hiddenCount} custom {hiddenCount === 1 ? 'card' : 'cards'} in the pile.</Hint>{onClear && <ConfirmButton sure="Really clear?" onConfirm={onClear}>Clear pile</ConfirmButton>}</div>}
    </Panel>
  );
}

const PEOPLE = [{ id: 'a', name: 'You', color: '' }, { id: 'b', name: 'Alex', color: '' }];
function sample(mode: Mode, settings: Settings) {
  if (mode !== 'tod') {
    const game = createVote(mode, { players: PEOPLE, settings });
    nextCard(game);
    const { text, heat } = game.round!.card;
    return <PromptCard compact mode={mode} lead={gameInfo(mode).lead} text={mode === 'rather' ? `${options(text).join(' or ')}?` : promptText(mode, text)} heat={heat} />;
  }
  const game = createGame({ players: PEOPLE, settings: { ...settings, chaos: false, noHiding: false } });
  begin(game);
  act(game, { type: 'choose', kind: 'random' });
  return <CardFront compact kind={game.turn!.kind!} card={game.turn!.card!} />;
}
/** A live sample card, so you see what the settings do before you start. */
export function Preview({ mode, settings }: { mode: Mode; settings: Settings }) {
  const [n, setN] = useState(0);
  const key = JSON.stringify([mode, settings.packs, settings.heat, settings.mix, settings.place, n]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new card only when something that affects it changes
  const card = useMemo(() => sample(mode, settings), [key]);
  const total = mode === 'tod' ? 0 : VOTE_CARDS[mode].slice(0, settings.heat + 1).reduce((sum, l) => sum + l.length, 0);
  return (
    <Panel title="Preview">
      <div key={key} className="bg-well p-3">{card}</div>
      <div className="flex items-center justify-between gap-3 border-t-2 border-edge px-4 py-3"><Hint>{total ? `One of ${total} cards with these settings.` : 'A sample from your settings.'}</Hint><Button onClick={() => setN(n + 1)}>Another</Button></div>
    </Panel>
  );
}
