'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { gameInfo } from '@/lib/packs';
import type { Shout } from '@/lib/protocol';
import { play } from '@/lib/sound';
import { markSeen } from '@/lib/store';
import { PASS, voteOptions, type Round, type VoteAction, type VotePlayer, type VoteView } from '@/lib/vote';
import { Chips, ShoutBar, Shouts, useWakeLock, type LiveShout } from './board-parts';
import { Burst, PromptCard, promptText } from './cards';
import { Button, Face, Hint, Name, Page, Panel, Plaque, Segments, Sub, TextButton, Title } from './ui';

const A = 'bg-[#3b62b8] [--hi:#7fa0e6] [--lo:#213a75]';
const B = 'bg-red [--hi:var(--color-red-lit)] [--lo:var(--color-red-low)]';
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

interface BoardProps { game: VoteView; round: Round; onAct: (a: VoteAction) => void }

/** A big answer you tap. */
function Choice({ skin, on, dim, onClick, children }: { skin: string; on?: boolean; dim?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => { play('click'); onClick(); }}
      className={`notch bevel relative min-h-24 px-5 pt-4 pb-5 text-center text-[clamp(20px,5vw,26px)]/[1.2] font-extrabold break-words text-white hover:brightness-110 active:translate-y-0.5 ${skin} ${dim ? 'opacity-55' : ''}`}>
      {children}{on && <span className="font-pixel absolute top-1.5 right-2.5 text-base/5 text-gold">your pick</span>}
    </button>
  );
}
function PlayerButton({ player, on, onClick }: { player: VotePlayer; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => { play('click'); onClick(); }}
      className={`bevel flex min-h-15 items-center gap-3 border-2 border-edge px-3 pb-1 text-left active:translate-y-0.5 ${on ? 'bg-orange [--hi:var(--color-orange-lit)] [--lo:var(--color-orange-low)]' : 'bg-coal-up [--hi:#494b52] [--lo:#1b1c1f] hover:brightness-115'}`}>
      <Face color={player.color} off={player.away} /><Name className="min-w-0 flex-1 leading-5 break-words text-white">{player.name}</Name>
    </button>
  );
}

/** Everybody votes on their own device. */
function SecretVote({ game, round, me, isHost, onAct }: BoardProps & { me: string; isHost: boolean }) {
  const mine = round.votes[me];
  const vote = (value: string) => onAct({ type: 'vote', value, n: round.n });
  const here = game.players.filter((p) => !p.away);
  const waiting = here.filter((p) => !round.voted.includes(p.id));
  const [a, b] = voteOptions(round.card);
  const dim = (v: string) => mine !== undefined && mine !== v;
  return (
    <>
      {game.mode === 'likely' && <div className="grid grid-cols-2 gap-2.5">{game.players.map((p) => <PlayerButton key={p.id} player={p} on={mine === p.id} onClick={() => vote(p.id)} />)}</div>}
      {game.mode === 'never' && <div className="grid grid-cols-2 gap-3"><Choice skin={B} on={mine === 'have'} dim={dim('have')} onClick={() => vote('have')}>I have</Choice><Choice skin={A} on={mine === 'never'} dim={dim('never')} onClick={() => vote('never')}>Never</Choice></div>}
      {game.mode === 'rather' && <div className="grid gap-2"><Choice skin={A} on={mine === 'a'} dim={dim('a')} onClick={() => vote('a')}>{a}</Choice><p className="font-pixel text-center text-xl/5 text-dim">or</p><Choice skin={B} on={mine === 'b'} dim={dim('b')} onClick={() => vote('b')}>{b}</Choice></div>}
      <div aria-live="polite" className="text-center text-dim">
        {mine === undefined ? `${round.voted.length} of ${here.length} voted. Nobody sees your answer before the reveal.` : waiting.length ? `${mine === PASS ? 'You passed' : 'Locked in'}. Waiting for ${list(waiting.map((p) => p.name))}.` : 'Everyone voted.'}
      </div>
      <div className="flex flex-wrap justify-center gap-x-2">
        {mine === undefined && <TextButton onClick={() => vote(PASS)}>I&apos;d rather not say</TextButton>}
        {(isHost || round.card.heat > 0) && <TextButton onClick={() => onAct({ type: 'skip', n: round.n })}>Skip this card</TextButton>}
        {isHost && round.voted.length > 0 && waiting.length > 0 && <TextButton onClick={() => onAct({ type: 'reveal', n: round.n })}>Reveal without them</TextButton>}
      </div>
    </>
  );
}

