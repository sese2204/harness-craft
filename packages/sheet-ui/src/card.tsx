// README card: the sheet's highlights as one SVG (docs/card-spec.md). GitHub shows it through <img>, so there is no script,
// no external resource and no foreignObject; motion is CSS only and the still frame is already complete.
import type { ReactNode } from 'react';
import { CLASS_BADGE, type EquipSlot, type HeroRank, type Origin, type PartyMember, type SheetModel } from '@harness-craft/sheet';

import { GRID_H, GRID_W, HELD_POS, HELD_SCALE, HERO_SCALE, heroClassLabel, heroLayers, type Palette, type Rows } from './heroLayers';
import { ICONS, PAL, PARTY_ROWS, partyPalette } from './pixel';
import { StageScene } from './stage';
import { COLOR, RARITY, formatCompact } from './theme';

export const CARD_W = 840;
export const CARD_H = 400;

/** Stage window: a crop of the sheet's 322×394 stage scene, starting at SCENE_TOP. */
const WINDOW = { x: 12, y: 12, w: 322, h: 376 };
const SCENE_TOP = 18;
const HERO_AT = { x: 65, y: 64 };
const COMPANION_SCALE = 5;
/** One row in front of the hero, each over its name plate. */
const COMPANION = { step: 80.5, y: 313, plateY: 366 };
const INFO = { x: 354, w: 462 };

const FRAME: Readonly<Record<HeroRank, { edge: string; light: string }>> = {
  견습: { edge: '#5a3a20', light: '#8a5a34' },
  정식: { edge: '#6b7480', light: '#c3cad2' },
  숙련: { edge: '#6a2fb8', light: '#b05cff' },
  각성: { edge: '#a86f00', light: '#ffc23d' },
};
const SOURCE_NAME: Readonly<Record<Origin, string>> = { claude: 'Claude Code', codex: 'Codex', pi: 'Pi' };

const CSS = `
.px{font-family:'Press Start 2P','NeoDunggeunmo',monospace}
.kr{font-family:'NeoDunggeunmo','Apple SD Gothic Neo','Malgun Gothic',monospace}
.bob{animation:bob 1.6s steps(2) infinite}
.hop{animation:hop 8s infinite}
.cheer{animation:cheer 8s infinite}
.swing{transform-box:fill-box;transform-origin:0 100%;animation:swing 8s infinite}
.slash{opacity:0;animation:slash 8s steps(1) infinite}
.blink{opacity:0;animation:blink 4.3s steps(1) infinite}
.fill{transform-box:fill-box;transform-origin:0 50%;animation:fill 1.4s cubic-bezier(.2,.8,.2,1) backwards}
.glow{animation:glow 1.2s steps(1) infinite}
.aura{animation:aura 1.8s steps(3) infinite}
.flame{animation:aura .5s steps(2) infinite}
.cast{opacity:0;animation:cast 8s infinite}
.spark{opacity:0;animation:rise 2.6s steps(6) infinite}
.shine{opacity:0;animation:shine 8s 1.5s infinite}
@keyframes bob{50%{transform:translateY(-4px)}}
@keyframes hop{0%,58%,70%,100%{transform:none}62%{transform:translate(4px,-14px)}66%{transform:translate(6px,0)}}
@keyframes cheer{0%,68%,72%,76%,100%{transform:none}70%,74%{transform:translateY(-10px)}}
@keyframes swing{0%,57%,72%,100%{transform:none}61%{transform:rotate(-40deg)}65%,68%{transform:rotate(62deg)}}
@keyframes slash{0%,100%{opacity:0}64%{opacity:1}68%{opacity:0}}
@keyframes blink{0%,100%{opacity:0}94%{opacity:1}97%{opacity:0}}
@keyframes fill{from{transform:scaleX(0)}}
@keyframes glow{50%{opacity:.35}}
@keyframes aura{50%{opacity:.55}}
@keyframes rise{0%{opacity:0;transform:none}20%{opacity:1}100%{opacity:0;transform:translateY(-36px)}}
@keyframes shine{0%{opacity:.16;transform:translateX(-160px)}22%{opacity:.16;transform:translateX(960px)}23%,100%{opacity:0;transform:translateX(960px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`.trim();

/** One path per colour, horizontal runs merged, in cell units. */
function pixelPaths(rows: Rows, pal: Palette): Array<readonly [string, string]> {
  const byColor = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x] as string;
      let end = x + 1;
      while (row[end] === ch) end += 1;
      const color = ch === '.' ? undefined : pal[ch];
      if (color) byColor.set(color, `${byColor.get(color) ?? ''}M${x} ${y}h${end - x}v1H${x}z`);
      x = end;
    }
  });
  return [...byColor];
}

