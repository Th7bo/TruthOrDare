import type { Metadata } from 'next';
import { OnlineRoom } from '@/components/online-room';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const title = /^[a-z]{4}$/i.test(code) ? `Join room ${code.toUpperCase()} · Truth or Dare` : 'Truth or Dare';
  return { title, openGraph: { title, description: 'You have been invited to a game.' } };
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  return <OnlineRoom code={code.toUpperCase()} />;
}
