// Pixel data and layer order of the main character, without any rendering (docs/sheet-mapping.md 「본체 캐릭터」).
import { CLASS_BADGE, type EquipSlot, type EquipSlotId, type HeroInfo, type PartyClass, type Rarity, type StageKind } from '@harness-craft/sheet';

import { RARITY } from './theme';

export type Palette = Readonly<Record<string, string>>;
export type Rows = readonly string[];

/** Hero grid is 16×22 cells; every layer below uses the same grid ('.' = transparent). */
export const HERO_SCALE = 12;
export const GRID_W = 16;
export const GRID_H = 22;

export const BODY: Rows = [
  '................', '................', '.....hhhhhh.....', '....hhhhhhhh....',
  '...hhSSSSSShh...', '...SSKKSSKKSS...', '...SSSSSSSSSS...', '....SSRSSRSS....',
  '......SSSS......', '.....CCCCCC.....', '....CCCCCCCC....', '...SCCCCCCCCS...',
  '...SCCCCCCCCS...', '....CCCCCCCC....', '....CCCCCCCC....', '.....CCCCCC.....',
  '.....PPPPPP.....', '.....PP..PP.....', '.....PP..PP.....', '.....SS..SS.....',
  '................', '................',
];
const BODY_PAL: Palette = { h: '#7a5230', S: '#f2c9a0', K: '#1a1626', R: '#ff9ad0', C: '#d9cdb4', P: '#4a4458' };

/** Per-tier rows, top-aligned at `top` (grid row). */
type Piece = { top: number; rows: Rows };

const HELMET: Readonly<Record<Rarity, Piece>> = {
  // bandana with a knot
  common: { top: 2, rows: ['.....XXXXXX.....', '....XXXXXXXX.X..', '.............XX.'] },
  // iron helm with cheek guards
  rare: { top: 1, rows: ['......XXXX......', '....XxXXXXXX....', '...XxXXXXXXXX...', '...XX......XX...'] },
  // horned helm
  epic: { top: 0, rows: ['..n..........n..', '..nn..XXXX..nn..', '...nXxXXXXXXn...', '...XxXXXXXXXX...', '...XX......XX...'] },
  // crown with gems
  legendary: { top: 0, rows: ['....Y..YY..Y....', '....YY.YY.YY....', '....YgYYYYgY....', '....xxxxxxxx....'] },
};

export const ARMOR: Readonly<Record<Rarity, Piece>> = {
  // leather vest over the tunic
  common: { top: 9, rows: ['.....XX..XX.....', '....XXX..XXX....', '....XXXXXXXX....', '....XXXXXXXX....', '....XXXXXXXX....', '....tttttttt....'] },
  // plate with pauldrons
  rare: { top: 9, rows: ['.....XXXXXX.....', '...XxXXXXXXxX...', '....XXXXXXXX....', '....XXxxXXXX....', '....XXXXXXXX....', '....tttttttt....', '.....XXXXXX.....'] },
  // spiked plate with gold trim
  epic: { top: 9, rows: ['...n.XXXXXX.n...', '...XxXXXXXXxX...', '....XyXXXXyX....', '....XyXxxXyX....', '....XyXXXXyX....', '....tttttttt....', '.....XXXXXX.....'] },
  // gold plate with a gem; the cape is drawn behind the body (CAPE)
  legendary: { top: 9, rows: ['...y.XXXXXX.y...', '...XxXXXXXXxX...', '....XyXXXXyX....', '....XyXggXyX....', '....XyXXXXyX....', '....tttttttt....', '.....XXXXXX.....'] },
};

const CAPE: Piece = {
  top: 9,
  rows: ['....cccccccc....', '...cccccccccc...', '..cccccccccccc..', '..cccccccccccc..', '..cccccccccccc..', '..cccccccccccc..',
    '.cccccccccccccc.', '.cccccccccccccc.', '.cccccccccccccc.', '.cccccccccccccc.', '..cc........cc..'],
};

export const BOOTS: Readonly<Record<Rarity, Piece>> = {
  common: { top: 19, rows: ['.....XX..XX.....'] },
  rare: { top: 18, rows: ['.....XX..XX.....', '....XXX..XXX....'] },
  epic: { top: 17, rows: ['.....yy..yy.....', '.....XX..XX.....', '....XXX..XXX....'] },
  legendary: { top: 17, rows: ['.....yy..yy.....', '..w..XX..XX..w..', '.ww.XXX..XXX.ww.'] },
};

/** Necklace; only the gem colour changes with rarity. */
export const AMULET: Piece = { top: 9, rows: ['.....y....y.....', '......y..y......', '.......gg.......'] };

export const TIER_PAL: Readonly<Record<Rarity, Palette>> = {
  common: { X: '#8a5a34', x: '#b07a4a', t: '#5a3a20' },
  rare: { X: '#9aa3ad', x: '#eef3f8', t: '#2f6fd6' },
  epic: { X: '#7d4bd1', x: '#c49bff', y: '#ffc23d', n: '#f6f1e6', t: '#3a2370' },
  legendary: { X: '#ffc23d', x: '#fff3c4', y: '#ff8c42', g: '#ff5d73', t: '#b07a1a', w: '#f6f1e6', Y: '#ffc23d', c: '#d6324a' },
};

