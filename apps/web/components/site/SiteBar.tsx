import Link from 'next/link';

import { REPO_URL } from 'harness-craft/src/shareFormat.ts';

import { StarLink } from './StarLink';
import styles from './site.module.css';

/** Top of every page: home, the repository and the star. */
export function SiteBar({ home = true }: { home?: boolean }) {
  return (
    <nav className={styles.bar} aria-label="사이트">
      {home && <Link href="/" className={styles.home}>DEV.QUEST</Link>}
      <span className={styles.links}>
        <a href={REPO_URL} target="_blank" rel="noopener" className={styles.repo}>
          GitHub 저장소<span className="visually-hidden"> (새 탭)</span>
        </a>
        <StarLink label="별 하나 던져주기" />
      </span>
    </nav>
  );
}
