import type { ReactNode } from 'react';
import Link from 'next/link';
import type { IconName } from '@harness-craft/sheet';

import { PixelIcon } from '@harness-craft/sheet-ui/pixel';

import { SiteBar } from '@/components/site/SiteBar';
import { CardStage } from '@/components/studio/CardStage';

import { asset } from '@/lib/asset';

import styles from './landing.module.css';

interface Step {
  icon: IconName;
  title: ReactNode;
  body: string;
}

const STEPS: readonly Step[] = [
  {
    icon: 'key',
    title: (
      <>
        <code>npx harness-craft</code> 실행
      </>
    ),
    body: '내 컴퓨터의 Claude Code·Codex·Pi 설정과 사용 기록을 읽어 harness-profile.json 한 파일을 만듭니다. 대화 내용은 담지 않습니다.',
  },
  {
    icon: 'scroll',
    title: '캐릭터 확인',
    body: '파일을 끌어다 놓으면 전체 시트가 나옵니다. 보여 주기 싫은 스킬은 체크를 끄면 빠집니다. 파일은 브라우저 밖으로 나가지 않습니다.',
  },
  {
    icon: 'shield',
    title: 'GitHub 에 자랑',
    body: '프로필 카드를 소환해 README 에 겁니다. 전체 시트는 파일 한 장으로 저장해 보낼 수 있습니다.',
  },
];

export default function HomePage() {
  return (
    <main className="page">
      <div className={styles.wrap}>
        <SiteBar home={false} />
        <div className={styles.logo} aria-hidden="true">
          DEV.QUEST
        </div>
        <h1 className={styles.title}>내 하네스를 자랑하는 카드</h1>
        <p className={styles.lead}>
          직접 만든 스킬을 캐릭터가 외치며 싸웁니다. 서브에이전트는 파티가 되고, 쓴 만큼 레벨이 오릅니다.
        </p>
        <CardStage src={asset('/generated/card-sample.svg')} alt="예시 카드: 레벨 41 숙련 마법사, 스킬과 서브에이전트 이름이 적혀 있음" rank="숙련" summonKey={1} />
        <Link href="/preview" className={styles.cta}>
          내 캐릭터 만들기 ▸
        </Link>
        <ol className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.icon} className={styles.step}>
              <div className={styles.stepHead}>
                <span className={styles.stepNo}>STEP {i + 1}</span>
                <span className={styles.stepIcon}>
                  <PixelIcon name={step.icon} scale={4} />
                </span>
              </div>
              <h2 className={styles.stepTitle}>{step.title}</h2>
              <p className={styles.stepBody}>{step.body}</p>
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          파일이 없어도 샘플로 먼저 둘러볼 수 있습니다<span className={styles.blink} aria-hidden="true">_</span>
        </p>
      </div>
    </main>
  );
}
