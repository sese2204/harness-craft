// What to do next, for the owner's own view of the sheet (docs/sheet-mapping.md 「다음 퀘스트」). Not in shared files.
import { RANKS } from './hero.js';
import { SKILL_RARITY } from './rank.js';
import type { Quest, SheetModel } from './types.js';

export const QUEST_COUNT = 3;

const RARITY_STEPS = [
  [SKILL_RARITY.rare, '레어'],
  [SKILL_RARITY.epic, '에픽'],
  [SKILL_RARITY.legendary, '레전더리'],
] as const;

/** First steps come before growth, so a new sheet says how to fill its empty places. */
function firstSteps(model: SheetModel): Quest[] {
  const empty = model.equipment.find((s) => s.item === null);
  return [
    ...(model.skills.total === 0 ? [{ icon: 'scroll', task: '스킬을 하나 만들어 써 보기', reward: '첫 스킬 습득' } as const] : []),
    ...(empty ? [{ icon: 'shield', task: 'MCP 서버를 하나 더 연결하기', reward: `${empty.label} 획득` } as const] : []),
    ...(model.party.total === 0 ? [{ icon: 'star', task: '서브에이전트를 만들어 일 맡기기', reward: '첫 파티원 합류' } as const] : []),
    ...(model.passives.length === 0 ? [{ icon: 'gear', task: '훅을 하나 등록하기', reward: '패시브 스킬 해금' } as const] : []),
  ];
}

/** The shown skill that is the fewest uses away from its next tier. */
function skillQuest(model: SheetModel): Quest[] {
  const next = model.skills.shown
    .flatMap((s) => {
      const step = RARITY_STEPS.find(([min]) => s.uses < min);
      return step ? [{ name: s.name, icon: s.icon, left: step[0] - s.uses, tier: step[1] }] : [];
    })
    .sort((a, b) => a.left - b.left)[0];
  return next ? [{ icon: next.icon, task: `${next.name} ${next.left}번 더 쓰기`, reward: `${next.tier} 등급으로 승급` }] : [];
}

function levelQuest({ level }: SheetModel): Quest {
  const rank = [...RANKS].reverse().find(([min]) => min > level.level);
  return {
    icon: 'bolt',
    task: `도구 ${(level.needed - level.current).toLocaleString('en-US')}번 더 쓰기`,
    reward: rank ? `LV.${level.level + 1} · LV.${rank[0]} 이면 ${rank[1]} 의상` : `LV.${level.level + 1}`,
  };
}

export function nextQuests(model: SheetModel): Quest[] {
  const growth = [...skillQuest(model), levelQuest(model)];
  // Room is kept for one growth quest: a sheet with four empty places still shows how to level up.
  return [...firstSteps(model).slice(0, QUEST_COUNT - 1), ...growth].slice(0, QUEST_COUNT);
}