/** One phone: the group answers out loud, one person taps in the result. */
function Tally({ game, round, onAct }: BoardProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [sides, setSides] = useState<Record<string, string>>({});
  const toggle = (id: string) => setPicked((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));
  const [a, b] = voteOptions(round.card);
  const sided = Object.keys(sides).length;
  const done = () => onAct(game.mode === 'likely' ? { type: 'tally', picked, n: round.n }
    : { type: 'tally', n: round.n, votes: game.mode === 'rather' ? sides : Object.fromEntries(game.players.map((p) => [p.id, picked.includes(p.id) ? 'have' : 'never'])) });
  const how = {
    likely: 'On three, everyone points at somebody. Tap who got the most fingers.',
    never: 'On three, hands up if you have. Tap everyone with a hand up.',
    rather: 'On three, everyone says A or B. Tap in who said what.',
  }[game.mode];
  const ready = game.mode === 'never' || (game.mode === 'likely' ? picked.length > 0 : sided > 0);
  return (
    <>
      {game.mode === 'rather' && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {([['A', a, A], ['B', b, B]] as const).map(([letter, text, skin]) => <div key={letter} className={`notch bevel flex items-center gap-4 px-5 pt-4 pb-5 ${skin}`}><b className="font-pixel ink-shadow text-4xl/none text-gold">{letter}</b><p className="text-[clamp(19px,4.6vw,23px)]/[1.2] font-extrabold break-words text-white">{text}</p></div>)}
        </div>
      )}
      <p className="text-center text-[#cfccc6]">{how}</p>
      {game.mode === 'rather' ? (
        <ul className="grid gap-x-5 gap-y-2 sm:grid-cols-2">{game.players.map((p) => (
          <li key={p.id} className="flex items-center gap-2.5"><Face color={p.color} /><Name className="min-w-0 flex-1 truncate">{p.name}</Name>
            <div className="w-32 flex-none"><Segments label={`${p.name}'s answer`} value={sides[p.id] ?? ''} options={[['a', 'A'], ['b', 'B']]} tint={(v) => (v === 'a' ? 'bg-[#3b62b8]' : 'bg-red')} onChange={(v) => setSides((all) => ({ ...all, [p.id]: v }))} /></div></li>))}
        </ul>
      ) : <div className="grid grid-cols-2 gap-2.5">{game.players.map((p) => <PlayerButton key={p.id} player={p} on={picked.includes(p.id)} onClick={() => toggle(p.id)} />)}</div>}
      <Button tone="orange" className="min-h-14! text-xl!" disabled={!ready} onClick={done}>{!ready ? (game.mode === 'likely' ? 'Tap a player' : 'Tap in the answers') : game.mode === 'never' && !picked.length ? 'Nobody has' : 'Show the result'}</Button>
      <TextButton onClick={() => onAct({ type: 'skip', n: round.n })}>Skip this card</TextButton>
    </>
  );
}

const Group = ({ title, players, skin, note }: { title: string; players: VotePlayer[]; skin: string; note?: (p: VotePlayer) => string }) => (
  <div className={`notch bevel grid content-start gap-2.5 px-4 pt-3.5 pb-5 ${skin}`}>
    <b className="font-pixel ink-shadow text-2xl/7 text-white">{title}</b>
    {players.length ? players.map((p) => <span key={p.id} className="flex items-center gap-2.5 text-white"><Face color={p.color} /><Name className="min-w-0 truncate">{p.name}</Name>{note && <span className="font-pixel ml-auto whitespace-nowrap">{note(p)}</span>}</span>) : <span className="text-white">Nobody</span>}
  </div>
);

