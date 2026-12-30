import type { Metadata } from 'next';

import { Studio } from '@/components/studio/Studio';

export const metadata: Metadata = {
  title: 'DEV.QUEST — 내 카드 만들기',
};

export default function PreviewPage() {
  return (
    <main className="page">
      <h1 className="visually-hidden">내 하네스 카드 만들기</h1>
      <Studio />
    </main>
  );
}
