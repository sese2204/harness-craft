// Contract between the share template (share/entry.tsx, scripts/build-share-template.mjs) and the CLI (docs/share-spec.md).
// No imports with runtime code: the browser bundle, the web studio and the build script load this module.
import type { HarnessProfile } from './types.js';

/** Id of the element the sheet renders into. */
export const SHARE_ROOT_ID = 'harness-share-root';
/** Id of the `<script type="application/json">` element that carries ShareData. */
export const SHARE_DATA_ID = 'harness-share-data';
/** Appears exactly once in dist/share-template.html; the CLI swaps it for the escaped ShareData JSON. */
export const SHARE_PLACEHOLDER = '__HARNESS_SHARE_DATA__';
export const SHARE_TEMPLATE_FILE = 'share-template.html';

export const DEFAULT_SHARE_HANDLE = 'player';
/** Display name only (nothing is verified or sent), counted in code points so Korean and emoji count as one each. */
export const SHARE_NAME_MAX_LENGTH = 32;
// C0 controls and DEL. Other text (Korean, emoji, `<`) is fine: the CLI escapes the JSON before it goes into HTML.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

export type ShareNameResult = { ok: true; name: string } | { ok: false; error: string };

/** Trims and drops leading `@`. Empty → DEFAULT_SHARE_HANDLE. Control characters or more than 32 characters → error. */
export function validateShareName(raw: string): ShareNameResult {
  const name = raw.trim().replace(/^@+/, '').trim();
  if (name === '') return { ok: true, name: DEFAULT_SHARE_HANDLE };
  if (CONTROL_CHARS.test(name)) return { ok: false, error: '제어 문자(줄바꿈·탭 등)는 쓸 수 없습니다' };
  const length = [...name].length;
  if (length > SHARE_NAME_MAX_LENGTH) {
    return { ok: false, error: `${SHARE_NAME_MAX_LENGTH}자까지 쓸 수 있습니다 (지금 ${length}자)` };
  }
  return { ok: true, name };
}

export interface ShareData {
  handle: string;
  profile: HarnessProfile;
  /** Skills drawn first, in this order. Files made before 0.1.5 have none. */
  featured?: readonly string[];
}

export const SITE_URL = 'https://sese2204.github.io/harness-craft/';

/** Start of the address fragment that carries an OpenPayload: raw deflate, base64url. */
export const OPEN_HASH = '#p=';

/** What the CLI hands to the web page. Hidden items, descriptions and MCP names are already out. */
export interface OpenPayload {
  v: 1;
  name?: string;
  featured: readonly string[];
  profile: HarnessProfile;
}

export const REPO_URL = 'https://github.com/sese2204/harness-craft';

/** The README line for a card next to it. The link lets a visitor find out how to make one. */
export function readmeLine(fileName: string): string {
  return `<a href="${REPO_URL}"><img src="./${encodeURIComponent(fileName)}" alt="harness-craft card" width="840"></a>`;
}

/** The skills of `wanted` that are in the profile, spelled as there, so a hidden name never comes back through this list. */
export function featuredSkills(profile: HarnessProfile, wanted: readonly string[]): string[] {
  const names = [profile.claudeCode, profile.codex, profile.pi].flatMap((t) => t?.skills.map((s) => s.name) ?? []);
  return [...new Set(wanted.flatMap((w) => names.find((n) => n === w) ?? names.find((n) => n.toLowerCase() === w.toLowerCase()) ?? []))];
}

/** Input of the README card renderer (share/card.tsx). */
export interface CardData extends ShareData {
  /** Print MCP names next to the skill and agent names. */
  names: boolean;
}

const HTML_UNSAFE: Readonly<Record<string, string>> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/** JSON safe to place inside `<script>`: no `</script>`, `<!--` or line separators survive as raw characters. */
export function escapeJsonForHtml(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (ch) => HTML_UNSAFE[ch] ?? ch);
}

/** Replaces the one placeholder in the template. Throws when it is missing or appears more than once. */
export function fillShareTemplate(template: string, data: unknown): string {
  const at = template.indexOf(SHARE_PLACEHOLDER);
  if (at === -1 || template.indexOf(SHARE_PLACEHOLDER, at + 1) !== -1) {
    throw new Error(`공유 템플릿에 자리표시자 ${SHARE_PLACEHOLDER} 가 정확히 한 번 있어야 합니다.`);
  }
  return `${template.slice(0, at)}${escapeJsonForHtml(data)}${template.slice(at + SHARE_PLACEHOLDER.length)}`;
}
