// Boundary check for an untrusted harness-profile.json before it reaches toSheet().
import type { HarnessProfile } from '@harness-craft/schema';

export type ParseResult = { ok: true; profile: HarnessProfile } | { ok: false; errors: string[] };

const MAX_ERRORS = 8;

type Rec = Record<string, unknown>;
type Kind = 'claude' | 'codex' | 'pi';
type Check = (value: unknown) => boolean;

const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString: Check = (v) => typeof v === 'string';
const isCount: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStringOrNull: Check = (v) => v === null || typeof v === 'string';

const MCP_FIELDS: Readonly<Record<string, Check>> = { name: isString, calls: isCount };
const SKILL_FIELDS: Readonly<Record<string, Check>> = { name: isString, description: isString, source: isString, uses: isCount };
const AGENT_FIELDS: Readonly<Record<string, Check>> = {
  name: isString, description: isString, source: isString, uses: isCount, model: isStringOrNull,
};
const HOOK_FIELDS: Readonly<Record<string, Check>> = { event: isString, label: isString };
const CLAUDE_USAGE_FIELDS: Readonly<Record<string, Check>> = {
  subagentRuns: isCount, toolCalls: isCount, activeDays: isCount, builtinTools: isRecord,
};
const CODEX_USAGE_FIELDS: Readonly<Record<string, Check>> = {
  mcpCalls: isCount, subagentActivities: isCount, commandExecutions: isCount, activeDays: isCount,
};
const PI_USAGE_FIELDS: Readonly<Record<string, Check>> = {
  toolCalls: isCount, mcpCalls: isCount, subagentRuns: isCount, activeDays: isCount, builtinTools: isRecord,
};
const USAGE_FIELDS: Readonly<Record<Kind, Readonly<Record<string, Check>>>> = {
  claude: CLAUDE_USAGE_FIELDS, codex: CODEX_USAGE_FIELDS, pi: PI_USAGE_FIELDS,
};
const ACTIVITY_FIELDS: Readonly<Record<string, Check>> = {
  activeDays: isCount, firstActivity: isStringOrNull, lastActivity: isStringOrNull,
};

function checkFields(value: unknown, fields: Readonly<Record<string, Check>>, path: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${path} 가 객체가 아닙니다`);
    return;
  }
  for (const [key, check] of Object.entries(fields)) {
    if (!check(value[key])) errors.push(`${path}.${key} 값이 올바르지 않습니다`);
  }
}

function checkList(source: Rec, key: string, fields: Readonly<Record<string, Check>>, path: string, errors: string[]): void {
  const list = source[key];
  if (!Array.isArray(list)) {
    errors.push(`${path}.${key} 가 배열이 아닙니다`);
    return;
  }
  list.forEach((item, i) => checkFields(item, fields, `${path}.${key}[${i}]`, errors));
}

const isStringList: Check = (v) => Array.isArray(v) && v.every(isString);
const REFS_FIELDS: Readonly<Record<string, Check>> = { skills: isStringList, agents: isStringList, mcp: isStringList };

/** lines, files and refs are optional (added after schema v1 shipped). */
function checkSkillDetail(source: Rec, path: string, errors: string[]): void {
  if (!Array.isArray(source.skills)) return;
  source.skills.forEach((skill, i) => {
    if (!isRecord(skill)) return;
    const at = `${path}.skills[${i}]`;
    for (const key of ['lines', 'files']) {
      if (skill[key] !== undefined && !isCount(skill[key])) errors.push(`${at}.${key} 값이 올바르지 않습니다`);
    }
    if (skill.refs !== undefined) checkFields(skill.refs, REFS_FIELDS, `${at}.refs`, errors);
  });
}

function checkSource(value: unknown, path: string, kind: Kind, errors: string[]): void {
  if (value === null) return;
  if (!isRecord(value)) {
    errors.push(`${path} 는 객체 또는 null 이어야 합니다`);
    return;
  }
  checkList(value, 'mcpServers', MCP_FIELDS, path, errors);
  checkList(value, 'skills', SKILL_FIELDS, path, errors);
  checkSkillDetail(value, path, errors);
  // Pi has no hooks and no agents.
  if (kind !== 'pi') checkList(value, 'hooks', HOOK_FIELDS, path, errors);
  // codex.agents is optional: profiles written before Codex agents were collected do not have it.
  if (kind === 'claude' || value.agents !== undefined) checkList(value, 'agents', AGENT_FIELDS, path, errors);
  checkFields(value.instructions, { lines: isCount }, `${path}.instructions`, errors);
  if (value.usage !== null) {
    checkFields(value.usage, USAGE_FIELDS[kind], `${path}.usage`, errors);
  }
  // usage.models is optional (added after schema v1 shipped): model id -> count.
  if (isRecord(value.usage) && value.usage.models !== undefined) {
    if (!isRecord(value.usage.models)) errors.push(`${path}.usage.models 가 객체가 아닙니다`);
    else {
      for (const [model, n] of Object.entries(value.usage.models)) {
        if (!isCount(n)) errors.push(`${path}.usage.models.${model} 값이 올바르지 않습니다`);
      }
    }
  }
  // usage.outputTokens and plan are optional (added after schema v1 shipped). An unknown plan string is ignored by the sheet.
  if (isRecord(value.usage) && value.usage.outputTokens !== undefined && !isCount(value.usage.outputTokens)) {
    errors.push(`${path}.usage.outputTokens 값이 올바르지 않습니다`);
  }
  if (value.plan !== undefined && !isStringOrNull(value.plan)) errors.push(`${path}.plan 값이 올바르지 않습니다`);
  if (kind !== 'codex' && isRecord(value.usage) && isRecord(value.usage.builtinTools)) {
    for (const [tool, n] of Object.entries(value.usage.builtinTools)) {
      if (!isCount(n)) errors.push(`${path}.usage.builtinTools.${tool} 값이 올바르지 않습니다`);
    }
  }
}

/** Validates the parts of schemaVersion 1 that the sheet reads. Never throws. */
export function parseProfile(input: unknown): ParseResult {
  if (!isRecord(input)) return { ok: false, errors: ['JSON 최상위가 객체가 아닙니다'] };
  if (input.schemaVersion !== 1) {
    return { ok: false, errors: [`schemaVersion 이 1 이 아닙니다 (받은 값: ${JSON.stringify(input.schemaVersion) ?? '없음'})`] };
  }
  const errors: string[] = [];
  if (!isString(input.generatedAt)) errors.push('generatedAt 이 없습니다');
  const sources = [['claudeCode', 'claude'], ['codex', 'codex']] as const;
  for (const [key, kind] of sources) {
    if (key in input) checkSource(input[key], key, kind, errors);
    else errors.push(`${key} 키가 없습니다`);
  }
  // Optional for older files (written before Pi was collected); null when the Pi agent dir was not found.
  if (input.pi !== undefined) checkSource(input.pi, 'pi', 'pi', errors);
  // Optional for older files; null when no usage scan ran.
  if (input.activity !== undefined && input.activity !== null) checkFields(input.activity, ACTIVITY_FIELDS, 'activity', errors);
  if (errors.length > 0) {
    const extra = errors.length > MAX_ERRORS ? [`외 ${errors.length - MAX_ERRORS}건`] : [];
    return { ok: false, errors: [...errors.slice(0, MAX_ERRORS), ...extra] };
  }
  return { ok: true, profile: input as unknown as HarnessProfile };
}
