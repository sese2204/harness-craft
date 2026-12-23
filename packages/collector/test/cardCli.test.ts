// Runs the built CLI (dist/cli.js) so the card renderer is found next to it, as in the published package.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { LEAK_MARKERS, makeHome } from './helpers.js';

const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const run = (args: string[], cwd: string) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', timeout: 30_000 });
/** Text a viewer or a search engine can read: everything outside <style> and the font notice. */
const visible = (svg: string) => svg.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<!--[\s\S]*?-->/, '');

async function withHome(fn: (home: string) => Promise<void>): Promise<void> {
  const { home, cleanup } = await makeHome({ pi: true });
  try {
    await fn(home);
  } finally {
    await cleanup();
  }
}

test('card writes a self-contained SVG and prints the README line', () =>
  withHome(async (home) => {
    const r = run(['card', '--home', home, '--name', 'sese2204'], home);
    assert.equal(r.status, 0, r.stderr);
    const svg = await readFile(join(home, 'harness-card.svg'), 'utf8');
    assert.match(visible(svg), /^\s*<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    assert.match(visible(svg), /@sese2204/);
    assert.match(svg, /prefers-reduced-motion/);
    // GitHub shows it through <img>: scripts and outside resources would not run or load.
    assert.equal(/<script|<foreignObject|\bon\w+=|(?:href|src)=|url\((?!data:|#)/i.test(svg), false);
    assert.ok(Buffer.byteLength(svg) < 200 * 1024, `${Buffer.byteLength(svg)} bytes`);
    assert.match(r.stderr, /<img src="\.\/harness-card\.svg"/);
  }));

test('no item names by default; --names prints equipped MCP names and --hide removes them', () =>
  withHome(async (home) => {
    const profileRun = run(['scan', '--json', '--home', home], home);
    const profile = JSON.parse(profileRun.stdout);
    const tools = [profile.claudeCode, profile.codex, profile.pi];
    const names: string[] = tools.flatMap((t) => [...t.mcpServers, ...t.skills, ...(t.agents ?? [])].map((i: { name: string }) => i.name));

    assert.equal(run(['card', '--home', home], home).status, 0);
    const plain = visible(await readFile(join(home, 'harness-card.svg'), 'utf8'));
    for (const name of names) assert.equal(plain.includes(name), false, `name in the card: ${name}`);

    assert.equal(run(['card', '--home', home, '--names', '--out', 'names.svg'], home).status, 0);
    const named = visible(await readFile(join(home, 'names.svg'), 'utf8'));
    const printed = names.find((name) => named.includes(`>${name}</text>`));
    assert.ok(printed, 'an equipped MCP name is printed');
    assert.equal(run(['card', '--home', home, '--names', '--hide', printed, '--out', 'hidden.svg'], home).status, 0);
    assert.equal((await readFile(join(home, 'hidden.svg'), 'utf8')).includes(`>${printed}</text>`), false);
    for (const marker of [...LEAK_MARKERS, home]) assert.equal(named.includes(marker), false, `marker leaked: ${marker}`);
  }));

test('markup in the name is escaped and options of other commands are rejected', () =>
  withHome(async (home) => {
    assert.equal(run(['card', '--no-usage', '--home', home, '--name', '</text><b>&'], home).status, 0);
    const svg = await readFile(join(home, 'harness-card.svg'), 'utf8');
    assert.equal(svg.includes('<b>'), false);
    assert.match(svg, /&lt;\/text&gt;&lt;b&gt;&amp;/);
    for (const flag of ['--descriptions', '--json']) {
      const bad = run(['card', flag, '--home', home, '--out', 'bad.svg'], home);
      assert.equal(bad.status, 2, flag);
    }
    assert.equal(run(['share', '--names', '--home', home], home).status, 2);
    assert.equal(existsSync(join(home, 'bad.svg')), false);
  }));
