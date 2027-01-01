// All card text. Truth or Dare lines can start with a marker:
//   @  only dealt when everyone is in the same room
//   #  only dealt when people are playing on a call
// {p} becomes another random player's name.
// Would You Rather lines hold both options, split by " | ".
import * as classic from './cards/classic.ts';
import * as silly from './cards/silly.ts';
import * as deep from './cards/deep.ts';
import * as phone from './cards/phone.ts';
import * as gamer from './cards/gamer.ts';
import * as friends from './cards/friends.ts';
import * as flirty from './cards/flirty.ts';
import * as afterdark from './cards/afterdark.ts';
import * as likely from './cards/likely.ts';
import * as never from './cards/never.ts';
import * as rather from './cards/rather.ts';
import { PACK_INFO, type VoteMode } from './packs.ts';

export { CHAOS, FORFEITS } from './cards/group.ts';

const TEXT: Record<string, { truths: string[]; dares: string[] }> = { classic, silly, deep, phone, gamer, friends, flirty, afterdark };
export const PACKS = PACK_INFO.map((p) => ({ ...p, truths: TEXT[p.id]!.truths, dares: TEXT[p.id]!.dares }));

/** Cards for the voting games, by heat. */
export const VOTE_CARDS: Record<VoteMode, [string[], string[], string[]]> = {
  likely: [likely.clean, likely.flirty, likely.adult],
  never: [never.clean, never.flirty, never.adult],
  rather: [rather.clean, rather.flirty, rather.adult],
};
