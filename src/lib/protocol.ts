// Messages between the browser and the room server.
import type { AnyAction, AnyView } from './games.ts';
import type { Mode } from './packs.ts';
import type { CustomCard, Settings } from './settings.ts';

export const SHOUTS = ['HA!', 'WOW', 'YIKES', 'BOO'] as const;
export type Shout = (typeof SHOUTS)[number];

export type Hello =
  | { type: 'create'; mode: Mode; name: string; adult: boolean; settings: Settings; custom: CustomCard[]; seen: string[] }
  | { type: 'join'; code: string; name: string; adult: boolean }
  | { type: 'join'; code: string; token: string };

export type ClientMsg =
  | { type: 'adult' | 'start' | 'lobby' | 'leave' | 'clearCustom' }
  | { type: 'mode'; mode: Mode }
  | { type: 'settings'; settings: Settings }
  | { type: 'custom'; card: CustomCard }
  | { type: 'act'; action: AnyAction }
  | { type: 'shout'; text: Shout }
  | { type: 'kick'; id: string };

export interface RoomView {
  type: 'room';
  now: number;
  code: string;
  you: string;
  hostId: string;
  mode: Mode;
  settings: Settings;
  customCount: number;
  game: AnyView | null;
  players: { id: string; name: string; color: string; adult: boolean; online: boolean }[];
}
export type ServerMsg =
  | RoomView
  | { type: 'seat'; code: string; token: string }
  | { type: 'shout'; text: Shout; name: string; color: string }
  | { type: 'error'; code: string | null; message: string };
