'use client';

import { useId } from 'react';
import { validateShareName } from 'harness-craft/src/shareFormat.ts';

import type { HideGroup, PublishSettings } from '@/lib/publication';

import styles from './studio.module.css';

interface Props {
  settings: PublishSettings;
  groups: readonly HideGroup[];
  onChange: (patch: Partial<PublishSettings>) => void;
}

export function SettingsPanel({ settings, groups, onChange }: Props) {
  const nameId = useId();
  const name = validateShareName(settings.handle);
  const hidden = new Set(settings.hidden);
  const toggle = (item: string) => onChange({ hidden: hidden.has(item) ? settings.hidden.filter((n) => n !== item) : [...settings.hidden, item] });

  return (
    <section className={styles.panel} aria-label="공개 설정">
      <h2 className={styles.panelTitle}>공개 설정</h2>
      <div className={styles.field}>
        <label htmlFor={nameId}>이름</label>
        <input
          id={nameId}
          className={styles.input}
          value={settings.handle}
          onChange={(e) => onChange({ handle: e.target.value })}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!name.ok}
          aria-describedby={name.ok ? undefined : `${nameId}-error`}
        />
        {!name.ok && <p id={`${nameId}-error`} className={styles.fieldError}>{name.error}</p>}
      </div>
      <label className={styles.check}>
        <input type="checkbox" checked={settings.mcpNames} onChange={(e) => onChange({ mcpNames: e.target.checked })} />
        <span>MCP 이름 보이기<small>회사 이름이 들어 있는지 먼저 확인하세요</small></span>
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={settings.plan} onChange={(e) => onChange({ plan: e.target.checked })} />
        <span>구독 무대 보이기<small>배경으로 구독 등급이 드러납니다</small></span>
      </label>
      <div className={styles.groups}>
        <p className={styles.hint}>체크를 끄면 카드·시트·파일에서 모두 빠집니다.</p>
        {groups.map((group) => {
          const off = group.items.filter((i) => hidden.has(i.name)).length;
          return (
            <details key={group.kind} open={group.kind === 'skills'}>
              <summary>
                {group.title} <span>{off > 0 ? `${group.items.length - off} / ${group.items.length}` : group.items.length}</span>
              </summary>
              <ul className={styles.items}>
                {group.items.map((item) => (
                  <li key={item.name}>
                    <label className={styles.item}>
                      <input type="checkbox" checked={!hidden.has(item.name)} onChange={() => toggle(item.name)} />
                      <span className={styles.itemName}>{item.name}</span>
                      {item.count > 0 && <span className={styles.itemCount}>{item.count.toLocaleString('en-US')}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}
