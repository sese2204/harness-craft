// `harness-craft card`: scan → prepareShareProfile → render → write one SVG for a GitHub README (docs/card-spec.md).
import { writeFile } from 'node:fs/promises';
import { basename } from 'node:path';

import { loadRenderer } from './renderer.js';
import { formatSize } from './shareCommand.js';
import { featuredSkills, readmeLine } from './shareFormat.js';
import { prepareShareProfile } from './shareProfile.js';
import { NO_UPLOAD_LINE, NOTHING_FOUND_LINE, featuredLines, foundNothing, planLine } from './summary.js';
import type { HarnessProfile } from './types.js';

export interface CardRequest {
  handle: string;
  out: string;
  hide: readonly string[];
  feature: readonly string[];
  names: boolean;
}

export interface CardResult {
  out: string;
  bytes: number;
  hidden: number;
  profile: HarnessProfile;
  featured: string[];
}

export async function writeCard(profile: HarnessProfile, request: CardRequest): Promise<CardResult> {
  const prepared = prepareShareProfile(profile, { hide: request.hide, descriptions: false });
  const { renderCard } = await loadRenderer();
  const featured = featuredSkills(prepared.profile, request.feature);
  const svg = renderCard({ handle: request.handle, profile: prepared.profile, names: request.names, featured });
  await writeFile(request.out, svg, 'utf8');
  return { out: request.out, bytes: Buffer.byteLength(svg), hidden: prepared.hidden, profile: prepared.profile, featured };
}

export function formatCardSummary(result: CardResult, { names, plan, feature }: { names: boolean; plan: boolean; feature: readonly string[] }): string {
  const lines = [
    ...(foundNothing(result.profile) ? [NOTHING_FOUND_LINE] : []),
    `저장: ${result.out} (${formatSize(result.bytes)})`,
    `숨긴 항목: ${result.hidden}개`,
    '스킬·에이전트 이름: 많이 쓴 것을 적음 (공개하면 안 되는 이름은 --hide 로 뺌)',
    ...featuredLines(feature, result.featured),
    `MCP 이름: ${names ? '적음 (공개해도 되는 이름인지 확인하세요)' : '뺌 (--names 로 적음)'}`,
    planLine(result.profile, plan),
    '',
    'README.md 와 같은 폴더에 두고 이 줄을 넣으세요:',
    `  ${readmeLine(basename(result.out))}`,
    '',
    NO_UPLOAD_LINE,
  ];
  return lines.join('\n') + '\n';
}
