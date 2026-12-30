// Merges Claude Code, Codex and Pi into one character and removes hidden items (docs/sheet-mapping.md 「합치기」).
import type { Agent, HarnessProfile, McpServer, Skill, SkillRefs, Source } from '@harness-craft/schema';

import { compareNames } from './rank.js';
import type { HiddenKind, Origin, Visibility } from './types.js';

export interface MergedMcp {
  name: string;
  calls: number;
  desc: string;
  origins: Origin[];
}

export interface MergedSkill {
  name: string;
  uses: number;
  desc: string;
  sources: Source[];
  origins: Origin[];
  /** Latest ISO timestamp over the tools, or null. */
  lastUsedAt: string | null;
  lines: number | null;
  files: number | null;
  refs: SkillRefs;
}

export interface MergedAgent {
  name: string;
  uses: number;
  desc: string;
  model: string | null;
  origins: Origin[];
}

export interface MergedHook {
  key: string;
  event: string;
  label: string;
  origin: Origin;
}

export interface MergedHarness {
  mcp: MergedMcp[];
  skills: MergedSkill[];
  agents: MergedAgent[];
  hooks: MergedHook[];
}

const ORIGIN_ORDER: readonly Origin[] = ['claude', 'codex', 'pi'];

/** Visibility key of a hook. Handlers with the same event and label are indistinguishable, so they share a key. */
export function hookKey(hook: { event: string; label: string }): string {
  return `${hook.event}:${hook.label}`;
}

function addOrigin(origins: readonly Origin[], origin: Origin): Origin[] {
  if (origins.includes(origin)) return [...origins];
  return ORIGIN_ORDER.filter((o) => o === origin || origins.includes(o));
}

function mcpDesc(server: McpServer): string {
  return server.package ?? server.host ?? server.command ?? '';
}

function byName<T extends { name: string }>(map: ReadonlyMap<string, T>): T[] {
  return [...map.values()].sort((a, b) => compareNames(a.name, b.name));
}

function mergeMcp(lists: ReadonlyArray<readonly [Origin, readonly McpServer[]]>): MergedMcp[] {
  const merged = new Map<string, MergedMcp>();
  for (const [origin, servers] of lists) {
    for (const server of servers) {
      const prev = merged.get(server.name);
      merged.set(server.name, {
        name: server.name,
        calls: (prev?.calls ?? 0) + server.calls,
        desc: prev?.desc || mcpDesc(server),
        origins: addOrigin(prev?.origins ?? [], origin),
      });
    }
  }
  return byName(merged);
}

const EMPTY_REFS: SkillRefs = { skills: [], agents: [], mcp: [] };

function union(a: readonly string[], b: readonly string[] | undefined): string[] {
  return [...new Set([...a, ...(b ?? [])])].sort(compareNames);
}

/** The larger of two optional counts. Older profiles have none. */
function maxCount(a: number | null, b: number | undefined): number | null {
  const v = typeof b === 'number' && Number.isFinite(b) && b >= 0 ? b : null;
  return a === null ? v : v === null ? a : Math.max(a, v);
}

/** ISO strings compare by time when they share the format; the later one wins. */
function later(a: string | null, b: string | null | undefined): string | null {
  if (typeof b !== 'string' || b.length === 0) return a;
  return a === null || b > a ? b : a;
}

function mergeRefs(a: SkillRefs, b: SkillRefs | undefined): SkillRefs {
  if (!b) return a;
  return { skills: union(a.skills, b.skills), agents: union(a.agents, b.agents), mcp: union(a.mcp, b.mcp) };
}

