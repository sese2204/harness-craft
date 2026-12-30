import { join } from 'node:path';

import type { ScanContext } from '../context.js';
import { definitionName, toAgent, toSkill, usageKeys, usedBuiltinAgents, type UsageLookup } from '../definitions.js';
import { sortByName } from '../fsutil.js';
import { readFlatDefinitions, readSkillDefinitions, type RawDefinition } from '../items.js';
import { skillShape, type SkillDraft } from '../skillDetail.js';
import type { Agent, Source } from '../types.js';
import { numberField, recordField } from './config.js';
import type { InstalledPlugin } from './plugins.js';
import { findProjectSkills, type ProjectHints } from './projectSkills.js';

export type TranscriptCounts = {
  skillCalls: ReadonlyMap<string, number>;
  slashCalls: ReadonlyMap<string, number>;
  agentCalls: ReadonlyMap<string, number>;
};

/** Agents that ship with Claude Code (Agent/Task `subagent_type`). Shown only when used. */
export const CLAUDE_BUILTIN_AGENTS: readonly string[] = [
  'general-purpose', 'Explore', 'Plan', 'claude', 'statusline-setup', 'claude-code-guide',
];

const EMPTY_COUNTS: TranscriptCounts = { skillCalls: new Map(), slashCalls: new Map(), agentCalls: new Map() };

type Sourced = { def: RawDefinition; source: Source };

async function gather(
  userDir: string,
  plugins: readonly InstalledPlugin[],
  sub: 'skills' | 'agents',
  ctx: ScanContext,
): Promise<Sourced[]> {
  const read = sub === 'skills' ? readSkillDefinitions : readFlatDefinitions;
  const out: Sourced[] = (await read(userDir, ctx.diag)).map((def) => ({ def, source: 'user' as const }));
  for (const p of plugins) {
    if (!p.installPath) continue;
    const defs = await read(join(p.installPath, sub), ctx.diag);
    out.push(...defs.map((def) => ({ def, source: `plugin:${p.name}` as const })));
  }
  return out;
}

/**
 * uses = max(skillUsage usageCount, transcript Skill calls + same-name slash calls).
 * Plugin skills look up both '<plugin>:<name>' and '<name>' (summed per side).
 */
export function skillUsageLookup(claudeJson: Record<string, unknown>, counts: TranscriptCounts) {
  const skillUsage = recordField(claudeJson, 'skillUsage');
  return (keys: readonly string[]): { uses: number; lastUsedAt: string | null } => {
    let recorded = 0;
    let transcript = 0;
    let last: number | null = null;
    for (const key of keys) {
      const entry = recordField(skillUsage, key);
      recorded += numberField(entry, 'usageCount') ?? 0;
      const at = numberField(entry, 'lastUsedAt');
      if (at !== null && (last === null || at > last)) last = at;
      transcript += (counts.skillCalls.get(key) ?? 0) + (counts.slashCalls.get(key) ?? 0);
    }
    return { uses: Math.max(recorded, transcript), lastUsedAt: last === null ? null : new Date(last).toISOString() };
  };
}

export type ClaudeSkills = {
  /** Sorted by name; bodies are dropped once refs are known (attachRefs). */
  drafts: SkillDraft[];
};

/** Transcript fields used to find repository skills. Absent without a transcript scan. */
export type TranscriptHints = TranscriptCounts & { skillCwds: ProjectHints['skillCwds']; cwds: ReadonlySet<string> };

/** Names called in transcripts or recorded in skillUsage that no user or plugin skill answers to. */
function unmatchedNames(claudeJson: Record<string, unknown>, counts: TranscriptCounts, matched: ReadonlyMap<string, string>): string[] {
  const called = [...counts.skillCalls.keys(), ...counts.slashCalls.keys(), ...Object.keys(recordField(claudeJson, 'skillUsage'))];
  return [...new Set(called)].filter((name) => !matched.has(name));
}

/** Used repository skills (uses ≥ 1); see findProjectSkills for where they are looked for. */
async function projectSkills(
  claudeJson: Record<string, unknown>,
  hints: TranscriptHints | null,
  names: ReadonlyMap<string, string>,
  lookup: ReturnType<typeof skillUsageLookup>,
  ctx: ScanContext,
): Promise<Array<{ def: RawDefinition; key: string; usage: ReturnType<UsageLookup> }>> {
  const counts = hints ?? EMPTY_COUNTS;
  const candidates = unmatchedNames(claudeJson, counts, names).filter((name) => lookup([name]).uses > 0);
  if (candidates.length === 0) return [];
  const knownCwds = [...(hints?.cwds ?? []), ...Object.keys(recordField(claudeJson, 'projects'))];
  const found = await findProjectSkills(candidates, { skillCwds: hints?.skillCwds ?? new Map(), knownCwds }, ctx.home, ctx.diag);
  return found.map(({ name, def }) => ({ def, key: name, usage: lookup([name]) }));
}

export async function collectClaudeSkills(
  claudeDir: string,
  plugins: readonly InstalledPlugin[],
  claudeJson: Record<string, unknown>,
  hints: TranscriptHints | null,
  ctx: ScanContext,
): Promise<ClaudeSkills> {
  const items = await gather(join(claudeDir, 'skills'), plugins, 'skills', ctx);
  const userNames = new Set(items.filter((i) => i.source === 'user').map((i) => definitionName(i.def)));
  const lookup = skillUsageLookup(claudeJson, hints ?? EMPTY_COUNTS);
  const names = new Map<string, string>();
  const drafts: SkillDraft[] = [];
  const add = async (def: RawDefinition, source: Source, keys: readonly string[], usage: ReturnType<UsageLookup>): Promise<void> => {
    const skill = { ...toSkill(def, source, usage, ctx), ...(await skillShape(def, ctx.diag)) };
    // User items come first, so a bare name a user skill owns stays with it.
    for (const key of keys) if (!names.has(key)) names.set(key, skill.name);
    drafts.push({ skill, body: def.body ?? null });
  };
  for (const { def, source } of items) {
    const keys = usageKeys(definitionName(def), source, userNames);
    await add(def, source, keys, lookup(keys));
  }
  for (const found of await projectSkills(claudeJson, hints, names, lookup, ctx)) {
    await add(found.def, 'project', [found.key], found.usage);
  }
  const sorted = sortByName(drafts.map((d) => ({ ...d, name: d.skill.name }))).map(({ skill, body }) => ({ skill, body }));
  return { drafts: sorted };
}

export async function collectClaudeAgents(
  claudeDir: string,
  plugins: readonly InstalledPlugin[],
  counts: TranscriptCounts | null,
  ctx: ScanContext,
): Promise<Agent[]> {
  const items = await gather(join(claudeDir, 'agents'), plugins, 'agents', ctx);
  const userNames = new Set(items.filter((i) => i.source === 'user').map((i) => definitionName(i.def)));
  const agentCalls = (counts ?? EMPTY_COUNTS).agentCalls;
  const defined = items.map(({ def, source }) => {
    const uses = usageKeys(definitionName(def), source, userNames).reduce((sum, k) => sum + (agentCalls.get(k) ?? 0), 0);
    return toAgent(def, source, uses, ctx);
  });
  // Any defined agent (user or plugin) with a built-in's bare name takes those calls, so the built-in is not listed.
  const definedNames = new Set(items.map((i) => definitionName(i.def)));
  return sortByName([...defined, ...usedBuiltinAgents(CLAUDE_BUILTIN_AGENTS, definedNames, agentCalls)]);
}
