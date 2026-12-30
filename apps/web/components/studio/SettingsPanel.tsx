'use client';

import { useId } from 'react';
import { validateShareName } from 'harness-craft/src/shareFormat.ts';

import type { HideGroup, PublishSettings } from '@/lib/publication';

import styles from './studio.module.css';

interface Props {
  settings: PublishSettings;
  groups: readonly HideGroup[];
  onChange: (patch: Partial<PublishSettings>) => void;
  onReset: () => void;
  /** The record has no MCP names in it, so there is nothing to show. */
  mcpLocked: boolean;
}

export function SettingsPanel({ settings, groups, onChange, onReset, mcpLocked }: Props) {
  const nameId = useId();
  const name = validateShareName(settings.handle);
  const hidden = new Set(settings.hidden);
  const toggle = (item: string) => onChange({ hidden: hidden.has(item) ? settings.hidden.filter((n) => n !== item) : [...settings.hidden, item] });

  const star = (item: string) =>
    onChange({ featured: settings.featured.includes(item) ? settings.featured.filter((n) => n !== item) : [...settings.featured, item] });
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
        <input type="checkbox" checked={settings.mcpNames} disabled={mcpLocked} onChange={(e) => onChange({ mcpNames: e.target.checked })} />
        <span>MCP 이름 보이기<small>{mcpLocked ? '터미널에서 바로 열면 이름을 빼고 가져옵니다. 보이려면 harness-profile.json 을 여세요' : '회사 이름이 들어 있는지 먼저 확인하세요'}</small></span>
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={settings.plan} onChange={(e) => onChange({ plan: e.target.checked })} />
        <span>구독 무대 보이기<small>배경으로 구독 등급이 드러납니다</small></span>
      </label>
      <div className={styles.groups}>
        <p className={styles.hint}>체크를 끄면 카드·시트·파일에서 모두 빠집니다. ★ 를 누른 스킬은 맨 앞에 나오고 캐릭터가 먼저 외칩니다.</p>
        {groups.map((group) => {
          const off = group.items.filter((i) => hidden.has(i.name)).length;
          return (
            <details key={group.kind} open={group.kind === 'skills'}>
              <summary>
                {group.title} <span>{off > 0 ? `${group.items.length - off} / ${group.items.length}` : group.items.length}</span>
              </summary>
              <ul className={styles.items}>
                {group.items.map((item) => (
                  <li key={item.name} className={styles.row}>
                    <label className={styles.item}>
                      <input type="checkbox" checked={!hidden.has(item.name)} onChange={() => toggle(item.name)} />
                      <span className={styles.itemName}>{item.name}</span>
                      {item.count > 0 && <span className={styles.itemCount}>{item.count.toLocaleString('en-US')}</span>}
                    </label>
                    {group.kind === 'skills' && (
                      <button
                        type="button"
                        className={styles.star}
                        aria-pressed={settings.featured.includes(item.name)}
                        aria-label={`${item.name} 대표 스킬`}
                        disabled={hidden.has(item.name)}
                        onClick={() => star(item.name)}
                      >
                        ★
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      <button type="button" className={styles.linkButton} onClick={onReset}>설정 처음으로 되돌리기</button>
    </section>
  );
}
