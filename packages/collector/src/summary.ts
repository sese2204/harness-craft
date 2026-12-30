import { SITE_URL } from './shareFormat.js';
import type { ClaudeCodeSource, CodexSource, HarnessProfile, PiSource } from './types.js';

export const NO_UPLOAD_LINE = '아무것도 업로드하지 않았습니다.';
export const NOTHING_FOUND_LINE =
  '이 컴퓨터에서 Claude Code·Codex·Pi 를 찾지 못해 빈 캐릭터로 만들었습니다. 하나라도 쓴 뒤에 다시 실행하세요.';
const MAX_WARNINGS_SHOWN = 10;

export const foundNothing = (profile: HarnessProfile): boolean => !profile.claudeCode && !profile.codex && !profile.pi;

/** Which `--feature` skills lead, and which names matched no skill in the file (mistyped or hidden). */
export function featuredLines(wanted: readonly string[], featured: readonly string[]): string[] {
  const found = new Set(featured.map((n) => n.toLowerCase()));
  const missing = wanted.filter((w) => !found.has(w.toLowerCase()));
  return [
    ...(featured.length > 0 ? [`대표 스킬: ${featured.join(' · ')}`] : []),
    ...(missing.length > 0 ? [`대표 스킬을 찾지 못함: ${missing.join(', ')} (이름이 다르거나 숨긴 스킬)`] : []),
  ];
}

function planName(plan: string): string {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

/** One line on the subscription plans: what went into the file, or that `--no-plan` left them out. */
export function planLine(profile: HarnessProfile, included: boolean): string {
  if (!included) return '구독: 뺌 (--no-plan)';
  const claude = profile.claudeCode?.plan;
  const codex = profile.codex?.plan;
  const found = [...(claude ? [`Claude ${planName(claude)}`] : []), ...(codex ? [`ChatGPT ${planName(codex)}`] : [])];
  return `구독: ${found.length > 0 ? found.join(' · ') : '확인 못 함'} (--no-plan 으로 뺌)`;
}

function range(first: string | null, last: string | null): string {
  return first && last ? ` (${first} ~ ${last})` : '';
}

function claudeLines(c: ClaudeCodeSource): string[] {
  const lines = [
    `Claude Code — 모델 ${c.model ?? '-'}`,
    `  MCP ${c.mcpServers.length} · 스킬 ${c.skills.length} · 에이전트 ${c.agents.length} · 훅 ${c.hooks.length} · 플러그인 ${c.plugins.length} · 명령 ${c.commands.length}`,
    `  CLAUDE.md ${c.instructions.present ? `${c.instructions.lines}줄` : '없음'}`,
  ];
  const u = c.usage;
  if (u) {
    lines.push(
      `  사용 기록: 세션 ${u.sessions} · 서브에이전트 실행 ${u.subagentRuns} · 도구 호출 ${u.toolCalls} · 활동일 ${u.activeDays}${range(u.firstActivity, u.lastActivity)}`,
    );
  }
  return lines;
}

function codexLines(c: CodexSource): string[] {
  const lines = [
    `Codex — 모델 ${c.model ?? '-'}${c.reasoningEffort ? ` (${c.reasoningEffort})` : ''}`,
    `  MCP ${c.mcpServers.length} · 스킬 ${c.skills.length} · 에이전트 ${c.agents?.length ?? 0} · 훅 ${c.hooks.length} · 플러그인 ${c.plugins?.length ?? 0} · 프롬프트 ${c.commands.length} · 규칙 파일 ${c.rulesFiles}`,
    `  AGENTS.md ${c.instructions.present ? `${c.instructions.lines}줄` : '없음'}`,
  ];
  const u = c.usage;
  if (u) {
    lines.push(
      `  사용 기록: 세션 ${u.sessions}${u.execSessions ? ` (+ exec ${u.execSessions})` : ''} · MCP 호출 ${u.mcpCalls} · 서브에이전트 실행 ${u.subagentActivities} · 명령 실행 ${u.commandExecutions} · 활동일 ${u.activeDays}${range(u.firstActivity, u.lastActivity)}`,
    );
  }
  return lines;
}

function piLines(p: PiSource): string[] {
  const lines = [
    `Pi — 모델 ${p.model ?? '-'}`,
    `  MCP ${p.mcpServers.length} · 스킬 ${p.skills.length} · 패키지·확장 ${p.plugins.length} · 프롬프트 ${p.commands.length}`,
    `  AGENTS.md ${p.instructions.present ? `${p.instructions.lines}줄` : '없음'}`,
  ];
  const u = p.usage;
  if (u) {
    lines.push(
      `  사용 기록: 세션 ${u.sessions} · 도구 호출 ${u.toolCalls} · MCP 호출 ${u.mcpCalls} · 서브에이전트 실행 ${u.subagentRuns} · 활동일 ${u.activeDays}${range(u.firstActivity, u.lastActivity)}`,
    );
  }
  return lines;
}

/** Human-readable summary for stderr. The last line always states that nothing was uploaded. */
export function formatSummary(profile: HarnessProfile, savedTo: string | null, plan = true): string {
  const r = profile.redactions;
  const lines = [
    `harness-craft ${profile.collector.version} 스캔 결과`,
    ...(profile.claudeCode ? claudeLines(profile.claudeCode) : ['Claude Code — 찾지 못함']),
    ...(profile.codex ? codexLines(profile.codex) : ['Codex — 찾지 못함']),
    ...(profile.pi ? piLines(profile.pi) : ['Pi — 찾지 못함']),
    ...(profile.activity ? [`활동일 합계 ${profile.activity.activeDays}일 (도구 중 하나라도 쓴 날)${range(profile.activity.firstActivity, profile.activity.lastActivity)}`] : []),
    planLine(profile, plan),
    `가림 처리: 경로 ${r.paths} · 이메일 ${r.emails} · 비밀값 ${r.secrets} · URL ${r.urls}`,
  ];
  if (profile.warnings.length > 0) {
    lines.push(`경고 ${profile.warnings.length}건:`);
    lines.push(...profile.warnings.slice(0, MAX_WARNINGS_SHOWN).map((w) => `  - ${w}`));
    if (profile.warnings.length > MAX_WARNINGS_SHOWN) lines.push(`  … 외 ${profile.warnings.length - MAX_WARNINGS_SHOWN}건 (JSON warnings 참고)`);
  }
  lines.push(savedTo ? `저장: ${savedTo}` : '저장: 안 함 (--json, stdout 으로 출력)');
  if (savedTo) lines.push(`캐릭터 보기: ${SITE_URL}preview/ 에서 이 파일을 여세요`);
  lines.push(NO_UPLOAD_LINE);
  return lines.join('\n') + '\n';
}
