// The main character drawn from what is actually equipped: a bare body plus one layer per filled slot, shaped by the
// item's rarity, and the weapon/off-hand items held as their own icons (docs/sheet-mapping.md 「본체 캐릭터」).
import type { CSSProperties } from 'react';
import { CLASS_BADGE, type EquipSlot, type EquipSlotId, type HeroInfo, type Rarity, type StageKind } from '@harness-craft/sheet';

import {
  AMULET, ARMOR, BODY, BOOTS, CLASS_LOOK, GRID_H, GRID_W, HELD_POS, HELD_SCALE, HERO_SCALE, TIER_PAL, bodyPalette, headLayers, heroClassLabel,
  heroLayers, place, type LayerSpec, type Palette, type Rows,
} from './heroLayers';
import { PixelArt, PixelIcon } from './pixel';
import styles from './sheet.module.css';
import { RARITY } from './theme';

export { HERO_ANCHORS, HERO_SCALE, heroClassLabel } from './heroLayers';

function effectClass(rarity: Rarity): string | undefined {
  if (rarity === 'legendary') return styles.fxLegendary;
  if (rarity === 'epic') return styles.fxEpic;
  return undefined;
}

function Layer({ rows, pal, rarity }: { rows: Rows; pal: Palette; rarity?: Rarity }) {
  return (
    <div className={rarity ? effectClass(rarity) : undefined} style={{ position: 'absolute', inset: 0 }}>
      <PixelArt rows={rows} scale={HERO_SCALE} pal={pal} />
    </div>
  );
}

function Held({ slot }: { slot: EquipSlot }) {
  if (!slot.item || (slot.slot !== 'weapon' && slot.slot !== 'offhand')) return null;
  const pos = HELD_POS[slot.slot];
  return (
    <div className={effectClass(slot.item.rarity)} style={{ position: 'absolute', left: pos.left, top: pos.top }}>
      <PixelIcon name={slot.item.icon} scale={HELD_SCALE} />
    </div>
  );
}

const SPARKLES: ReadonlyArray<{ left: number; top: number; delay: number; size: number }> = [
  { left: 8, top: 64, delay: 0, size: 6 },
  { left: 178, top: 52, delay: 0.7, size: 6 },
  { left: 170, top: 196, delay: 1.3, size: 4 },
  { left: 16, top: 204, delay: 1.9, size: 4 },
  { left: 92, top: 4, delay: 2.4, size: 4 },
];

function Sparkles() {
  return (
    <>
      {SPARKLES.map((s) => (
        <span
          key={`${s.left}:${s.top}`}
          className={styles.fxSparkle}
          style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        />
      ))}
    </>
  );
}

/** Ground effect under the feet: gold aura with any legendary, a rune ring when every slot is epic or better. */
export function HeroGround({ equipment, hero, left, top }: { equipment: readonly EquipSlot[]; hero?: HeroInfo; left: number; top: number }) {
  const items = equipment.map((s) => s.item);
  const fullSet = items.every((i) => i && (i.rarity === 'epic' || i.rarity === 'legendary'));
  const legendary = items.some((i) => i?.rarity === 'legendary');
  const awakened = hero?.rank === '각성' ? CLASS_BADGE[hero.cls] : null;
  if (!fullSet && !legendary && !awakened) return null;
  const ring: CSSProperties = { position: 'absolute', left, top, width: 150, height: 22 };
  return (
    <div aria-hidden="true" style={ring}>
      {awakened && (
        <div className={styles.fxAura} style={{ inset: '-14px -18px', background: `radial-gradient(ellipse at center, ${awakened}99 0, ${awakened}26 55%, transparent 72%)` }} />
      )}
      {legendary && <div className={styles.fxAura} />}
      {fullSet && <div className={styles.fxRunes} />}
    </div>
  );
}

