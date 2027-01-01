// Names of games and packs, without any card text, so light pages stay light.

/** 0 is for everyone, 1 is flirty, 2 is 18+. Heat 1 and 2 need an 18+ confirmation. */
export type Heat = 0 | 1 | 2;

export type VoteMode = 'likely' | 'never' | 'rather';
export type Mode = 'tod' | VoteMode;
export const GAMES: { id: Mode; name: string; lead: string; how: string }[] = [
  { id: 'tod', name: 'Truth or Dare', lead: '', how: 'Take turns. Answer honestly or do the dare. Dares are worth double.' },
  { id: 'likely', name: 'Most Likely To', lead: 'Who is most likely to...', how: 'Everyone votes for the player it fits best. The one with the most votes owns it.' },
  { id: 'never', name: 'Never Have I Ever', lead: 'Never have I ever...', how: 'Everyone admits it or denies it. Each confession costs a life, and the last one standing wins.' },
  { id: 'rather', name: 'Would You Rather', lead: 'Would you rather...', how: 'Everyone picks a side at the same time. Being the odd one out earns points.' },
];
export const isMode = (v: unknown): v is Mode => GAMES.some((g) => g.id === v);
export const gameInfo = (mode: Mode) => GAMES.find((g) => g.id === mode)!;

/** Truth or Dare packs */
export const PACK_INFO: { id: string; name: string; blurb: string; heat: Heat }[] = [
  { id: 'classic', name: 'Classic', blurb: 'The ones everybody expects', heat: 0 },
  { id: 'silly', name: 'Silly', blurb: 'Zero dignity required', heat: 0 },
  { id: 'deep', name: 'Deep', blurb: 'For the 2 a.m. part of the night', heat: 0 },
  { id: 'phone', name: 'Phone check', blurb: 'Screens out, secrets too', heat: 0 },
  { id: 'gamer', name: 'Gamer', blurb: 'Rage quits and regrets', heat: 0 },
  { id: 'friends', name: 'Call-outs', blurb: 'About the people right here', heat: 0 },
  { id: 'flirty', name: 'Flirty', blurb: 'Crushes, kisses and confessions', heat: 1 },
  { id: 'afterdark', name: 'After dark', blurb: 'Frank questions, adults only', heat: 2 },
];
