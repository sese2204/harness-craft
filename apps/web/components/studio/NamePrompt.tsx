'use client';

import { useId, useState, type FormEvent } from 'react';
import { validateShareName } from 'harness-craft/src/shareFormat.ts';

import styles from './studio.module.css';

/** Asked once, when the character first appears: without it every sheet would say @player. */
export function NamePrompt({ onName, onSkip }: { onName: (name: string) => void; onSkip: () => void }) {
  const id = useId();
  const [value, setValue] = useState('');
  const checked = validateShareName(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (checked.ok && value.trim() !== '') onName(checked.name);
  };
  return (
    <form className={styles.namePrompt} onSubmit={submit}>
      <label htmlFor={id}>모험가님의 이름은?</label>
      <input
        id={id}
        className={styles.input}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="GitHub 아이디"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={!checked.ok}
        aria-describedby={checked.ok ? undefined : `${id}-error`}
      />
      <button type="submit" className={styles.primary} disabled={!checked.ok || value.trim() === ''}>결정</button>
      <button type="button" className={styles.linkButton} onClick={onSkip}>나중에</button>
      {!checked.ok && <p id={`${id}-error`} className={styles.fieldError}>{checked.error}</p>}
    </form>
  );
}
