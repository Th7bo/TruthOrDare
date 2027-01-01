import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-5 px-4 text-center">
      <h1 className="font-pixel text-6xl font-bold text-gold">Wrong turn</h1>
      <p>There is no game here.</p>
      <Link href="/" className="font-pixel text-xl underline underline-offset-4">Pick a game</Link>
    </main>
  );
}