/** `outline` draws a pulsing edge behind the sprite; strokes work in every browser, CSS filters on SVG groups do not. */
function Pixels({ rows, pal, outline }: { rows: Rows; pal: Palette; outline?: string }) {
  const paths = pixelPaths(rows, pal);
  return (
    <>
      {outline && <path className="glow" d={paths.map(([, d]) => d).join('')} fill={outline} stroke={outline} strokeWidth={0.4} />}
      {paths.map(([color, d]) => <path key={color} d={d} fill={color} />)}
    </>
  );
}

function glowOf(slot: EquipSlot | undefined): string | undefined {
  const rarity = slot?.item?.rarity;
  return rarity === 'epic' || rarity === 'legendary' ? RARITY[rarity].color : undefined;
}

function HeldItem({ slot }: { slot: EquipSlot | undefined }) {
  if (!slot?.item || (slot.slot !== 'weapon' && slot.slot !== 'offhand')) return null;
  const pos = HELD_POS[slot.slot];
  return (
    <g transform={`translate(${pos.left} ${pos.top})`}>
      <g className={slot.slot === 'weapon' ? 'swing' : undefined}>
        <g transform={`scale(${HELD_SCALE})`}>
          <Pixels rows={ICONS[slot.item.icon]} pal={PAL} outline={glowOf(slot)} />
        </g>
      </g>
    </g>
  );
}

const SLASH: Rows = ['XXX.....', '..xXX...', '....xXX.', '.....xXX', '......XX', '......XX', '.....xXX', '....xXX.', '..xXX...', 'XXX.....'];
const SPARKS = [[8, 64, 0, 6], [178, 52, 0.7, 6], [170, 196, 1.3, 4], [16, 204, 1.9, 4], [92, 4, 2.4, 4]] as const;

function Hero({ model }: { model: SheetModel }) {
  const { equipment, hero } = model;
  const slot = (id: EquipSlot['slot']) => equipment.find((s) => s.slot === id);
  const weapon = slot('weapon')?.item;
  const layers = heroLayers(equipment, hero, model.stage?.kind ?? null);
  return (
    <g transform={`translate(${HERO_AT.x} ${HERO_AT.y})`}>
      <g className="hop">
        <g className="bob">
          <g transform={`scale(${HERO_SCALE})`}>
            {layers.map((l, i) => (
              <Pixels key={i} rows={l.rows.slice(0, GRID_H)} pal={l.pal} outline={l.rarity === 'epic' || l.rarity === 'legendary' ? RARITY[l.rarity].color : undefined} />
            ))}
            {/* closed eyelids over the two 2-cell eyes of BODY */}
            <path className="blink" d="M5 5h2v1H5zM9 5h2v1H9z" fill="#d9a77c" />
          </g>
          <HeldItem slot={slot('offhand')} />
          <HeldItem slot={slot('weapon')} />
        </g>
      </g>
      {weapon && (
        <g className="slash" transform={`translate(${GRID_W * HERO_SCALE - 16} 96) scale(8)`}>
          <Pixels rows={SLASH} pal={{ X: '#fff3c4', x: RARITY[weapon.rarity].color }} />
        </g>
      )}
      {equipment.some((s) => s.item?.rarity === 'legendary') &&
        SPARKS.map(([x, y, delay, size]) => (
          <rect key={x} className="spark" style={{ animationDelay: `${delay}s` }} x={x} y={y} width={size} height={size} fill={COLOR.sparkle} />
        ))}
    </g>
  );
}

/** The hero shouts one of the top skills on every swing, in turn. */
const CAST_SKILLS = 3;
const SWING_S = 8;

/** Shown from just before the hop (56% of a swing cycle) to after the cheer; hidden while the others take their turn. */
function castKeyframes(count: number): string {
  const at = (percent: number) => `${(percent / count).toFixed(2)}%`;
  return `@keyframes cast{0%,${at(55)}{opacity:0;transform:translateY(10px)}${at(57)}{opacity:1;transform:translateY(-3px)}${at(59)},${at(82)}{opacity:1;transform:none}${at(85)},100%{opacity:0;transform:translateY(-6px)}}`;
}

