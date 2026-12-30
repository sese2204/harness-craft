import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import '@harness-craft/sheet-ui/base.css';

import { neodgm, pressStart } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'DEV.QUEST — 내 하네스 카드',
  description: 'Claude Code·Codex 스킬과 서브에이전트를 GitHub 프로필에 거는 픽셀 RPG 카드로.',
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