export function heroLabel(equipment: readonly EquipSlot[]): string {
  const worn = equipment.filter((s) => s.item);
  if (worn.length === 0) return '아무것도 장착하지 않은 캐릭터';
  return `${worn.map((s) => `${s.label} ${s.item?.name} (${s.item ? RARITY[s.item.rarity].label : ''})`).join(', ')} 장착`;
}

/** Rows of the hero shown in a slot box: that body part wearing the piece (columns 2–13). */
const CROP: Readonly<Record<'helmet' | 'armor' | 'boots' | 'accessory', { from: number; to: number }>> = {
  helmet: { from: 0, to: 8 },
  armor: { from: 8, to: 17 },
  accessory: { from: 7, to: 13 },
  boots: { from: 15, to: 20 },
};
const CROP_LEFT = 2;
const CROP_RIGHT = 14;

function pieceLayers(slot: keyof typeof CROP, r: Rarity, hero: HeroInfo | undefined): LayerSpec[] {
  if (slot === 'helmet') return headLayers(hero, r);
  if (slot === 'armor') return [{ rows: place(ARMOR[r]), pal: TIER_PAL[r], rarity: r }];
  if (slot === 'boots') return [{ rows: place(BOOTS[r]), pal: TIER_PAL[r], rarity: r }];
  return [{ rows: place(AMULET), pal: { y: '#ffc23d', g: RARITY[r].color }, rarity: r }];
}

function crop(rows: Rows, slot: keyof typeof CROP): Rows {
  const { from, to } = CROP[slot];
  return rows.slice(from, to).map((r) => r.slice(CROP_LEFT, CROP_RIGHT));
}

/** The hero's body part wearing this slot's piece, sized to fit `box` px. Null for held slots (they show the MCP icon). */
export function WornPiece({ slot, rarity, box, hero }: { slot: EquipSlotId; rarity: Rarity; box: number; hero?: HeroInfo }) {
  if (slot === 'weapon' || slot === 'offhand') return null;
  const bodyPal = bodyPalette(hero);
  const look = hero && hero.rank !== '견습' ? CLASS_LOOK[hero.cls] : null;
  const layers: LayerSpec[] = [
    { rows: BODY, pal: bodyPal },
    ...(look?.marks ?? []).map((m) => ({ rows: place(m), pal: bodyPal })),
    ...pieceLayers(slot, rarity, hero),
  ];
  const height = CROP[slot].to - CROP[slot].from;
  const scale = Math.max(2, Math.floor(box / Math.max(height, CROP_RIGHT - CROP_LEFT)));
  return (
    <div style={{ position: 'relative', width: (CROP_RIGHT - CROP_LEFT) * scale, height: height * scale }}>
      {layers.map((l, i) => (
        <div key={i} className={l.rarity ? effectClass(l.rarity) : undefined} style={{ position: 'absolute', inset: 0 }}>
          <PixelArt rows={crop(l.rows, slot)} scale={scale} pal={l.pal} />
        </div>
      ))}
    </div>
  );
}

/** Hero box is 192×264 px (16×22 cells at scale 12). Parent positions it and applies the idle bob. */
export function HeroFigure({ equipment, hero, stage }: { equipment: readonly EquipSlot[]; hero?: HeroInfo; stage?: StageKind | null }) {
  const legendary = equipment.some((s) => s.item?.rarity === 'legendary');
  const label = hero ? `${heroClassLabel(hero)}, ${heroLabel(equipment)}` : heroLabel(equipment);
  return (
    <div role="img" aria-label={label} style={{ position: 'relative', width: GRID_W * HERO_SCALE, height: GRID_H * HERO_SCALE }}>
      {heroLayers(equipment, hero, stage ?? null).map((l, i) => (
        <Layer key={i} rows={l.rows} pal={l.pal} rarity={l.rarity} />
      ))}
      {equipment.map((slot) => (
        <Held key={slot.slot} slot={slot} />
      ))}
      {legendary && <Sparkles />}
    </div>
  );
}