function Casts({ model }: { model: SheetModel }) {
  const skills = model.skills.shown.slice(0, CAST_SKILLS);
  if (skills.length === 0) return null;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: castKeyframes(skills.length) }} />
      {skills.map((skill, i) => {
        const name = clip(skill.name, 24);
        const w = columns(name) * 7 + 84;
        const color = RARITY[skill.rarity].color;
        return (
          <g key={skill.name} className="cast" style={{ animationDuration: `${SWING_S * skills.length}s`, animationDelay: `${SWING_S * i}s` }}>
            <g transform={`translate(${Math.round((WINDOW.w - w) / 2)} ${SCENE_TOP + 6})`}>
              <rect width={w} height={26} fill={COLOR.ink} stroke={color} strokeWidth={2} />
              <path d={`M${w / 2 - 6} 27h12v4h-4v4h-4v-4h-4z`} fill={color} />
              <g transform="translate(7 5) scale(2)">
                <Pixels rows={ICONS[skill.icon]} pal={PAL} />
              </g>
              <text className="kr" x={29} y={18} fontSize={14} fill={color}>{name}</text>
              <text className="kr" x={w - 8} y={18} fontSize={14} fill={COLOR.text} textAnchor="end">시전!</text>
            </g>
          </g>
        );
      })}
    </>
  );
}

function Ground({ model }: { model: SheetModel }) {
  const rarities = model.equipment.map((s) => s.item?.rarity);
  const fullSet = rarities.every((r) => r === 'epic' || r === 'legendary');
  const awakened = model.hero.rank === '각성';
  const aura = awakened ? CLASS_BADGE[model.hero.cls] : rarities.includes('legendary') ? COLOR.gold : null;
  return (
    <>
      {aura && (
        <>
          <radialGradient id="aura">
            <stop offset="0" stopColor={aura} stopOpacity=".7" />
            <stop offset="1" stopColor={aura} stopOpacity="0" />
          </radialGradient>
          <ellipse className="aura" cx={161} cy={311} rx={96} ry={26} fill="url(#aura)" />
        </>
      )}
      <ellipse cx={161} cy={313} rx={65} ry={5} fill={COLOR.ink} />
      {fullSet && <ellipse className="glow" cx={161} cy={311} rx={75} ry={11} fill="none" stroke={RARITY.epic.color} strokeWidth={3} strokeDasharray="8 5" />}
    </>
  );
}

function Companion({ member, index }: { member: PartyMember; index: number }) {
  const center = COMPANION.step * (index + 0.5);
  return (
    <g transform={`translate(${center - 20} ${COMPANION.y})`}>
      <ellipse cx={20} cy={50} rx={18} ry={3} fill={COLOR.ink} />
      <g className="cheer" style={{ animationDelay: `${index * 0.12}s` }}>
        <g transform={`scale(${COMPANION_SCALE})`}>
          <Pixels rows={PARTY_ROWS} pal={partyPalette(member)} />
        </g>
      </g>
      <text className="kr" x={20} y={65} fontSize={12} fill={COLOR.text} textAnchor="middle">{clip(memberName(member.name), 13)}</text>
      {member.uses > 0 && <text className="kr" x={20} y={77} fontSize={11} fill={member.badge} textAnchor="middle">{`${formatCompact(member.uses)}회`}</text>}
    </g>
  );
}

/** The model prefix is dropped: the outfit already shows the model, and the plate is narrow. */
function memberName(name: string): string {
  return name.replace(/^(?:opus|sonnet|haiku)-(?=.)/, '');
}

function Bar({ x, y, w, h, value, color, delay }: { x: number; y: number; w: number; h: number; value: number; color: string; delay: number }) {
  const inner = Math.round((w - 4) * Math.min(1, Math.max(0, value)));
  return (
    <>
      <rect x={x} y={y} width={w} height={h} fill={COLOR.ink} stroke={COLOR.border} strokeWidth={2} />
      <g className="fill" style={{ animationDelay: `${delay}s` }}>
        <rect x={x + 2} y={y + 2} width={inner} height={h - 4} fill={color} />
        <rect x={x + 2} y={y + h - 4} width={inner} height={2} fill="#000" opacity={0.25} />
      </g>
    </>
  );
}

function Gauge({ label, y, value, amount, color, delay }: { label: string; y: number; value: number; amount: string; color: string; delay: number }) {
  return (
    <>
      <text className="px" x={INFO.x} y={y + 11} fontSize={9} fill={color}>{label}</text>
      <Bar x={INFO.x + 36} y={y} w={336} h={13} value={value} color={color} delay={delay} />
      <text className="px" x={INFO.x + INFO.w} y={y + 11} fontSize={9} fill={COLOR.muted} textAnchor="end">{amount}</text>
    </>
  );
}

