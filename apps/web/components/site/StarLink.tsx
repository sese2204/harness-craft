import { PixelIcon } from '@harness-craft/sheet-ui/pixel';
import { REPO_URL } from 'harness-craft/src/shareFormat.ts';

import styles from './site.module.css';

/** Starring needs a GitHub session, so this opens the repository, where the Star button is at the top. */
export function StarLink({ label }: { label: string }) {
  return (
    <a href={REPO_URL} target="_blank" rel="noopener" className={styles.star}>
      <span className={styles.starIcon} aria-hidden="true"><PixelIcon name="star" scale={2} /></span>
      {label}
      <span className="visually-hidden"> (새 탭)</span>
    </a>
  );
}