/** Where held items sit relative to the hero box, in px (icons are 8×8 at scale 6). */
export const HELD_SCALE = 6;
export const HELD_POS: Readonly<Record<'weapon' | 'offhand', { left: number; top: number }>> = {
  weapon: { left: 132, top: 108 },
  offhand: { left: 8, top: 114 },
};

/** Body points the slot connectors aim at, in hero-box px. */
export const HERO_ANCHORS: Readonly<Record<EquipSlotId, { x: number; y: number }>> = {
  helmet: { x: 102, y: 30 },
  armor: { x: 102, y: 150 },
  offhand: { x: 32, y: 138 },
  boots: { x: 78, y: 230 },
  accessory: { x: 102, y: 128 },
  weapon: { x: 156, y: 132 },
};

export function place(piece: Piece): Rows {
  const blank = '.'.repeat(GRID_W);
  return Array.from({ length: GRID_H }, (_, y) => piece.rows[y - piece.top] ?? blank);
}

/* ---- Class outfit (main model) and rank (level) ---- */

type ClassLook = {
  /** Overrides of BODY_PAL plus colours used by this class's pieces. */
  pal: Palette;
  /** Worn from 정식 on. */
  head: Piece;
  /**
   * How an equipped helmet shows on the class headgear: a band in the helmet's rarity colours (TRIM_PAL), plus a
   * legendary extra. null = the class wears the helmet pieces themselves (전사: iron helm, horned helm, crown).
   */
  trim: { band: Piece; legendary: Piece | null } | null;
  /** Always worn from 정식 on (robe skirt, mask, beard). */
  marks: readonly Piece[];
};

const ROBE_SKIRT: Piece = { top: 15, rows: ['....CCCCCCCC....', '....CCCCCCCC....', '...CCCCCCCCCC...', '...CCCCCCCCCC...'] };
const HOOD: Piece = { top: 2, rows: ['.....OOOOOO.....', '....OOOOOOOO....', '...OO......OO...', '...O........O...'] };
const HOOD_BAND: Piece = { top: 3, rows: ['....XXXggXXX....'] };

/** Helmet colours when worn as a band on class headgear. */
const TRIM_PAL: Readonly<Record<Rarity, Palette>> = {
  common: { X: '#8a5a34', g: '#b07a4a' },
  rare: { X: '#c3cad2', g: '#3b9cff' },
  epic: { X: '#7d4bd1', g: '#ffc23d' },
  legendary: { X: '#ffc23d', g: '#ff5d73', Y: '#ffc23d' },
};

/** Throne-room stage (Claude Max, ChatGPT Pro): red mantle with an ermine collar and gold hem. */
const ROYAL_CAPE: Piece = {
  top: 9,
  rows: ['....eeeeeeee....', '...ekeekeekee...', '..cccccccccccc..', '..cccccccccccc..', '..cccccccccccc..', '..cccccccccccc..',
    '.cccccccccccccc.', '.cccccccccccccc.', '.cccccccccccccc.', '.yyyyyyyyyyyyyy.', '..cc........cc..'],
};
const ROYAL_PAL: Palette = { c: '#a0182e', e: '#f6f1e6', k: '#1a1626', y: '#ffc23d' };

export const CLASS_LOOK: Readonly<Record<PartyClass, ClassLook>> = {
  마법사: {
    pal: { C: '#4b3bbf', P: '#2e2470', W: '#4b3bbf', w: '#6a5ae0', y: '#ffc23d' },
    head: { top: 0, rows: ['.......WW.......', '......WwWW......', '.....WWyWWW.....', '....WWWWwWWW....', '..WWWWWWWWWWWW..'] },
    // band round the hat; a legendary helmet turns the tip into a gold star
    trim: { band: { top: 3, rows: ['....XXXggXXX....'] }, legendary: { top: 0, rows: ['.......YY.......', '......YgYY......'] } },
    marks: [ROBE_SKIRT],
  },
  궁수: {
    pal: { C: '#2f8f5f', P: '#5a3a20', O: '#1f6b45', q: '#7a5230' },
    head: HOOD,
    // circlet over the hood; legendary adds a feather
    trim: { band: HOOD_BAND, legendary: { top: 0, rows: ['............Y...', '...........YY...', '...........Y....'] } },
    marks: [{ top: 9, rows: ['..........q.....', '.........q......', '........q.......', '.......q........'] }],
  },
  도적: {
    pal: { C: '#2a2a3a', P: '#1a1a26', O: '#3a3550', M: '#3a3550' },
    head: HOOD,
    // legendary: gold clasps on the mask
    trim: { band: HOOD_BAND, legendary: { top: 7, rows: ['...Y........Y...'] } },
    marks: [{ top: 7, rows: ['....MMMMMMMM....'] }],
  },
  현자: {
    pal: { C: '#e8e2d0', P: '#b8ad90', h: '#f6f1e6', B: '#f6f1e6', y: '#ffc23d' },
    head: { top: 2, rows: ['.....yyyyyy.....'] },
    // the circlet itself takes the helmet's colours; legendary adds a halo
    trim: { band: { top: 2, rows: ['.....XXggXX.....'] }, legendary: { top: 0, rows: ['.....YYYYYY.....'] } },
    marks: [ROBE_SKIRT, { top: 7, rows: ['....BBBBBBBB....', '.....BBBBBB.....', '......BBBB......'] }],
  },
  전사: {
    pal: { C: '#b8323f', P: '#4a4458', R: '#d6324a' },
    head: { top: 3, rows: ['....RRRRRRRR....', '............RR..'] },
    trim: null,
    marks: [],
  },
};