function Stats({ model }: { model: SheetModel }) {
  return model.stats.map((s, i) => {
    const x = INFO.x + (i % 2) * 238;
    const y = 138 + Math.floor(i / 2) * 22;
    return (
      <g key={s.key}>
        <text className="kr" x={x} y={y + 11} fontSize={14} fill={COLOR.soft}>{s.name}</text>
        <Bar x={x + 98} y={y} w={92} h={12} value={s.value / 100} color={COLOR.green} delay={0.5 + i * 0.1} />
        <text className="px" x={x + 224} y={y + 11} fontSize={10} fill={COLOR.gold} textAnchor="end">{s.value}</text>
      </g>
    );
  });
}

const columnsOf = (ch: string): number => ((ch.codePointAt(0) ?? 0) > 0x10ff ? 2 : 1);
/** Width in half-width columns; Hangul and other wide characters take two. */
const columns = (text: string): number => [...text].reduce((n, ch) => n + columnsOf(ch), 0);

/** Cuts to `max` half-width columns. */
function clip(text: string, max: number): string {
  let width = 0;
  let out = '';
  for (const ch of text) {
    const w = columnsOf(ch);
    if (width + w > max) return `${out.slice(0, -1)}…`;
    width += w;
    out += ch;
  }
  return out;
}

const SKILLS_SHOWN = 8;

/** Two columns of skills by name, the owner's picks (starred) before the most used: the part of the harness its owner made. */
function Skills({ model, rowH }: { model: SheetModel; rowH: number }) {
  const shown = model.skills.shown.slice(0, SKILLS_SHOWN);
  return (
    <>
      <text className="px" x={INFO.x} y={226} fontSize={10} fill={COLOR.gold}>SKILLS</text>
      <text className="kr" x={INFO.x + INFO.w} y={226} fontSize={12} fill={COLOR.dim} textAnchor="end">{`${shown.length} / ${model.skills.total}`}</text>
      {shown.length === 0 && <text className="kr" x={INFO.x} y={256} fontSize={14} fill={COLOR.dim}>아직 배운 스킬이 없음</text>}
      {shown.map((skill, i) => {
        const x = INFO.x + (i % 2) * 238;
        const y = 236 + Math.floor(i / 2) * rowH;
        const color = RARITY[skill.rarity].color;
        const glow = skill.rarity === 'epic' || skill.rarity === 'legendary';
        return (
          <g key={skill.name}>
            {glow && <rect className="glow" x={x - 1} y={y - 1} width={26} height={26} fill="none" stroke={color} strokeWidth={2} />}
            <rect x={x + 2} y={y + 2} width={20} height={20} fill={COLOR.well} stroke={color} strokeWidth={2} />
            <g transform={`translate(${x + 4} ${y + 4}) scale(2)`}>
              <Pixels rows={ICONS[skill.icon]} pal={PAL} />
            </g>
            {skill.featured && (
              <g transform={`translate(${x + 17} ${y - 3})`}>
                <Pixels rows={ICONS.star} pal={PAL} />
              </g>
            )}
            <text className="kr" x={x + 31} y={y + 17} fontSize={14} fill={COLOR.text}>{clip(skill.name, 21)}</text>
            {skill.uses > 0 && <text className="kr" x={x + 224} y={y + 17} fontSize={12} fill={color} textAnchor="end">{formatCompact(skill.uses)}</text>}
          </g>
        );
      })}
    </>
  );
}

function Header({ model }: { model: SheetModel }) {
  const handle = `@${model.handle}`;
  const size = Math.min(18, Math.max(9, Math.floor(330 / [...handle].length)));
  const title = `✦ ${model.title} ✦`;
  const titleW = [...title].length * 14 - 14;
  const right = INFO.x + INFO.w;
  return (
    <>
      <text className="px" x={INFO.x} y={42} fontSize={size} fill={COLOR.text}>{handle}</text>
      <text className="px" x={right} y={42} fontSize={18} fill={COLOR.gold} textAnchor="end">{`LV.${model.level.level}`}</text>
      <text className="kr" x={INFO.x} y={70} fontSize={16} fill={CLASS_BADGE[model.hero.cls]}>{heroClassLabel(model.hero)}</text>
      <rect x={right - titleW + 2} y={56} width={titleW} height={22} fill={COLOR.ink} />
      <rect x={right - titleW} y={54} width={titleW} height={22} fill={COLOR.pink} />
      <text className="kr" x={right - titleW / 2} y={70} fontSize={14} fill={COLOR.page} textAnchor="middle">{title}</text>
    </>
  );
}

