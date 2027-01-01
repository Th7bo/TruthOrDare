// Settings, limits and input cleaning shared by every game.
import { PACK_INFO, type Heat, type Mode } from './packs.ts';

export const MAX_PLAYERS = 16;
export const MAX_CUSTOM = 100;
/** How many dealt cards to remember, comfortably more than exist. */
export const MAX_SEEN = 8000;
export const COLORS = ['#e5484d', '#4f7fe0', '#f2a33a', '#4fae5b', '#b06ad9', '#35b5b0', '#e77fb0', '#c9b458'];

export interface Settings {
  packs: string[];
  /** 0 off, 1 flirty, 2 flirty + 18+ */
  heat: Heat;
  /** How much of the deck is spicy once heat > 0 */
  mix: 'some' | 'half' | 'all';
  place: 'room' | 'remote';
  order: 'circle' | 'random';
  /** -1 is unlimited */
  skips: 0 | 1 | 3 | -1;
  /** Seconds for dares, 0 is off */
  timer: 0 | 30 | 60 | 90;
  /** Points to win, 0 is endless */
  goal: 0 | 10 | 20 | 30;
  chaos: boolean;
  /** Never Have I Ever: confessions before you are out, 0 is off */
  lives: 0 | 3 | 5 | 10;
  /** Cards per voting game, 0 is endless */
  rounds: 0 | 10 | 20 | 30;
  /** Two truths in a row, then it has to be a dare */
  noHiding: boolean;
}
export interface Seat { id: string; name: string; color: string }

const MILD = PACK_INFO.filter((p) => p.heat === 0).map((p) => p.id);
export const DEFAULTS: Settings = {
  packs: MILD, heat: 0, mix: 'half', place: 'room', order: 'circle', skips: 3, timer: 60, goal: 0, chaos: true, lives: 5, rounds: 20, noHiding: true,
};
const CHOICES: { [K in Exclude<keyof Settings, 'packs'>]: readonly Settings[K][] } = {
  heat: [0, 1, 2], mix: ['some', 'half', 'all'], place: ['room', 'remote'], order: ['circle', 'random'],
  skips: [0, 1, 3, -1], timer: [0, 30, 60, 90], goal: [0, 10, 20, 30], chaos: [true, false], lives: [0, 3, 5, 10], rounds: [0, 10, 20, 30], noHiding: [true, false],
};
/** Chance that a card is spicy once spicy cards are on. */
export const MIX = { some: 0.25, half: 0.5, all: 1 };

export class RuleError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Accepts anything (network input, old localStorage) and returns valid settings. */
export function cleanSettings(raw: unknown): Settings {
  const src = isRecord(raw) ? raw : {};
  const one = <K extends keyof typeof CHOICES>(key: K): Settings[K] =>
    (CHOICES[key] as readonly Settings[K][]).find((v) => v === src[key]) ?? DEFAULTS[key];
  const { packs: wanted } = src;
  const packs = Array.isArray(wanted) ? MILD.filter((id) => wanted.includes(id)) : MILD;
  return {
    packs: packs.length ? packs : MILD,
    heat: one('heat'), mix: one('mix'), place: one('place'), order: one('order'), skips: one('skips'),
    timer: one('timer'), goal: one('goal'), lives: one('lives'), rounds: one('rounds'), chaos: one('chaos'), noHiding: one('noHiding'),
  };
}

export const cleanText = (s: unknown, max: number) =>
  (typeof s === 'string' ? s : '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const KINDS = ['truth', 'dare', 'likely', 'never', 'rather'] as const;
export type CustomKind = (typeof KINDS)[number];
export interface CustomCard { kind: CustomKind; text: string }
/** Both options of a Would You Rather card. */
export const options = (text: string): [string, string] => {
  const [a = '', b = ''] = text.split('|');
  return [a.trim(), b.trim()];
};
export function cleanCustom(list: unknown): CustomCard[] {
  if (!Array.isArray(list)) return [];
  return list
    .flatMap((c: unknown): CustomCard[] => {
      const kind = isRecord(c) && KINDS.find((k) => k === c.kind);
      return kind ? [{ kind, text: cleanText(c.text, 200) }] : [];
    })
    .filter((c) => c.text.length >= 3 && (c.kind !== 'rather' || options(c.text).every(Boolean)))
    .slice(0, MAX_CUSTOM);
}
export const customFor = (mode: Mode, cards: CustomCard[]) =>
  cards.filter((c) => (mode === 'tod' ? c.kind === 'truth' || c.kind === 'dare' : c.kind === mode));
