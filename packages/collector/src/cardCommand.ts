// `harness-craft card`: scan → prepareShareProfile → render → write one SVG for a GitHub README (docs/card-spec.md).
import { writeFile } from 'node:fs/promises';
import { basename } from 'node:path';

import { formatSize } from './shareCommand.js';
import type { CardData } from './shareFormat.js';
import { prepareShareProfile } from './shareProfile.js';
import { NO_UPLOAD_LINE, planLine } from './summary.js';
import type { HarnessProfile } from './types.js';

/** Next to the compiled CLI, written by scripts/build-card-renderer.mjs from share/card.tsx. */
export const CARD_RENDERER_URL = new URL('./card-renderer.cjs', import.meta.url);

export interface CardRequest {
  handle: string;
  out: string;
  hide: readonly string[];
  names: boolean;
}

export interface CardResult {
  out: string;
  bytes: number;
  hidden: number;
  profile: HarnessProfile;
}

/** Loaded on demand: the bundle carries React and both fonts, which `scan` and `share` do not need. */
async function loadRenderer(): Promise<(data: CardData) => string> {
  const module = (await import(CARD_RENDERER_URL.href)) as { renderCard: (data: CardData) => string };
  return module.renderCard;
}

export async function writeCard(profile: HarnessProfile, request: CardRequest): Promise<CardResult> {
  const prepared = prepareShareProfile(profile, { hide: request.hide, descriptions: false });
  const renderCard = await loadRenderer();
  const svg = renderCard({ handle: request.handle, profile: prepared.profile, names: request.names });
  await writeFile(request.out, svg, 'utf8');
  return { out: request.out, bytes: Buffer.byteLength(svg), hidden: prepared.hidden, profile: prepared.profile };
}

export function formatCardSummary(result: CardResult, names: boolean, plan: boolean): string {
  const lines = [
    `저장: ${result.out} (${formatSize(result.bytes)})`,
    `숨긴 항목: ${result.hidden}개`,
    '스킬·에이전트 이름: 많이 쓴 것을 적음 (공개하면 안 되는 이름은 --hide 로 뺌)',
    `MCP 이름: ${names ? '적음 (공개해도 되는 이름인지 확인하세요)' : '뺌 (--names 로 적음)'}`,
    planLine(result.profile, plan),
    '',
    'README.md 와 같은 폴더에 두고 이 줄을 넣으세요:',
    `  <img src="./${encodeURIComponent(basename(result.out))}" alt="harness-craft card" width="840">`,
    '',
    NO_UPLOAD_LINE,
  ];
  return lines.join('\n') + '\n';
}
