'use client';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { gameInfo } from '@/lib/packs';
import { cleanText } from '@/lib/settings';
import type { AnyAction } from '@/lib/games';
import { connect, type Connection, type End } from '@/lib/net';
import type { ClientMsg, Hello, RoomView, Shout } from '@/lib/protocol';
import { patchPrefs, prefs, seat, seen, useMounted, useStore } from '@/lib/store';
import { GameMenu, type LiveShout } from './board-parts';
import { GamePicker } from './game-picker';
import { CustomCards, HEATS, Preview, SettingsPanels } from './settings';
import { PACK_NAMES } from './cards';
import { TruthOrDareBoard, TruthOrDareOver } from './truth-or-dare';
import { VoteBoard, VoteOver } from './vote-board';
import { AdultGate, Bar, Button, ConfirmButton, Face, Footer, Hint, Input, Name, Page, Panel, Plaque, Remove, Sub, Title, useToast } from './ui';

/** What to say to the server without asking anything first, if we can. */
function firstHello(code: string): Hello | null {
  const { mode, name, adult, settings, custom } = prefs.get();
  if (code === 'NEW') return name ? { type: 'create', mode, name, adult, settings, custom, seen: seen.get() } : null;
  const saved = seat.get();
  if (saved?.code === code) return { type: 'join', ...saved };
  // ?join means the name was already typed on the home page.
  return name && location.search === '?join' ? { type: 'join', code, name, adult } : null;
}

export function OnlineRoom({ code }: { code: string }) {
  return useMounted() ? <Entry code={code} /> : <Page><Bar /></Page>;
}

function Entry({ code }: { code: string }) {
  const router = useRouter();
  const { name, adult, mode } = useStore(prefs);
  const [session, setSession] = useState(() => ({ hello: firstHello(code), id: 0 }));
  const [gate, setGate] = useState(false);
  const [toastView, toast] = useToast();
  const creating = code === 'NEW';
  const enter = (isAdult: boolean) => {
    const clean = cleanText(name, 14);
    if (!clean) return toast('Enter your name first.');
    patchPrefs({ name: clean, adult: isAdult });
    const hello = creating ? firstHello(code) : ({ type: 'join', code, name: clean, adult: isAdult } as const);
    setSession((s) => ({ hello, id: s.id + 1 }));
  };
  const ended = (why: End) => {
    setSession((s) => ({ hello: null, id: s.id + 1 }));
    if (why.code === 'adult') setGate(true);
    else if (why.message) toast(why.message);
    else router.push('/');
  };
  if (session.hello) return <Connected key={session.id} hello={session.hello} onEnd={ended} />;
  return (
    <Page narrow>
      {toastView}
      {gate && <AdultGate onNo={() => setGate(false)} onYes={() => { setGate(false); enter(true); }} />}
      <Bar />
      <Plaque className="px-4 pt-6 pb-7 text-center"><Sub className="mb-3">{creating ? gameInfo(mode).name : 'Join room'}</Sub><Title className="text-6xl">{creating ? 'New room' : code}</Title></Plaque>
      <Panel title="Who are you?">
        <form className="grid gap-4 p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); enter(adult); }}>
          <label className="font-pixel grid gap-1.5 text-[17px]/5">Your name<Input id="my-name" maxLength={14} autoComplete="nickname" value={name} onChange={(e) => patchPrefs({ name: e.target.value })} /></label>
          <div className="flex gap-2.5"><Button onClick={() => router.push('/')}>Home</Button><Button type="submit" tone="orange" className="flex-1!">{creating ? 'Create room' : 'Join'}</Button></div>
        </form>
      </Panel>
    </Page>
  );
}

