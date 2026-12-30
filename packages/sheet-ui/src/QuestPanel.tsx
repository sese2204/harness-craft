import type { Quest } from '@harness-craft/sheet';

import { PixelIcon } from './pixel';
import styles from './sheet.module.css';
import { COLOR, sectionLabel } from './theme';

export function QuestPanel({ quests }: { quests: readonly Quest[] }) {
  return (
    <section aria-label="다음 퀘스트" className={styles.panel} style={{ gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 12px' }}>
        <div style={sectionLabel}>QUEST</div>
        <h2 style={{ fontSize: 16, margin: 0, fontWeight: 400 }}>
          다음 퀘스트 <span style={{ color: COLOR.dim }}>나에게만 보임</span>
        </h2>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {quests.map((q) => (
          <li key={q.task} style={{ display: 'grid', gridTemplateColumns: '34px minmax(0,1fr)', gap: 12, alignItems: 'center', background: COLOR.well, border: `2px dashed ${COLOR.border}`, padding: 10 }}>
            <div style={{ width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', background: COLOR.ink }}>
              <PixelIcon name={q.icon} scale={3} />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 12px', fontSize: 14, minWidth: 0 }}>
              <span style={{ color: COLOR.text, overflowWrap: 'anywhere' }}>{q.task}</span>
              <span style={{ color: COLOR.gold }}>▸ {q.reward}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
