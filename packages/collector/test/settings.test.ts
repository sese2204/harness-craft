// Saved settings, featured skills and MCP aliases of `share` and `card`, through the built CLI.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { SHARE_DATA_ID, type ShareData } from '../src/shareFormat.js';
import { makeHome } from './helpers.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

function runner(home: string) {
  const run = (...args: string[]) => spawnSync(process.execPath, [CLI, ...args, '--home', home], { cwd: home, encoding: 'utf8', timeout: 30_000 });
  const share = async (...args: string[]): Promise<{ data: ShareData; html: string; stderr: string }> => {
    const r = run('share', ...args);
    assert.equal(r.status, 0, r.stderr);
    const html = await readFile(join(home, 'harness-sheet.html'), 'utf8');
    const open = `<script type="application/json" id="${SHARE_DATA_ID}">`;
    const start = html.indexOf(open) + open.length;
    return { data: JSON.parse(html.slice(start, html.indexOf('</script>', start))) as ShareData, html, stderr: r.stderr };
  };
  return { run, share, settings: join(home, '.harness-craft.json') };
}

async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const { home, cleanup } = await makeHome({ pi: true });
  try {
    await fn(home);
  } finally {
    await cleanup();
  }
}

test('share hides MCP names, even with descriptions, unless --names is given', () =>
  withHome(async (home) => {
    const { share, settings } = runner(home);
    const named = (await share('--names', '--descriptions')).data.profile;
    const servers = [named.claudeCode, named.codex, named.pi].flatMap((t) => t?.mcpServers ?? []);
    assert.ok(servers.length > 3);
    const plain = await share('--descriptions');
    const shown = [plain.data.profile.claudeCode, plain.data.profile.codex, plain.data.profile.pi].flatMap((t) => t?.mcpServers ?? []);
    assert.equal(shown.length, servers.length);
    for (const s of shown) {
      assert.match(s.name, /^비공개-\d+$/);
      assert.deepEqual([s.package, s.host, s.command], [undefined, undefined, undefined]);
    }
    for (const s of servers) assert.equal(JSON.stringify(plain.data.profile).includes(`"${s.name}"`), false, s.name);
    assert.equal(existsSync(settings), false, 'nothing to remember, no file');
  }));

test('a name hidden once stays hidden in later runs of both commands, until --reset', () =>
  withHome(async (home) => {
    const { run, share, settings } = runner(home);
    const skills = (d: ShareData) => d.profile.claudeCode?.skills.map((s) => s.name) ?? [];
    const before = skills((await share()).data);
    const [first, second] = before;
    assert.ok(first && second);
    await share('--name', 'me', '--hide', first, '--no-plan');
    const again = await share('--hide', second);
    assert.equal(again.data.handle, 'me');
    assert.equal(skills(again.data).includes(first) || skills(again.data).includes(second), false);
    assert.equal(again.data.profile.claudeCode?.plan, null);
    assert.match(again.stderr, /기억한 설정: 이름 me · 숨김 /);
    const card = run('card');
    assert.equal(card.status, 0, card.stderr);
    const svg = await readFile(join(home, 'harness-card.svg'), 'utf8');
    assert.ok(svg.includes('@me') && !svg.includes(`>${first}<`));

    const reset = await share('--reset');
    assert.deepEqual(skills(reset.data), before);
    assert.deepEqual(JSON.parse(await readFile(settings, 'utf8')), { hide: [], feature: [], plan: true });
  }));

test('broken settings stop the run instead of publishing hidden names', () =>
  withHome(async (home) => {
    const { run, settings } = runner(home);
    for (const text of ['{', '{"hide":"x","feature":[],"plan":true}', '[]']) {
      await writeFile(settings, text);
      const r = run('share');
      assert.equal(r.status, 1);
      assert.match(r.stderr, /저장된 설정 .* 읽을 수 없습니다/);
      assert.equal(existsSync(join(home, 'harness-sheet.html')), false);
      assert.equal(await readFile(settings, 'utf8'), text, 'left for the user to fix');
    }
    assert.equal(run('share', '--reset').status, 0);
  }));

test('featured skills lead the card; a hidden or unknown one is reported and stays out', () =>
  withHome(async (home) => {
    const { run, share } = runner(home);
    const { data } = await share();
    const names = data.profile.claudeCode?.skills.map((s) => s.name) ?? [];
    const pick = names.at(-1) as string;
    const picked = await share('--feature', pick.toUpperCase(), '--feature', 'no-such-skill');
    assert.deepEqual(picked.data.featured, [pick]);
    assert.match(picked.stderr, /대표 스킬을 찾지 못함: no-such-skill/);
    assert.equal(run('card').status, 0);
    const svg = await readFile(join(home, 'harness-card.svg'), 'utf8');
    assert.ok(svg.indexOf(`>${pick}</text>`) > 0);
    assert.equal(/class="cast"[\s\S]*?font-size="14"[^>]*>([^<]+)</.exec(svg)?.[1], pick, 'shouted first');
    const hidden = await share('--hide', pick);
    assert.deepEqual(hidden.data.featured, []);
  }));

test('a computer without any of the tools is told so', async () => {
  const home = await mkdtemp(join(tmpdir(), 'harness-empty-'));
  try {
    const { run } = runner(home);
    for (const command of ['card', 'share']) {
      const r = run(command);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stderr, /찾지 못해 빈 캐릭터로 만들었습니다/);
    }
    const svg = await readFile(join(home, 'harness-card.svg'), 'utf8');
    assert.ok(svg.includes('새내기 모험가') && svg.includes('>스킬 0 · 파티 0<'));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
