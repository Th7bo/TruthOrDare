'use client';
// Small localStorage-backed stores, safe to use in server-rendered components.
import { useSyncExternalStore } from 'react';
import type { AnyGame } from './games.ts';
import { isMode, type Mode } from './packs.ts';
import { DEFAULTS, MAX_SEEN, cleanCustom, cleanSettings, cleanText, type CustomCard, type Settings } from './settings.ts';

export interface Store<T> {
  get(): T;
  set(next: T | ((now: T) => T)): void;
  subscribe(fn: () => void): () => void;
  initial: T;
}

function stored<T>(key: string, initial: T, clean: (raw: unknown) => T): Store<T> {
  let value = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  return {
    initial,
    get() {
      if (!loaded && typeof window !== 'undefined') {
        loaded = true;
        try {
          const raw = localStorage.getItem(key);
          if (raw) value = clean(JSON.parse(raw));
        } catch { /* blocked or damaged storage: keep the default */ }
      }
      return value;
    },
    set(next) {
      value = typeof next === 'function' ? (next as (now: T) => T)(this.get()) : next;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full */ }
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const useStore = <T,>(store: Store<T>): T => useSyncExternalStore(store.subscribe, () => store.get(), () => store.initial);
const never = () => () => {};
/** False on the server and during hydration, true afterwards. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);

export interface Prefs { mode: Mode; name: string; adult: boolean; settings: Settings; custom: CustomCard[] }
const obj = (raw: unknown) => (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
const strings = (raw: unknown) => (Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string') : []);

export const prefs = stored<Prefs>('tod.prefs', { mode: 'tod', name: '', adult: false, settings: DEFAULTS, custom: [] }, (raw) => {
  const p = obj(raw);
  return { mode: isMode(p.mode) ? p.mode : 'tod', name: cleanText(p.name, 14), adult: p.adult === true, settings: cleanSettings(p.settings), custom: cleanCustom(p.custom) };
});
export const patchPrefs = (patch: Partial<Prefs>) => prefs.set((p) => ({ ...p, ...patch }));

export const names = stored<string[]>('tod.names', [], strings);
export const seen = stored<string[]>('tod.seen', [], strings);
export const markSeen = (id: string) => {
  if (!id.startsWith('custom')) seen.set((all) => [...all.filter((s) => s !== id), id].slice(-MAX_SEEN));
};
export const muted = stored<boolean>('tod.muted', false, (raw) => raw === true);
export const localGame = stored<AnyGame | null>('tod.game', null, (raw) => {
  const g = raw as AnyGame | null;
  return isMode(g?.mode) && Array.isArray(g.players) ? g : null;
});
export const seat = stored<{ code: string; token: string } | null>('tod.seat', null, (raw) => {
  const { code, token } = obj(raw);
  return typeof code === 'string' && typeof token === 'string' ? { code, token } : null;
});
