import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

// Jersey 10 runs small, so it is scaled up to sit next to Nunito. It has one weight;
// the range stops browsers from faking a bold.
const jersey = localFont({
  src: '../fonts/jersey-10.woff2', weight: '400 700', variable: '--font-jersey', declarations: [{ prop: 'size-adjust', value: '126%' }],
});
const nunito = localFont({ src: '../fonts/nunito.woff2', weight: '200 1000', variable: '--font-nunito' });

export const metadata: Metadata = {
  title: 'Party Cards',
  description: 'Truth or Dare, Most Likely To, Never Have I Ever and Would You Rather, on one phone or in online rooms.',
};
export const viewport: Viewport = { themeColor: '#0d0d0e', viewportFit: 'cover' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${jersey.variable} ${nunito.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
