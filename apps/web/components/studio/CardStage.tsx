'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { HeroRank } from '@harness-craft/sheet';

import styles from './studio.module.css';

const CHARGE_MS = 1300;
const BURST_MS = 900;
const MAX_TILT_DEG = 7;

type Phase = 'charge' | 'burst' | 'done';

const RANK: Readonly<Record<HeroRank, { key: string; color: string }>> = {
  견습: { key: 'novice', color: '#8a5a34' },
  정식: { key: 'regular', color: '#c3cad2' },
  숙련: { key: 'expert', color: '#b05cff' },
  각성: { key: 'awakened', color: '#ffc23d' },
};

/** Fixed directions, so the burst looks the same each time and needs no random numbers. */
const SHARDS = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2;
  const reach = 0.7 + ((i * 7) % 10) / 14;
  return { x: Math.cos(angle) * 460 * reach, y: Math.sin(angle) * 260 * reach, size: 6 + ((i * 5) % 4) * 4, light: i % 3 === 0 };
});

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  /** Blob URL of the exact SVG that gets downloaded. */
  src: string | null;
  alt: string;
  rank: HeroRank;
  /** Changes to play the summon; 0 shows the card right away. */
  summonKey: number;
}

export function CardStage({ src, alt, rank, summonKey }: Props) {
  const tilt = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('done');

  useEffect(() => {
    if (summonKey === 0 || reducedMotion()) {
      setPhase('done');
      return;
    }
    setPhase('charge');
    const burst = setTimeout(() => setPhase('burst'), CHARGE_MS);
    const done = setTimeout(() => setPhase('done'), CHARGE_MS + BURST_MS);
    return () => {
      clearTimeout(burst);
      clearTimeout(done);
    };
  }, [summonKey]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = tilt.current;
    if (!el || e.pointerType !== 'mouse' || phase === 'charge' || reducedMotion()) return;
    // The wrapper does not tilt, so its box stays put while the card inside turns.
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    el.style.setProperty('--rx', `${(0.5 - y) * 2 * MAX_TILT_DEG}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 2 * MAX_TILT_DEG}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.dataset.active = 'true';
  };
  const leave = () => {
    const el = tilt.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    delete el.dataset.active;
  };

  const charging = phase === 'charge';
  return (
    <div className={styles.stage} style={{ '--rank': RANK[rank].color } as CSSProperties} onPointerMove={move} onPointerLeave={leave}>
      <div ref={tilt} className={styles.tilt} data-rank={RANK[rank].key}>
        {/* Mounted again after the charge, so the bars inside the SVG fill as the card appears. */}
        {!charging && src && <img key={summonKey} src={src} alt={alt} width={840} height={400} className={styles.card} data-burst={phase === 'burst'} />}
        {!charging && src && <div className={styles.holo} aria-hidden="true" />}
        {(charging || !src) && (
          <button type="button" className={styles.cardBack} onClick={() => setPhase('done')} data-charging={charging}>
            <span className={styles.beam} aria-hidden="true" />
            <span className={styles.backLogo}>DEV.QUEST</span>
            <span className={styles.backText}>{charging ? '소환 중… (누르면 건너뜀)' : '카드를 그리는 중…'}</span>
          </button>
        )}
      </div>
      {phase === 'burst' && (
        <div className={styles.burst} aria-hidden="true">
          <span className={styles.flash} />
          {SHARDS.map((s, i) => (
            <span
              key={i}
              className={styles.shard}
              style={{ '--x': `${s.x}px`, '--y': `${s.y}px`, width: s.size, height: s.size, background: s.light ? '#fff3c4' : undefined } as CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  );
}
