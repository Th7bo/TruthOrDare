import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LocalGame } from '@/components/local-game';
import { GAMES, gameInfo, isMode } from '@/lib/packs';

type Props = { params: Promise<{ mode: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((g) => ({ mode: g.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { mode } = await params;
  return isMode(mode) ? { title: `${gameInfo(mode).name} · Party Cards` } : {};
}

export default async function Page({ params }: Props) {
  const { mode } = await params;
  if (!isMode(mode)) notFound();
  return <LocalGame mode={mode} />;
}
