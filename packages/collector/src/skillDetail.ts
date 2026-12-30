// Skill folder shape (SKILL.md lines, file count) and the names a SKILL.md mentions (docs/collector-spec.md 「스킬 구성·부르는 것」).
import { readdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { describeError, type Diagnostics } from './diagnostics.js';
import { compareStrings, isMissing } from './fsutil.js';
import { lineCount, type RawDefinition } from './items.js';
import type { Agent, McpServer, Skill, SkillRefs, Source } from './types.js';

/** The walk stops here; a folder with more files is reported as this many. */
export const MAX_SKILL_FILES = 500;
/** Sub-folder depth below the skill folder that is still counted. */
export const MAX_SKILL_DEPTH = 4;

const SKILL_FILE = 'SKILL.md';
/** A name is a whole token when the characters around it are not one of these. */
const TOKEN_RUN = /[A-Za-z0-9_-]+/g;
const PLAIN_TOKEN = /^[A-Za-z0-9_-]+$/;
/** A skill or agent called by an ordinary word (`why`, `understand`) is easily just prose. */
const BARE_WORD = /^[a-z]+$/;
const MCP_PREFIX = 'mcp__';

/** A collected skill before refs are known. `body` is dropped by attachRefs. */
export type SkillDraft = { skill: Skill; body: string | null };

/**
 * Regular files under `dir` (dot entries skipped). Symlinked files count; symlinked folders are not entered, so a
 * link loop cannot run away. Capped at MAX_SKILL_FILES files and MAX_SKILL_DEPTH levels.
 */
export async function countSkillFiles(dir: string, diag: Diagnostics): Promise<number> {
  let count = 0;
  const walk = async (path: string, depth: number): Promise<void> => {
    let entries;
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch (err) {
      if (!isMissing(err)) diag.warn(path, `목록 읽기 실패 (${describeError(err)})`);
      return;
    }
    for (const e of entries.sort((a, b) => compareStrings(a.name, b.name))) {
      if (count >= MAX_SKILL_FILES) return;
      if (e.name.startsWith('.')) continue;
      const child = join(path, e.name);
      if (e.isFile()) count += 1;
      else if (e.isDirectory()) {
        if (depth < MAX_SKILL_DEPTH) await walk(child, depth + 1);
      } else if (e.isSymbolicLink() && (await isFileTarget(child, diag))) count += 1;
    }
  };
  await walk(dir, 0);
  return count;
}

async function isFileTarget(path: string, diag: Diagnostics): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch (err) {
    if (!isMissing(err)) diag.warn(path, `stat 실패 (${describeError(err)})`);
    return false;
  }
}

/** `lines` from the body; `files` only for a `<folder>/SKILL.md` skill (a loose `.md` skill has no folder of its own). */
export async function skillShape(def: RawDefinition, diag: Diagnostics): Promise<Pick<Skill, 'lines' | 'files'>> {
  const lines = def.body === undefined ? {} : { lines: lineCount(def.body) };
  if (def.path === undefined || !def.path.endsWith(`/${SKILL_FILE}`)) return lines;
  return { ...lines, files: await countSkillFiles(dirname(def.path), diag) };
}

function pluginOf(source: Source): string | null {
  return source.startsWith('plugin:') ? source.slice('plugin:'.length) : null;
}

/** Token → exported name. Exact names first; a plugin item's bare name only when no other item owns it. */
function nameIndex(items: ReadonlyArray<{ name: string; source: Source }>): Map<string, string> {
  const index = new Map<string, string>();
  for (const { name } of items) index.set(name, name);
  for (const { name, source } of items) {
    const plugin = pluginOf(source);
    const bare = plugin !== null && name.startsWith(`${plugin}:`) ? name.slice(plugin.length + 1) : null;
    if (bare && !index.has(bare)) index.set(bare, name);
  }
  return index;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

type Matcher = (body: string, tokens: ReadonlySet<string>) => boolean;

/**
 * Plain names are looked up in the body's token set; names with other characters (`plugin:name`) by a regex. With
 * `marked`, a single lowercase word only counts when written as `/word` or `` `word` ``.
 */
function matcherFor(token: string, marked: boolean): Matcher {
  if (marked && BARE_WORD.test(token)) {
    const re = new RegExp(`(?<=[/\`])${token}(?![A-Za-z0-9_-])`);
    return (body, tokens) => tokens.has(token) && re.test(body);
  }
  if (PLAIN_TOKEN.test(token)) return (_body, tokens) => tokens.has(token);
  const re = new RegExp(`(?<![A-Za-z0-9_-])${escapeRegExp(token)}(?![A-Za-z0-9_-])`);
  return (body) => re.test(body);
}

type Kind = ReadonlyArray<readonly [Matcher, string]>;

function kindOf(index: ReadonlyMap<string, string>, marked: boolean): Kind {
  return [...index].map(([token, name]) => [matcherFor(token, marked), name] as const);
}

function found(kind: Kind, body: string, tokens: ReadonlySet<string>, self: string | null): string[] {
  const names = new Set<string>();
  for (const [match, name] of kind) if (name !== self && match(body, tokens)) names.add(name);
  return [...names].sort(compareStrings);
}

/** Servers named by `mcp__<server>__…` in the body. */
function mcpPrefixed(body: string, servers: readonly string[]): string[] {
  return servers.filter((s) => body.includes(`${MCP_PREFIX}${s}__`));
}

/**
 * Adds `refs` to each skill: names its SKILL.md mentions as a whole token (not next to [A-Za-z0-9_-]) that are other
 * skills of this tool, defined (non-builtin) agents, or configured MCP servers (also as `mcp__<server>__`). A skill or
 * agent whose name is one lowercase word counts only as `/word` or `` `word` ``. Names
 * are the exported (already redacted) ones. A skill that names nothing gets no `refs`. Bodies are dropped here.
 */
export function attachRefs(drafts: readonly SkillDraft[], agents: readonly Agent[], mcp: readonly McpServer[]): Skill[] {
  const skills = kindOf(nameIndex(drafts.map((d) => d.skill)), true);
  const defined = kindOf(nameIndex(agents.filter((a) => a.source !== 'builtin')), true);
  // Server names are usually written plainly when meant (`notion`, `exa`), so they are not held to /word.
  const servers = kindOf(new Map(mcp.map((s) => [s.name, s.name])), false);
  const serverNames = mcp.map((s) => s.name);
  return drafts.map(({ skill, body }) => {
    if (body === null) return skill;
    const tokens = new Set(body.match(TOKEN_RUN) ?? []);
    const refs: SkillRefs = {
      skills: found(skills, body, tokens, skill.name),
      agents: found(defined, body, tokens, null),
      mcp: [...new Set([...found(servers, body, tokens, null), ...mcpPrefixed(body, serverNames)])].sort(compareStrings),
    };
    const empty = refs.skills.length === 0 && refs.agents.length === 0 && refs.mcp.length === 0;
    return empty ? skill : { ...skill, refs };
  });
}