/** Diagonal sash in the second class's colour (both tools used). */
const SASH: Piece = { top: 9, rows: ['....ss..........', '.....ss.........', '......ss........', '.......ss.......', '........ss......', '.........ss.....'] };

/** Capes use a darker shade of the class colour so they sit behind the outfit. */
function shade(hex: string, factor: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 0xff) * factor).toString(16).padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export type LayerSpec = { rows: Rows; pal: Palette; rarity?: Rarity };

/**
 * Everything on the head. 견습 and 전사 wear the helmet pieces (bandana → crown) or, empty-headed, the class head;
 * other classes always keep their headgear, and a helmet adds a band in its rarity colours (legendary: an extra).
 */
export function headLayers(hero: HeroInfo | undefined, helmet: Rarity | null): LayerSpec[] {
  const look = hero && hero.rank !== '견습' ? CLASS_LOOK[hero.cls] : null;
  if (!look || !look.trim) {
    if (helmet) return [{ rows: place(HELMET[helmet]), pal: TIER_PAL[helmet], rarity: helmet }];
    return look ? [{ rows: place(look.head), pal: bodyPalette(hero) }] : [];
  }
  const out: LayerSpec[] = [{ rows: place(look.head), pal: bodyPalette(hero) }];
  if (helmet) {
    out.push({ rows: place(look.trim.band), pal: TRIM_PAL[helmet], rarity: helmet });
    if (helmet === 'legendary' && look.trim.legendary) out.push({ rows: place(look.trim.legendary), pal: TRIM_PAL.legendary, rarity: helmet });
  }
  return out;
}

export function bodyPalette(hero: HeroInfo | undefined): Palette {
  if (!hero || hero.rank === '견습') return BODY_PAL;
  const look = CLASS_LOOK[hero.cls];
  const pal: Record<string, string> = { ...BODY_PAL, ...look.pal };
  if (hero.rank === '각성') pal.K = CLASS_BADGE[hero.cls];
  return pal;
}

export function heroClassLabel(hero: HeroInfo): string {
  return hero.secondary ? `${hero.rank} ${hero.cls} / ${hero.secondary}` : `${hero.rank} ${hero.cls}`;
}

/** Every layer of the dressed hero, back to front. The sheet (hero.tsx) and the README card (card.tsx) both draw this. */
export function heroLayers(equipment: readonly EquipSlot[], hero: HeroInfo | undefined, stage: StageKind | null): LayerSpec[] {
  const tier = (id: EquipSlotId): Rarity | null => equipment.find((s) => s.slot === id)?.item?.rarity ?? null;
  const armor = tier('armor');
  const boots = tier('boots');
  const accessory = tier('accessory');
  const dressed = hero !== undefined && hero.rank !== '견습';
  const bodyPal = bodyPalette(hero);
  const out: LayerSpec[] = [];
  if (armor === 'legendary') out.push({ rows: place(CAPE), pal: TIER_PAL.legendary });
  else if (stage === 'throne') out.push({ rows: place(ROYAL_CAPE), pal: ROYAL_PAL });
  else if (hero && (hero.rank === '숙련' || hero.rank === '각성')) out.push({ rows: place(CAPE), pal: { c: shade(CLASS_BADGE[hero.cls], 0.55) } });
  out.push({ rows: BODY, pal: bodyPal });
  if (dressed) out.push(...CLASS_LOOK[hero.cls].marks.map((m) => ({ rows: place(m), pal: bodyPal })));
  if (boots) out.push({ rows: place(BOOTS[boots]), pal: TIER_PAL[boots], rarity: boots });
  if (armor) out.push({ rows: place(ARMOR[armor]), pal: TIER_PAL[armor], rarity: armor });
  if (accessory) out.push({ rows: place(AMULET), pal: { y: '#ffc23d', g: RARITY[accessory].color }, rarity: accessory });
  out.push(...headLayers(hero, tier('helmet')));
  if (dressed && hero.secondary) out.push({ rows: place(SASH), pal: { s: CLASS_BADGE[hero.secondary] } });
  return out;
}