function Result({ game, round }: { game: VoteView; round: Round }) {
  const of = (value: string) => game.players.filter((p) => round.votes[p.id] === value);
  const passed = of(PASS);
  const total = Object.values(round.votes).filter((v) => v !== PASS).length;
  let body: ReactNode;
  if (game.mode === 'likely') {
    const winners = game.players.filter((p) => round.picked.includes(p.id));
    const ranked = game.players.map((p) => ({ p, n: of(p.id).length })).filter((r) => r.n > 0).sort((x, y) => y.n - x.n);
    body = (
      <>
        <Plaque className="px-4 pt-5 pb-7 text-center"><Title as="p">{winners.length ? list(winners.map((p) => p.name)) : 'Nobody'}</Title><Sub className="mt-3">{winners.length > 1 ? 'Share the honour' : winners.length ? 'No further questions' : 'Everyone passed'}</Sub></Plaque>
        {ranked.length > 0 && <ul className="grid gap-2">{ranked.map(({ p, n }) => (
          <li key={p.id} className="flex items-center gap-3"><Face color={p.color} /><Name className="w-28 truncate">{p.name}</Name><div className="h-7 flex-1 border-2 border-edge bg-well p-0.5"><div className="h-full bg-gold" style={{ width: `${(n / total) * 100}%` }} /></div><b className="font-pixel w-16 text-right">{plural(n, 'vote')}</b></li>))}
        </ul>}
      </>
    );
  } else if (game.mode === 'never') {
    const lives = (p: VotePlayer) => (!game.settings.lives ? '' : p.lives ? plural(p.lives, 'life').replace('lifes', 'lives') : 'out');
    body = <div className="grid gap-3 sm:grid-cols-2"><Group title="Guilty" players={of('have')} skin={B} note={lives} /><Group title="Innocent" players={of('never')} skin={A} note={lives} /></div>;
  } else {
    const [a, b] = voteOptions(round.card);
    body = (
      <div className="grid gap-3 sm:grid-cols-2">
        {([['a', a, A], ['b', b, B]] as const).map(([side, text, skin]) => {
          const share = total ? Math.round((of(side).length / total) * 100) : 0;
          return (
            <div key={side} className={`notch bevel grid content-start gap-3 px-5 pt-4 pb-6 ${skin} ${round.picked.includes(side) || !total ? '' : 'opacity-75'}`}>
              <b className="font-pixel ink-shadow text-5xl/none text-gold">{share}%</b><p className="text-xl/6 font-extrabold break-words text-white">{text}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5">{of(side).map((p) => <span key={p.id} className="flex items-center gap-1.5 text-white"><Face color={p.color} /><Name>{p.name}</Name></span>)}</div>
            </div>
          );
        })}
      </div>
    );
  }
  const few = game.mode === 'rather' && round.picked.length === 1 ? of(round.picked[0] === 'a' ? 'b' : 'a') : [];
  return (
    <div aria-live="polite" className="grid gap-4">
      {body}
      {few.length > 0 && <p className="text-center">{list(few.map((p) => p.name))} went against the group. {few.length > 1 ? 'A point each.' : 'One point.'}</p>}
      {passed.length > 0 && <p className="text-center text-dim">{list(passed.map((p) => p.name))} passed.</p>}
    </div>
  );
}

