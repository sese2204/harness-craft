// What `share` and `card` remember between runs, so an update cannot publish a name that was hidden last time
// (docs/share-spec.md 「저장되는 설정」). Only options the user typed are kept; nothing from the scan is.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { validateShareName } from './shareFormat.js';

export const SETTINGS_FILE = '.harness-craft.json';

export interface SavedSettings {
  name?: string;
  hide: string[];
  feature: string[];
  /** false once --no-plan was given. */
  plan: boolean;
}

/** What this run was asked for. A missing value means the option was not typed. */
export interface GivenSettings {
  name?: string;
  hide?: readonly string[];
  feature?: readonly string[];
  noPlan: boolean;
}

export const NO_SETTINGS: SavedSettings = { hide: [], feature: [], plan: true };

export const settingsPath = (home: string): string => join(home, SETTINGS_FILE);

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((v) => typeof v === 'string');

/** A missing file is no settings. A broken one stops the run: going on would publish names the user had hidden. */
export async function loadSettings(home: string): Promise<SavedSettings> {
  let text: string;
  try {
    text = await readFile(settingsPath(home), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return NO_SETTINGS;
    throw err;
  }
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    // Falls through to the error below.
  }
  const { name, hide, feature, plan } = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const nameOk = name === undefined || (typeof name === 'string' && validateShareName(name).ok);
  if (!nameOk || !isStrings(hide) || !isStrings(feature) || typeof plan !== 'boolean') {
    throw new SettingsError(`저장된 설정 ~/${SETTINGS_FILE} 을 읽을 수 없습니다. 숨긴 이름이 공개되지 않도록 멈췄습니다. 파일을 고치거나, --reset 으로 새로 시작하세요.`);
  }
  return { ...(typeof name === 'string' ? { name } : {}), hide, feature, plan };
}

export class SettingsError extends Error {}

/** `--hide` adds to the saved list, the other options replace what was saved. */
export function mergeSettings(saved: SavedSettings, given: GivenSettings): SavedSettings {
  const name = given.name ?? saved.name;
  return {
    ...(name !== undefined ? { name } : {}),
    hide: [...new Set([...saved.hide, ...(given.hide ?? [])])],
    feature: [...new Set(given.feature ?? saved.feature)],
    plan: saved.plan && !given.noPlan,
  };
}

export const sameSettings = (a: SavedSettings, b: SavedSettings): boolean =>
  JSON.stringify([a.name, a.hide, a.feature, a.plan]) === JSON.stringify([b.name, b.hide, b.feature, b.plan]);

export async function saveSettings(home: string, settings: SavedSettings): Promise<void> {
  await writeFile(settingsPath(home), `${JSON.stringify(settings, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
}

/** One line on the settings in use, or null when there are none. */
export function settingsLine(settings: SavedSettings): string | null {
  const parts = [
    ...(settings.name !== undefined ? [`이름 ${settings.name}`] : []),
    ...(settings.hide.length > 0 ? [`숨김 ${settings.hide.join(', ')}`] : []),
    ...(settings.feature.length > 0 ? [`대표 스킬 ${settings.feature.join(', ')}`] : []),
    ...(settings.plan ? [] : ['구독 뺌']),
  ];
  return parts.length > 0 ? `기억한 설정: ${parts.join(' · ')} (~/${SETTINGS_FILE}, --reset 으로 지움)` : null;
}
