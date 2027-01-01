'use client';
import { GAMES, type Mode } from '@/lib/packs';
import { play } from '@/lib/sound';
import { GAME_SKIN, GameGlyph } from './cards';

/** The four games as cards. The chosen one is lifted and outlined. */
export function GamePicker({ value, onChange, counts, small }: { value: Mode; onChange: (m: Mode) => void; counts?: Record<Mode, number>; small?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Game" className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${small ? 'p-3' : 'md:gap-5'}`}>
      {GAMES.map((g) => {
        const on = g.id === value;
        return (
          <label key={g.id} className={`notch grid p-1 transition-transform duration-150 ease-[steps(3)] has-focus-visible:bg-white ${on ? `bg-gold ${small ? '' : '-translate-y-1.5'}` : 'hover:-translate-y-1'}`}>
            <input type="radio" name={small ? 'room-game' : 'game'} className="sr-only" checked={on} onChange={() => { play('click'); onChange(g.id); }} />
            <span className={`notch bevel grid cursor-pointer content-center justify-items-center gap-3 px-2 text-center ${small ? 'min-h-32 py-4' : 'min-h-44 py-5 md:min-h-64'} ${GAME_SKIN[g.id]}`}>
              <GameGlyph mode={g.id} className={small ? 'h-12' : 'h-18 md:h-26'} />
              <b className={`font-pixel ink-shadow text-white ${small ? 'text-lg/5' : 'text-[clamp(21px,5.4vw,27px)]/[1.05]'}`}>{g.name}</b>
              {counts && <span className="font-pixel text-base/4 text-white/90">{counts[g.id].toLocaleString('en')} cards</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
