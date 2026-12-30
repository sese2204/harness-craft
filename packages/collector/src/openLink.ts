// `harness-craft` → browser: the profile travels in the part of the address after `#`, which browsers never send to a
// server (docs/web-spec.md 「명령에서 바로 열기」). The page may stay in the browser history, so names that are hidden
// by default are taken out before the link is made.
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { deflateRawSync } from 'node:zlib';

import { hideMcpNames, mapTools, onlyDrawn } from './mcpAlias.js';
import type { SavedSettings } from './settings.js';
import { OPEN_HASH, SITE_URL, type OpenPayload } from './shareFormat.js';
import { prepareShareProfile } from './shareProfile.js';
import type { HarnessProfile } from './types.js';

export function openUrl(profile: HarnessProfile, settings: SavedSettings, iconOf: (name: string) => string): string {
  const shared = onlyDrawn(prepareShareProfile(profile, { hide: settings.hide, descriptions: false }).profile);
  const planned = settings.plan ? shared : mapTools(shared, (tool) => ('plan' in tool ? { ...tool, plan: null } : tool));
  const payload: OpenPayload = {
    v: 1,
    ...(settings.name !== undefined ? { name: settings.name } : {}),
    featured: settings.feature,
    profile: hideMcpNames(planned, iconOf),
  };
  return `${SITE_URL}preview/${OPEN_HASH}${deflateRawSync(JSON.stringify(payload), { level: 9 }).toString('base64url')}`;
}

/** Someone is at this terminal, and a browser on this computer is theirs. */
export function canOpen(env: NodeJS.ProcessEnv = process.env): boolean {
  return process.stdin.isTTY === true && process.stderr.isTTY === true && !env.CI && !env.SSH_CONNECTION;
}

/** Enter or `y` opens; anything else, end of input and Ctrl+C do not. */
export async function askToOpen(): Promise<boolean> {
  process.stderr.write(
    '\n설명과 MCP 이름을 뺀 기록을 주소의 # 뒤에 담아 엽니다. 서버로 가지는 않지만 브라우저 방문 기록에 남을 수 있습니다.\n',
  );
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  const closed = new Promise<null>((resolve) => rl.once('close', () => resolve(null)));
  try {
    const answer = await Promise.race([rl.question('Enter 를 누르면 브라우저에서 내 캐릭터가 열립니다 (n: 열지 않음) '), closed]);
    return answer !== null && ['', 'y', 'yes'].includes(answer.trim().toLowerCase());
  } finally {
    rl.close();
  }
}

function run(command: string, args: readonly string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.once('error', () => resolve(false));
    child.once('spawn', () => {
      child.unref();
      resolve(true);
    });
  });
}

/** False when no opener could be started. */
export async function openInBrowser(url: string): Promise<boolean> {
  if (process.platform === 'darwin') return run('open', [url]);
  if (process.platform !== 'win32') return run('xdg-open', [url]);
  // Windows cuts addresses at about 2,000 characters, so a small local page carries it on.
  const page = join(await mkdtemp(join(tmpdir(), 'harness-craft-')), 'open.html');
  await writeFile(page, `<!doctype html><meta charset="utf-8"><title>harness-craft</title><script>location.replace(${JSON.stringify(url)})</script>`, 'utf8');
  return run('explorer.exe', [page]);
}
