import { Home } from '@/components/home';
import { CHAOS, FORFEITS, PACKS, VOTE_CARDS } from '@/lib/content';
import type { Mode } from '@/lib/packs';

const count = (lists: string[][]) => lists.reduce((n, l) => n + l.length, 0);

// Counted on the server, so the home page never downloads the card text.
export default function Page() {
  const counts: Record<Mode, number> = {
    tod: count([CHAOS, FORFEITS, ...PACKS.flatMap((p) => [p.truths, p.dares])]),
    likely: count(VOTE_CARDS.likely), never: count(VOTE_CARDS.never), rather: count(VOTE_CARDS.rather),
  };
  return <Home counts={counts} />;
}
