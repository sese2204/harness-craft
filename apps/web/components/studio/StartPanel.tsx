'use client';

import { useState } from 'react';

import { asset } from '@/lib/asset';

import { CopyLine } from './CopyLine';
import styles from './studio.module.css';

export const COMMAND = 'npx harness-craft';
const COPY_COMMAND = 'npx harness-craft --json | pbcopy';

/** Shown on touch devices only (CSS): the command needs a computer. */
function SendToComputer() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const send = async () => {
    const url = new URL(asset('/'), window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'DEV.QUEST', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch (error: unknown) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setState('failed');
    }
  };
  return (
    <div className={styles.phone}>
      <p>캐릭터는 Claude Code 를 쓰는 컴퓨터에서 만들 수 있어요. 링크를 나에게 보내 두세요.</p>
      <button type="button" className={styles.primary} onClick={() => void send()}>
        {state === 'copied' ? '링크를 복사했습니다' : state === 'failed' ? '주소창의 링크를 복사하세요' : '컴퓨터로 링크 보내기'}
      </button>
    </div>
  );
}

export function StartPanel({ fileId }: { fileId: string }) {
  return (
    <section className={styles.start} aria-label="시작하기">
      <h2 className={styles.title}>내 캐릭터 만들기</h2>
      <SendToComputer />
      <ol className={styles.startSteps}>
        <li>
          <h3><span className={styles.no}>1</span>터미널에서 실행하세요</h3>
          <CopyLine text={COMMAND} label="명령" />
          <p className={styles.hint}>실행한 폴더에 <code>harness-profile.json</code> 파일이 생깁니다. 브라우저를 열지 물으면 Enter 만 누르고, 2번은 건너뛰세요.</p>
        </li>
        <li>
          <h3><span className={styles.no}>2</span>생긴 파일을 여기에 놓으세요</h3>
          <label htmlFor={fileId} className={styles.drop}>
            <span className={styles.fileButton}>파일 고르기</span>
            <span>또는 끌어다 놓기</span>
          </label>
          <p className={styles.privacy}>기록은 브라우저 밖으로 나가지 않습니다</p>
        </li>
      </ol>
      <details className={styles.alternative}>
        <summary>맥이라면 파일 없이 붙여 넣기</summary>
        <CopyLine text={COPY_COMMAND} label="맥용 명령" />
        <p className={styles.hint}>실행하면 기록이 복사됩니다. 이 화면에서 ⌘V 를 누르세요.</p>
      </details>
    </section>
  );
}
