// Repository skills (`<repo>/.claude/skills/<name>/SKILL.md`) found through the folders sessions ran in (docs/collector-spec.md 「저장소 스킬」).
import { dirname, isAbsolute, join, resolve } from 'node:path';

import type { Diagnostics } from '../diagnostics.js';
import { compareStrings, listEntries } from '../fsutil.js';
import { readSkillDefinition, type RawDefinition } from '../items.js';

export type ProjectHints = {
  /** Called name -> cwds it was called from. */
  skillCwds: ReadonlyMap<string, ReadonlySet<string>>;
  /** Every other folder worth trying: all transcript cwds and the `projects` keys of ~/.claude.json. */
  knownCwds: Iterable<string>;
};

export type FoundProjectSkill = { name: string; def: RawDefinition };

/** `cwd` and its parents, nearest first, stopping before `home` (its ~/.claude/skills is the user level) and the root. */
export function ancestorsBelowHome(cwd: string, home: string): string[] {
  const out: string[] = [];
  const stop = resolve(home);
  let dir = resolve(cwd);
  while (dir !== stop && dirname(dir) !== dir) {
    out.push(dir);
    dir = dirname(dir);
  }
  return out;
}

/** Lists `<dir>/.claude/skills` once per folder. Names come from the listing, so a called name never builds a path. */
function skillFolders(diag: Diagnostics): (dir: string) => Promise<ReadonlySet<string>> {
  const cache = new Map<string, Promise<ReadonlySet<string>>>();
  return (dir) => {
    let hit = cache.get(dir);
    if (hit === undefined) {
      hit = listEntries(join(dir, '.claude', 'skills'), 'dir', diag).then((names) => new Set(names));
      cache.set(dir, hit);
    }
    return hit;
  };
}

function uniqueAncestors(cwds: Iterable<string>, home: string): string[] {
  const absolute = [...new Set(cwds)].filter((c) => isAbsolute(c)).sort(compareStrings);
  return [...new Set(absolute.flatMap((c) => ancestorsBelowHome(c, home)))];
}

/**
 * For each name (in order), the first `<dir>/.claude/skills/<name>/SKILL.md` where dir walks up from the cwds the name
 * was called from, then from every known cwd (a deleted worktree's skill may still live in the main checkout).
 * Missing folders are skipped silently. Paths stay in memory; only the definition is returned.
 */
export async function findProjectSkills(
  names: readonly string[],
  hints: ProjectHints,
  home: string,
  diag: Diagnostics,
): Promise<FoundProjectSkill[]> {
  const foldersOf = skillFolders(diag);
  const fallback = uniqueAncestors(hints.knownCwds, home);
  const out: FoundProjectSkill[] = [];
  for (const name of [...new Set(names)].sort(compareStrings)) {
    const own = uniqueAncestors(hints.skillCwds.get(name) ?? [], home);
    for (const dir of [...new Set([...own, ...fallback])]) {
      if (!(await foldersOf(dir)).has(name)) continue;
      const def = await readSkillDefinition(join(dir, '.claude', 'skills', name), name, diag);
      if (def) {
        out.push({ name, def });
        break;
      }
    }
  }
  return out;
}