function Frame({ rank }: { rank: HeroRank }) {
  const { edge, light } = FRAME[rank];
  const corners: ReactNode[] = [[0, 0], [CARD_W - 12, 0], [0, CARD_H - 12], [CARD_W - 12, CARD_H - 12]].map(([x, y]) => (
    <rect key={`${x}:${y}`} x={x} y={y} width={12} height={12} fill={light} stroke={COLOR.ink} strokeWidth={2} />
  ));
  return (
    <>
      <rect x={4} y={4} width={CARD_W - 8} height={CARD_H - 8} fill="none" stroke={edge} strokeWidth={6} />
      <rect x={3} y={3} width={CARD_W - 6} height={CARD_H - 6} fill="none" stroke={light} strokeWidth={2} />
      {corners}
    </>
  );
}

export interface ProfileCardProps {
  model: SheetModel;
  /** Print MCP names too. Off by default: server names often carry a company name, and the card is for a public page. */
  names: boolean;
  /** `@font-face` rules with data URIs. */
  fontCss: string;
  /** One complete frame without motion, for raster export. */
  still?: boolean;
}

export function ProfileCard({ model, names, fontCss, still = false }: ProfileCardProps) {
  const { level, mana } = model;
  const footer = [...model.sources.map((s) => SOURCE_NAME[s]), `스킬 ${model.skills.total}`, `파티 ${model.party.total}`].join(' · ');
  const mcp = names ? model.equipment.flatMap((s) => (s.item ? [s.item.name] : [])).join(' · ') : '';
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={CARD_W} height={CARD_H} viewBox={`0 0 ${CARD_W} ${CARD_H}`} role="img" shapeRendering="crispEdges">
      <title>{`@${model.handle} · LV.${level.level} ${heroClassLabel(model.hero)} · ${model.title}`}</title>
      <style dangerouslySetInnerHTML={{ __html: `${fontCss}\n${CSS}${still ? '\n*{animation:none!important}' : ''}` }} />
      <rect width={CARD_W} height={CARD_H} fill={COLOR.panel} />
      <svg x={WINDOW.x} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} viewBox={`0 ${SCENE_TOP} ${WINDOW.w} ${WINDOW.h}`}>
        <rect y={SCENE_TOP} width={WINDOW.w} height={WINDOW.h} fill={COLOR.well} />
        {model.stage && <StageScene kind={model.stage.kind} flameClass="flame" />}
        <Ground model={model} />
        <Hero model={model} />
        {model.party.members.length > 0 && <rect y={COMPANION.plateY} width={WINDOW.w} height={SCENE_TOP + WINDOW.h - COMPANION.plateY} fill={COLOR.ink} opacity={0.82} />}
        {model.party.members.map((m, i) => ({ m, i })).reverse().map(({ m, i }) => <Companion key={m.name} member={m} index={i} />)}
        <Casts model={model} />
      </svg>
      <rect x={WINDOW.x + WINDOW.w} y={WINDOW.y} width={3} height={WINDOW.h} fill={COLOR.border} />
      <Header model={model} />
      <Gauge label="EXP" y={mana ? 88 : 98} value={level.progress} amount={`${Math.round(level.progress * 100)}%`} color={COLOR.green} delay={0.2} />
      {mana && <Gauge label="MP" y={110} value={mana.fill} amount={formatCompact(mana.tokens)} color={COLOR.blue} delay={0.35} />}
      <Stats model={model} />
      <Skills model={model} rowH={mcp ? 29 : 32} />
      {mcp && <text className="kr" x={INFO.x} y={365} fontSize={12} fill={COLOR.soft}>{clip(`MCP  ${mcp}`, 76)}</text>}
      <text className="kr" x={INFO.x} y={382} fontSize={12} fill={COLOR.dim}>{footer}</text>
      <text className="kr" x={INFO.x + INFO.w} y={382} fontSize={12} fill={COLOR.dim} textAnchor="end">{`harness-craft · ${model.updatedAt}`}</text>
      {model.hero.rank === '각성' && <path className="shine" d={`M0 0h50l-70 ${CARD_H}h-50z`} fill="#fff" />}
      <Frame rank={model.hero.rank} />
    </svg>
  );
}
