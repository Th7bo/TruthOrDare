'use client';
import type { CSSProperties, ReactNode } from 'react';
import type { Ask, Card, Kind } from '@/lib/engine';
import { PACK_INFO, type Heat, type Mode } from '@/lib/packs';

export const PACK_NAMES: Record<string, string> = {
  ...Object.fromEntries(PACK_INFO.map((p) => [p.id, p.name])), custom: 'Your card', chaos: 'Chaos', forfeit: 'Forfeit',
};
const SKIN: Record<Kind, string> = {
  truth: 'bg-[#3b62b8] [--hi:#7fa0e6] [--lo:#213a75]',
  dare: 'bg-red [--hi:var(--color-red-lit)] [--lo:var(--color-red-low)]',
  chaos: 'bg-[#a3571f] [--hi:#eba65d] [--lo:#653110]',
  forfeit: 'bg-[#55504d] [--hi:#918b86] [--lo:#2c2927]',
};
// Pixel glyphs on a 7 x 9 grid
const GLYPH: Record<Ask, string> = {
  truth: 'M1 0h5v1H1zM0 1h2v2H0zM5 1h2v3H5zM4 4h2v1H4zM3 5h2v1H3zM3 7h2v2H3z',
  dare: 'M2 0h3v4H2zM2 4h3v2H2zM2 7h3v2H2z',
};

export const GAME_SKIN: Record<Mode, string> = {
  tod: SKIN.truth,
  likely: SKIN.chaos,
  never: 'bg-[#1c716f] [--hi:#56b9b3] [--lo:#0d3f42]',
  rather: 'bg-[#84396b] [--hi:#cf83b6] [--lo:#4a1a3c]',
};
const GAME_GLYPH: Record<Mode, { box: string; path: string }> = {
  tod: { box: '-1 -1 13 11', path: `${GLYPH.truth}M8 0h3v6H8zM8 7h3v2H8z` },
  likely: { box: '-1 -1 13 11', path: 'M0 1h1v1h1v1h1v1h1V3h1V1h1v2h1v1h1V3h1V2h1V1h1v6H0zM0 8h11v1H0z' }, // crown
  never: { box: '-2 -1 13 11', path: 'M3 0h1v4h1V0h1v4h1V1h1v7H7v1H2V8H1V7H0V4h1v1h1V1h1z' }, // raised hand
  rather: { box: '-1 -1 13 11', path: 'M3 1h1v2h3V1h1v1h1v1h1v1h1v1h-1v1H9v1H8v1H7V6H4v2H3V7H2V6H1V5H0V4h1V3h1V2h1z' }, // left or right
};
export function GameGlyph({ mode, className }: { mode: Mode; className?: string }) {
  const { box, path } = GAME_GLYPH[mode];
  return (
    <svg viewBox={box} className={className} shapeRendering="crispEdges" aria-hidden="true">
      <path d={path} fill="#131325" stroke="#131325" strokeWidth="1.1" /><path d={path} fill="#131325" transform="translate(0 .6)" /><path d={path} fill="#ffd95e" />
    </svg>
  );
}

const BITS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const reach = 120 + (i % 3) * 55;
  return { '--x': `${Math.round(Math.cos(angle) * reach)}px`, '--y': `${Math.round(Math.sin(angle) * reach * 0.7)}px`, background: ['#ffd95e', '#f57c1f', '#f6ecd6'][i % 3] } as CSSProperties;
});
export const Burst = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-1 grid place-items-center">
    {BITS.map((style, i) => <i key={i} style={style} className="animate-bit col-start-1 row-start-1 size-2.5 motion-reduce:hidden" />)}
  </div>
);

/** Face-down card. Tapping it is how you choose. */
export function CardBack({ kind, note, disabled, onClick, className = '' }: { kind: Ask; note?: string; disabled?: boolean; onClick?: () => void; className?: string }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`notch bevel group grid min-h-[clamp(210px,38dvh,320px)] content-center justify-items-center gap-4 px-2 py-5 [--inset:10px] enabled:hover:brightness-110 enabled:active:translate-y-1 disabled:opacity-65 disabled:grayscale ${SKIN[kind]} ${className}`}>
      <svg viewBox="-1 -1 9 11" className="h-[clamp(84px,16dvh,130px)] transition-transform duration-200 ease-[steps(4)] group-enabled:group-hover:-translate-y-2" shapeRendering="crispEdges" aria-hidden="true">
        <path d={GLYPH[kind]} fill="none" stroke="#131325" strokeWidth="1.1" /><path d={GLYPH[kind]} fill="#131325" transform="translate(0 .6)" /><path d={GLYPH[kind]} fill="#ffd95e" />
      </svg>
      <span className="font-pixel ink-shadow text-4xl/none font-bold text-white uppercase">{kind}</span>
      {note && <span className="font-pixel text-center text-base/5 text-white">{note}</span>}
    </button>
  );
}

const Tag = ({ heat, children }: { heat: Heat; children: ReactNode }) => (
  <em className={`ml-auto px-2 pt-0.5 pb-1 whitespace-nowrap not-italic ${heat === 2 ? 'bg-adult' : heat ? 'bg-[#ffc4d9] text-[#3d0a1e]' : 'bg-black/30'}`}>{children}</em>
);
const textSize = (text: string, compact?: boolean) =>
  compact ? 'text-[21px]/7' : text.length > 110 ? 'text-[clamp(22px,5.4vw,29px)]/[1.25]' : 'text-[clamp(26px,6.6vw,36px)]/[1.2]';

export function CardFront({ kind, card, who, children, compact }: { kind: Kind; card: Card; who?: string; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={`notch bevel animate-deal grid content-between gap-5 px-5 pt-5 pb-6 ${compact ? 'min-h-[180px]' : 'min-h-[clamp(240px,42dvh,360px)]'} ${SKIN[kind]}`}>
      <div className="font-pixel flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[17px]/6 text-white">
        <b className="ink-shadow text-2xl/7 text-gold uppercase">{kind === 'chaos' ? 'Everyone' : kind}</b>{who && <span>{who}</span>}<Tag heat={card.heat}>{PACK_NAMES[card.pack]}</Tag>
      </div>
      <p className={`font-extrabold break-words text-pretty text-white ${textSize(card.text, compact)}`}>{card.text}</p>
      <div>{children}</div>
    </div>
  );
}

/** Most Likely To is a question, but its cards are stored as plain sentences for the final recap. */
export const promptText = (mode: Mode, text: string) => (mode === 'likely' ? text.replace(/\.?("?)$/, '$1?') : text);
/** The card of a voting game. `text` is left out when the options are shown as buttons. */
export function PromptCard({ mode, lead, text, heat, custom, count, compact }: { mode: Mode; lead: string; text?: string; heat: Heat; custom?: boolean; count?: string; compact?: boolean }) {
  return (
    <div className={`notch bevel animate-deal grid content-start gap-3 px-5 pt-5 pb-7 ${text && !compact ? 'min-h-[clamp(190px,30dvh,280px)]' : ''} ${GAME_SKIN[mode]}`}>
      <div className="font-pixel flex items-baseline gap-3 text-[17px]/6 text-white">{count && <span>{count}</span>}<Tag heat={heat}>{custom ? 'Your card' : ['Clean', 'Flirty', 'After dark'][heat]}</Tag></div>
      <p className={`font-pixel ink-shadow text-gold ${compact ? 'text-xl/6' : 'text-[clamp(22px,5.6vw,28px)]/[1.15]'}`}>{lead}</p>
      {text && <p className={`font-extrabold break-words text-pretty text-white ${textSize(text, compact)}`}>{text}</p>}
    </div>
  );
}