function Connected({ hello, onEnd }: { hello: Hello; onEnd: (why: End) => void }) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [offset, setOffset] = useState(0);
  const [lost, setLost] = useState(false);
  const [shouts, setShouts] = useState<LiveShout[]>([]);
  const [asking, setAsking] = useState(false);
  const [toastView, toast] = useToast();
  const net = useRef<Connection>(null);

  useEffect(() => {
    let n = 0;
    const conn = connect(hello, {
      onRoom(next) {
        setRoom(next);
        setOffset(next.now - Date.now());
        setLost(false);
        if (location.pathname !== `/r/${next.code}` || location.search) history.replaceState(null, '', `/r/${next.code}`);
      },
      onShout(s) {
        const key = ++n;
        setShouts((all) => [...all.slice(-5), { ...s, key, x: 6 + Math.random() * 64, y: 55 + Math.random() * 25 }]);
        setTimeout(() => setShouts((all) => all.filter((x) => x.key !== key)), 1500);
      },
      onError: toast,
      onLost: () => setLost(true),
      onEnd,
    });
    net.current = conn;
    return () => conn.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one connection per mount
  }, []);

  if (!room) return <Page><Bar lost={lost} /><p className="text-dim">Connecting...</p></Page>;
  const send = (msg: ClientMsg) => net.current?.send(msg);
  const { game, settings: s } = room;
  const me = room.players.find((p) => p.id === room.you)!;
  const isHost = room.hostId === room.you;
  const leave = () => send({ type: 'leave' });
  const url = `${location.origin}/r/${room.code}`;
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: gameInfo(room.mode).name, text: `Join my room: ${room.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link copied.');
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast(`Send them this link: ${url}`);
    }
  };
  const bar = (
    <Bar code={room.code} lost={lost}>
      {game && game.phase !== 'over' && (
        <GameMenu players={game.players} me={room.you} onShare={share} onLeave={leave}
          onEnd={isHost ? () => send({ type: 'act', action: { type: 'end' } }) : undefined} onRemove={isHost ? (id) => send({ type: 'kick', id }) : undefined} />
      )}
    </Bar>
  );
  if (game?.phase === 'over') {
    const exits = isHost
      ? <><Button onClick={() => send({ type: 'lobby' })}>Change game</Button><Button tone="orange" onClick={() => send({ type: 'start' })}>Play again</Button></>
      : <p className="text-center text-dim">Waiting for the host to start another round.</p>;
    return <>{toastView}{game.mode === 'tod' ? <TruthOrDareOver game={game} bar={bar}>{exits}</TruthOrDareOver> : <VoteOver game={game} bar={bar}>{exits}</VoteOver>}</>;
  }
  const shared = { me: room.you, isHost, shouts, bar, onShout: (text: Shout) => send({ type: 'shout', text }), onAct: (action: AnyAction) => send({ type: 'act', action }) };
  if (game?.mode === 'tod' && game.turn) return <>{toastView}<TruthOrDareBoard game={game} turn={game.turn} offset={offset} {...shared} /></>;
  if (game && game.mode !== 'tod' && game.round) return <>{toastView}<VoteBoard game={game} round={game.round} {...shared} /></>;

  const confirmAdult = () => { send({ type: 'adult' }); patchPrefs({ adult: true }); };
  const spicy = s.heat > 0;
  const pending = spicy ? room.players.filter((p) => !p.adult).length : 0;
  const alone = room.players.length < 2;
  return (
    <Page>
      {toastView}
      {asking && <AdultGate onNo={() => setAsking(false)} onYes={() => { confirmAdult(); setAsking(false); }} />}
      {bar}
      <Plaque className="flex flex-wrap items-center gap-5 p-5">
        <QRCodeSVG value={url} size={168} marginSize={3} bgColor="#f6ecd6" fgColor="#12131a" title="QR code to join this room" />
        <div className="grid flex-[1_1_220px] justify-items-start gap-3"><Sub>Room code</Sub><Title className="text-[clamp(60px,15vw,92px)] tracking-widest">{room.code}</Title>
          <p>Scan it, or go to <b className="break-all">{location.host}</b> and type the code.</p><Button onClick={share}>Share link</Button></div>
      </Plaque>
      <Panel title="Game">
        {isHost ? <GamePicker small value={room.mode} onChange={(mode) => { send({ type: 'mode', mode }); patchPrefs({ mode }); }} /> : <p className="font-pixel px-4 pt-3 text-2xl/7">{gameInfo(room.mode).name}</p>}
        <p className={`px-4 pb-4 ${isHost ? 'pt-1' : 'pt-1.5'}`}>{gameInfo(room.mode).how}</p>
      </Panel>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <Panel title={`Players (${room.players.length})`}>
            <ul className="grid gap-x-4 px-4 py-2 sm:grid-cols-2">
              {room.players.map((p) => (
                <li key={p.id} className="flex min-h-12 items-center gap-2.5"><Face color={p.color} off={!p.online} /><Name className="min-w-0 flex-1 truncate">{p.name}{p.id === room.you && ' (you)'}</Name>
                  <Hint>{!p.online ? 'offline' : spicy && !p.adult ? 'confirming 18+' : p.id === room.hostId ? 'host' : ''}</Hint>
                  {isHost && p.id !== room.you && <Remove label={`Remove ${p.name}`} onClick={() => send({ type: 'kick', id: p.id })} />}</li>
              ))}
            </ul>
            {spicy && !me.adult && <div className="flex items-center justify-between gap-3 border-t-2 border-black/30 px-4 py-3"><Hint>The host turned on spicy cards. Confirm you&apos;re 18 or older, or ask for a clean game.</Hint><Button tone="orange" className="flex-none" onClick={() => setAsking(true)}>Confirm</Button></div>}
          </Panel>
          {isHost
            ? <SettingsPanels mode={room.mode} settings={s} adult={me.adult} onAdult={confirmAdult} onChange={(settings) => { send({ type: 'settings', settings }); patchPrefs({ settings }); }} />
            : <Panel title="The plan"><div className="px-4 py-3">{room.mode === 'tod' && <Name>{s.packs.map((id) => PACK_NAMES[id]).join(', ')}</Name>}<Hint>Spicy cards: {HEATS[s.heat][1].toLowerCase()}. {room.mode === 'tod'
              ? `${s.place === 'room' ? 'Same room' : 'On a call'}. ${s.goal ? `Play to ${s.goal}` : 'Endless'}. ${s.timer ? `${s.timer} second dare timer` : 'No timer'}.`
              : `${s.rounds ? `${s.rounds} cards` : 'Endless'}.${room.mode === 'never' && s.lives ? ` ${s.lives} lives each.` : ''}`}</Hint></div></Panel>}
          <CustomCards mode={room.mode} hiddenCount={room.customCount} onAdd={(card) => send({ type: 'custom', card })} onClear={isHost ? () => send({ type: 'clearCustom' }) : undefined} />
        </div>
        <aside className={`lg:sticky lg:top-4 ${isHost ? 'max-lg:hidden' : ''}`}><Preview mode={room.mode} settings={s} /></aside>
      </div>
      <Footer><ConfirmButton className="min-h-14!" sure="Sure?" onConfirm={leave}>Leave</ConfirmButton>{isHost
        ? <Button tone="orange" className="min-h-14! flex-1! text-xl!" disabled={alone || pending > 0} onClick={() => send({ type: 'start' })}>{alone ? 'Waiting for players' : pending ? `Waiting for ${pending} to confirm 18+` : 'Start game'}</Button>
        : <p className="flex-1 text-center text-dim">The host starts the game.</p>}</Footer>
    </Page>
  );
}
