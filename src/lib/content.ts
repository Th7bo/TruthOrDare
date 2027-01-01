// The packs. Card text lives in ./cards, one card per line. Markers at the start of a line:
//   @  only dealt when everyone is in the same room
//   #  only dealt when people are playing on a call
// {p} becomes another random player's name.
import * as classic from './cards/classic.ts';
import * as silly from './cards/silly.ts';
import * as deep from './cards/deep.ts';
import * as phone from './cards/phone.ts';
import * as gamer from './cards/gamer.ts';
import * as friends from './cards/friends.ts';
import * as flirty from './cards/flirty.ts';
import * as afterdark from './cards/afterdark.ts';

export { CHAOS, FORFEITS } from './cards/group.ts';

/** 0 is for everyone, 1 is flirty, 2 is 18+. Heat 1 and 2 need an 18+ confirmation. */
export type Heat = 0 | 1 | 2;
export interface Pack {
  id: string;
  name: string;
  blurb: string;
  heat: Heat;
  truths: string[];
  dares: string[];
}

export const PACKS: Pack[] = [
  { id: 'classic', name: 'Classic', blurb: 'The ones everybody expects', heat: 0, ...classic },
  { id: 'silly', name: 'Silly', blurb: 'Zero dignity required', heat: 0, ...silly },
  { id: 'deep', name: 'Deep', blurb: 'For the 2 a.m. part of the night', heat: 0, ...deep },
  { id: 'phone', name: 'Phone check', blurb: 'Screens out, secrets too', heat: 0, ...phone },
  { id: 'gamer', name: 'Gamer', blurb: 'Rage quits and regrets', heat: 0, ...gamer },
  { id: 'friends', name: 'Call-outs', blurb: 'About the people right here', heat: 0, ...friends },
  { id: 'flirty', name: 'Flirty', blurb: 'Crushes, kisses and confessions', heat: 1, ...flirty },
  { id: 'afterdark', name: 'After dark', blurb: 'Frank questions, adults only', heat: 2, ...afterdark },
];
