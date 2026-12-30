// Character sheet model produced by toSheet() (docs/sheet-mapping.md v1).
import type { HarnessProfile } from '@harness-craft/schema';

export type { HarnessProfile };

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type IconName = 'sword' | 'shield' | 'potion' | 'book' | 'gear' | 'scroll' | 'star' | 'eye' | 'key' | 'bolt';

export type Origin = 'claude' | 'codex' | 'pi';

export type HiddenKind = 'mcp' | 'skills' | 'agents' | 'hooks';

/** What the owner chose to publish. Hidden keys come from listEntries() (`hookKey()` for hooks). */
export interface Visibility {
  handle: string;
  showDescriptions: boolean;
  hidden: Readonly<Record<HiddenKind, readonly string[]>>;
  /** Skills shown before the most used ones, in this order. */
  featured?: readonly string[] | undefined;
}

export type EquipSlotId = 'helmet' | 'armor' | 'offhand' | 'weapon' | 'accessory' | 'boots';

export interface EquipItem {
  name: string;
  icon: IconName;
  rarity: Rarity;
  calls: number;
  /** Package, host or command of the server. Empty when descriptions are hidden. */
  desc: string;
  origins: Origin[];
}

export interface EquipSlot {
  slot: EquipSlotId;
  label: string;
  item: EquipItem | null;
}

export interface SkillCard {
  /** Picked by the owner to lead. */
  featured: boolean;
  name: string;
  icon: IconName;
  rarity: Rarity;
  uses: number;
  /** Empty when descriptions are hidden. */
  desc: string;
  /** `직접 제작`, `저장소`, `플러그인 {name}` or `기본 제공`. */
  acquired: string;
  origins: Origin[];
  /** `YYYY.MM.DD` of the latest use (UTC), or null when unknown. */
  lastUsedAt: string | null;
  /** SKILL.md line count, or null when unknown. */
  lines: number | null;
  /** Files in the skill folder, or null when unknown. */
  files: number | null;
  /** Visible skills, agents and MCP servers its SKILL.md names. Empty lists when none. */
  refs: SkillCardRefs;
}

export interface SkillCardRefs {
  skills: string[];
  agents: string[];
  mcp: string[];
}

export type PartyClass = '마법사' | '궁수' | '도적' | '현자' | '전사';

/** Hero look by level: 1–9 견습, 10–29 정식, 30–49 숙련, 50+ 각성. */
export type HeroRank = '견습' | '정식' | '숙련' | '각성';

export interface HeroInfo {
  /** From the main tool's most used model (same mapping as party members). */
  cls: PartyClass;
  /** Class of the strongest other tool when it is used enough and differs; drawn as an accent. */
  secondary: PartyClass | null;
  model: string | null;
  source: Origin | null;
  rank: HeroRank;
}

export interface PartyMember {
  name: string;
  role: string;
  cls: PartyClass;
  model: string | null;
  uses: number;
  /** Empty when descriptions are hidden. */
  desc: string;
  hair: string;
  cloth: string;
  pants: string;
  badge: string;
}

export interface Passive {
  event: string;
  name: string;
  desc: string;
  icon: IconName;
  handlers: number;
}

export type StatKey = 'automation' | 'guidance' | 'command' | 'tooling' | 'execution' | 'consistency';

export interface Stat {
  key: StatKey;
  name: string;
  /** 0..100 */
  value: number;
  /** Input x of the score formula. */
  raw: number;
}

export interface LevelInfo {
  level: number;
  exp: number;
  /** exp - 25·L² */
  current: number;
  /** 25·((L+1)² - L²) */
  needed: number;
  /** current / needed, 0..1 */
  progress: number;
}

/** Backdrop of the character stage: free → field, Pro/Plus → castle gate, Team/Enterprise → guild hall, Max/ChatGPT Pro → throne room. */
export type StageKind = 'field' | 'gate' | 'guild' | 'throne';

export interface PlanBadge {
  tool: 'claude' | 'codex';
  /** e.g. `Claude Max`, `ChatGPT Pro`. Built from the enum, never from profile text. */
  label: string;
}

export interface StageInfo {
  /** The highest stage among the tools' plans. */
  kind: StageKind;
  plans: PlanBadge[];
}

export interface ManaInfo {
  /** Output tokens across all tools. */
  tokens: number;
  /** tokens / (tokens + MANA_HALF), 0..1 */
  fill: number;
}

export interface Quest {
  icon: IconName;
  task: string;
  reward: string;
}

export interface SheetModel {
  handle: string;
  /** `YYYY.MM.DD` of generatedAt (UTC), or '' when generatedAt is not an ISO date. */
  updatedAt: string;
  sources: Origin[];
  level: LevelInfo;
  hero: HeroInfo;
  /** null when no subscription plan is known. */
  stage: StageInfo | null;
  /** null when no output token counts are present. */
  mana: ManaInfo | null;
  title: string;
  equipSummary: string;
  equipment: EquipSlot[];
  skills: { shown: SkillCard[]; total: number };
  party: { members: PartyMember[]; total: number };
  passives: Passive[];
  stats: Stat[];
  statTotal: number;
}
