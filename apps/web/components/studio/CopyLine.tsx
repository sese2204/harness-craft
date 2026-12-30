'use client';

import { useState } from 'react';

import styles from './studio.module.css';

export function CopyLine({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  };
  return (
    <div className={styles.copyLine}>
      <code>{text}</code>
      <button type="button" className={styles.smallButton} onClick={() => void copy()} aria-label={`${label} 복사`}>
        {state === 'copied' ? '복사됨' : state === 'failed' ? '직접 복사하세요' : '복사'}
      </button>
    </div>
  );
}