export function VoteBoard({ game, round, me, isHost = false, shouts = [], onAct, onShout, bar }: BoardProps & { me?: string; isHost?: boolean; shouts?: LiveShout[]; onShout?: (s: Shout) => void; bar: ReactNode }) {
  const { card } = round;
  const { rounds, lives } = game.settings;
  const online = me !== undefined;
  const shown = game.phase === 'reveal';
  useWakeLock();
  useEffect(() => { markSeen(card.id); play('deal'); }, [card.id]);
  useEffect(() => { if (shown) { play('reveal'); navigator.vibrate?.(40); } }, [shown]);
  const at = game.count - game.skipped;
  const standing = game.players.filter((p) => p.lives > 0).length;
  const last = (rounds > 0 && at >= rounds) || (game.mode === 'never' && lives > 0 && standing <= 1);
  return (
    <Page narrow>
      {bar}
      <div className="relative">
        <PromptCard key={round.n} mode={game.mode} lead={gameInfo(game.mode).lead} text={game.mode === 'rather' ? undefined : promptText(game.mode, card.text)} heat={card.heat} custom={card.custom} count={rounds ? `Card ${at} of ${rounds}` : `Card ${at}`} />
        {shown && <Burst key={round.n} />}
        <Shouts shouts={shouts} />
      </div>
      <div key={`${round.n}${game.phase}`} className="grid gap-4">
        {shown ? <Result game={game} round={round} /> : online ? <SecretVote game={game} round={round} me={me} isHost={isHost} onAct={onAct} /> : <Tally game={game} round={round} onAct={onAct} />}
        {shown && (!online || isHost ? <Button tone="orange" className="min-h-14! text-xl!" onClick={() => onAct({ type: 'next', n: round.n })}>{last ? 'Final score' : 'Next card'}</Button> : <p className="text-center text-dim">The host deals the next card.</p>)}
      </div>
      {onShout && <ShoutBar onShout={onShout} />}
      <Chips players={game.players} active={(p) => online && !shown && round.voted.includes(p.id)} badge={(p) => (game.mode === 'never' && lives ? (p.lives ? `${p.lives}♥` : 'out') : p.score)} />
    </Page>
  );
}

export function VoteOver({ game, bar, children }: { game: VoteView; bar: ReactNode; children: ReactNode }) {
  const never = game.mode === 'never';
  const ranked = [...game.players].sort((a, b) => (never ? a.score - b.score : b.score - a.score));
  const winner = game.players.find((p) => p.id === game.winnerId);
  const sub = { likely: 'Most likely to do everything', never: 'The most innocent, apparently', rather: 'Never agrees with anyone' }[game.mode];
  const detail = ({ score }: VotePlayer) => ({
    likely: score ? `Picked ${score === 1 ? 'once' : `${score} times`}` : 'Never picked',
    never: score ? plural(score, 'confession') : 'Nothing to confess',
    rather: score ? `Odd one out ${score === 1 ? 'once' : `${score} times`}` : 'Always with the crowd',
  })[game.mode];
  useEffect(() => play('win'), []);
  return (
    <Page narrow>
      {bar}
      <div className="relative">{winner && <Burst />}<Plaque className="px-4 pt-7 pb-8 text-center"><Title className="text-[clamp(38px,11vw,68px)]">{winner ? winner.name : "It's a tie"}</Title><Sub className="mt-4">{winner ? sub : 'Nobody stands out. Suspicious.'}</Sub></Plaque></div>
      <Panel title={game.mode === 'likely' ? 'The verdicts' : 'Final score'}>
        <ol>{ranked.map((p) => (
          <li key={p.id} className="flex gap-3 border-b-2 border-black/30 px-4 py-3 last:border-0">
            <Face color={p.color} />
            <div className="min-w-0 flex-1"><b className="font-pixel text-xl/6 font-semibold">{p.name}</b><Hint>{detail(p)}</Hint>
              {p.titles.length > 0 && <ul className="mt-1.5 grid gap-1">{p.titles.slice(-4).map((t, i) => <li key={i} className="text-[15px]/5">Most likely to {t}</li>)}</ul>}</div>
            <b className="font-pixel text-3xl/none text-gold">{p.score}</b>
          </li>))}
        </ol>
      </Panel>
      <div className="flex items-center gap-3 *:min-h-14 *:flex-1">{children}</div>
    </Page>
  );
}