function mergeSkills(lists: ReadonlyArray<readonly [Origin, readonly Skill[]]>): MergedSkill[] {
  const merged = new Map<string, MergedSkill>();
  for (const [origin, skills] of lists) {
    for (const skill of skills) {
      const prev = merged.get(skill.name);
      const sources = prev?.sources ?? [];
      merged.set(skill.name, {
        name: skill.name,
        uses: (prev?.uses ?? 0) + skill.uses,
        desc: prev?.desc || skill.description,
        sources: sources.includes(skill.source) ? [...sources] : [...sources, skill.source],
        origins: addOrigin(prev?.origins ?? [], origin),
        lastUsedAt: later(prev?.lastUsedAt ?? null, skill.lastUsedAt),
        lines: maxCount(prev?.lines ?? null, skill.lines),
        files: maxCount(prev?.files ?? null, skill.files),
        refs: mergeRefs(prev?.refs ?? EMPTY_REFS, skill.refs),
      });
    }
  }
  return byName(merged);
}

function mergeAgents(lists: ReadonlyArray<readonly [Origin, readonly Agent[]]>): MergedAgent[] {
  const merged = new Map<string, MergedAgent>();
  for (const [origin, agents] of lists) {
    for (const agent of agents) {
      const prev = merged.get(agent.name);
      merged.set(agent.name, {
        name: agent.name,
        uses: (prev?.uses ?? 0) + agent.uses,
        desc: prev?.desc || agent.description,
        model: prev?.model ?? agent.model,
        origins: addOrigin(prev?.origins ?? [], origin),
      });
    }
  }
  return byName(merged);
}

export function mergeProfile(profile: HarnessProfile): MergedHarness {
  const claude = profile.claudeCode;
  const codex = profile.codex;
  // Pi has no hooks and no agents; older profiles have no pi key.
  const pi = profile.pi ?? null;
  const hooks: MergedHook[] = [
    ...(claude?.hooks ?? []).map((h) => ({ key: hookKey(h), event: h.event, label: h.label, origin: 'claude' as const })),
    ...(codex?.hooks ?? []).map((h) => ({ key: hookKey(h), event: h.event, label: h.label, origin: 'codex' as const })),
  ];
  return {
    mcp: mergeMcp([
      ['claude', claude?.mcpServers ?? []],
      ['codex', codex?.mcpServers ?? []],
      ['pi', pi?.mcpServers ?? []],
    ]),
    skills: mergeSkills([
      ['claude', claude?.skills ?? []],
      ['codex', codex?.skills ?? []],
      ['pi', pi?.skills ?? []],
    ]),
    agents: mergeAgents([
      ['claude', claude?.agents ?? []],
      // Older profiles have no codex.agents.
      ['codex', codex?.agents ?? []],
    ]),
    hooks,
  };
}

function visible<T>(items: readonly T[], hidden: readonly string[], keyOf: (item: T) => string): T[] {
  const set = new Set(hidden);
  return items.filter((item) => !set.has(keyOf(item)));
}

/**
 * Hidden items are removed, and so are the names of hidden skills, agents and MCP servers inside other skills' refs.
 */
export function applyVisibility(merged: MergedHarness, hidden: Visibility['hidden']): MergedHarness {
  const keys = (kind: HiddenKind): readonly string[] => hidden[kind] ?? [];
  const hiddenSet = (kind: HiddenKind): ReadonlySet<string> => new Set(keys(kind));
  const [skills, agents, mcp] = [hiddenSet('skills'), hiddenSet('agents'), hiddenSet('mcp')];
  const shown = (names: readonly string[], set: ReadonlySet<string>) => names.filter((n) => !set.has(n));
  return {
    mcp: visible(merged.mcp, keys('mcp'), (m) => m.name),
    skills: visible(merged.skills, keys('skills'), (s) => s.name).map((s) => ({
      ...s,
      refs: { skills: shown(s.refs.skills, skills), agents: shown(s.refs.agents, agents), mcp: shown(s.refs.mcp, mcp) },
    })),
    agents: visible(merged.agents, keys('agents'), (a) => a.name),
    hooks: visible(merged.hooks, keys('hooks'), (h) => h.key),
  };
}
