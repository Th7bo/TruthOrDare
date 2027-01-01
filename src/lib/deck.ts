export type Rng = () => number;
export const pick = <T>(arr: readonly T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]!;

/** Draws an unseen card and remembers it. An empty pile is reshuffled, minus its most recent card. */
export function draw<T extends { id: string }>(memory: { used: string[] }, cards: T[], rng: Rng): T {
  const used = new Set(memory.used);
  let fresh = cards.filter((c) => !used.has(c.id));
  if (!fresh.length) {
    const ids = new Set(cards.map((c) => c.id));
    const last = memory.used.findLast((id) => ids.has(id));
    memory.used = memory.used.filter((id) => !ids.has(id) || id === last);
    fresh = cards.filter((c) => c.id !== last);
    if (!fresh.length) fresh = cards;
  }
  const card = pick(fresh, rng);
  memory.used.push(card.id);
  return card;
}

/** Draws from a random pile, preferring piles that still have unseen cards. */
export function drawFromPiles<T extends { id: string }>(memory: { used: string[] }, piles: T[][], rng: Rng): T {
  const used = new Set(memory.used);
  const open = piles.filter((pile) => pile.some((c) => !used.has(c.id)));
  return draw(memory, pick(open.length ? open : piles, rng), rng);
}

export const cleanSeen = (seen: unknown, max: number) =>
  (Array.isArray(seen) ? seen.filter((s): s is string => typeof s === 'string' && s.length < 24).slice(-max) : []);
