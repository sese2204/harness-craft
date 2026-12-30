import type { Metadata } from 'next';

import { SiteBar } from '@/components/site/SiteBar';
import { Studio } from '@/components/studio/Studio';

export const metadata: Metadata = {
  title: 'DEV.QUEST — 내 캐릭터 만들기',
};

export default function PreviewPage() {
  return (
    <main className="page">
      <h1 className="visually-hidden">내 하네스 캐릭터 만들기</h1>
      <div className="bar">
        <SiteBar />
      </div>
      <Studio />
    </main>
  );
}
