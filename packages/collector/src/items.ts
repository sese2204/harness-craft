import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import { describeError, type Diagnostics } from './diagnostics.js';
import { parseFrontmatter, stringField } from './frontmatter.js';
import { compareStrings, isMissing, listEntries, readTextOrNull } from './fsutil.js';
import type { Instructions } from './types.js';

/**
 * Frontmatter-derived fields of one markdown definition (skill, agent, command). Unredacted. `path` is never exported.
 * `body` (the whole file) is kept for skills only, to count lines and find names in it; it never reaches the profile.
 */
export type RawDefinition = { fallbackName: string; data: Record<string, unknown>; path?: string; body?: string };

async function readDefinition(path: string, fallbackName: string, diag: Diagnostics, keepBody = false): Promise<RawDefinition | null> {
  const text = await readTextOrNull(path, diag);
  if (text === null) return null;
  const fm = parseFrontmatter(text);
  if (fm.error) diag.warn(path, fm.error);
  return keepBody ? { fallbackName, data: fm.data, path, body: text } : { fallbackName, data: fm.data, path };
}

/** `<dir>/SKILL.md` as a skill named `name`, or null when there is no such file. */
export async function readSkillDefinition(dir: string, name: string, diag: Diagnostics): Promise<RawDefinition | null> {
  return readDefinition(join(dir, 'SKILL.md'), name, diag, true);
}

/** `<dir>/<name>/SKILL.md` for each direct sub-folder that has one (symlinks followed). */
export async function readSkillDefinitions(dir: string, diag: Diagnostics): Promise<RawDefinition[]> {
  const out: RawDefinition[] = [];
  for (const folder of await listEntries(dir, 'dir', diag)) {
    const def = await readSkillDefinition(join(dir, folder), folder, diag);
    if (def) out.push(def);
  }
  return out;
}

/** Line count of a text: a trailing newline does not start another line. */
export function lineCount(text: string): number {
  const newlines = text.split('\n').length - 1;
  return text.length === 0 ? 0 : newlines + (text.endsWith('\n') ? 0 : 1);
}

/** `<dir>/*.md` (non-recursive). */
export async function readFlatDefinitions(dir: string, diag: Diagnostics): Promise<RawDefinition[]> {
  const out: RawDefinition[] = [];
  for (const file of await listEntries(dir, 'file', diag)) {
    if (!file.endsWith('.md')) continue;
    const def = await readDefinition(join(dir, file), file.slice(0, -'.md'.length), diag);
    if (def) out.push(def);
  }
  return out;
}

/** `<dir>/**\/*.md`; nested names are joined with ':' (commands/frontend/test.md -> frontend:test). */
export async function readNestedDefinitions(dir: string, diag: Diagnostics): Promise<RawDefinition[]> {
  const out: RawDefinition[] = [];
  const walk = async (rel: string[]): Promise<void> => {
    const here = join(dir, ...rel);
    for (const sub of await listEntries(here, 'dir', diag)) await walk([...rel, sub]);
    for (const def of await readFlatDefinitions(here, diag)) {
      out.push({ ...def, fallbackName: [...rel, def.fallbackName].join(':') });
    }
  };
  await walk([]);
  return out.sort((a, b) => compareStrings(a.fallbackName, b.fallbackName));
}

/** Size and line count only. The body is read to count lines and then dropped. */
export async function readInstructions(path: string, diag: Diagnostics): Promise<Instructions> {
  const absent: Instructions = { present: false, lines: 0, bytes: 0 };
  try {
    const s = await stat(path);
    if (!s.isFile()) return absent;
  } catch (err) {
    if (!isMissing(err)) diag.warn(path, `stat 실패 (${describeError(err)})`);
    return absent;
  }
  const text = await readTextOrNull(path, diag);
  if (text === null) return absent;
  return { present: true, lines: lineCount(text), bytes: Buffer.byteLength(text, 'utf8') };
}

/** Number of non-hidden files directly under `dir`. */
export async function countFiles(dir: string, diag: Diagnostics): Promise<number> {
  return (await listEntries(dir, 'file', diag)).length;
}

export { stringField };
