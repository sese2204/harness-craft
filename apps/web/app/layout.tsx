import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@harness-craft/sheet-ui/base.css';

import { neodgm, pressStart } from './fonts';
import './globals.css';

const TITLE = 'DEV.QUEST — 내 하네스 카드';
const DESCRIPTION = 'Claude Code·Codex 스킬과 서브에이전트를 GitHub 프로필에 거는 픽셀 RPG 카드로.';
// Link previews need an absolute address.
const SITE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', locale: 'ko_KR', images: [{ url: `${SITE_URL}/og.png`, width: 1680, height: 800, alt: '예시 카드' }] },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#110e1b',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${pressStart.variable} ${neodgm.variable}`}>
      <body>{children}</body>
    </html>
  );
}
