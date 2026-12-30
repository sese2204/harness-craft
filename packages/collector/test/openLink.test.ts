import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inflateRawSync } from 'node:zlib';

import { mcpIcon } from '@harness-craft/sheet';

import { collectProfile } from '../src/collect.js';
import { canOpen, openUrl } from '../src/openLink.js';
import { NO_SETTINGS } from '../src/settings.js';
import { OPEN_HASH, SITE_URL, type OpenPayload } from '../src/shareFormat.js';
import { LEAK_MARKERS, makeHome } from './helpers.js';

const read = (url: string): OpenPayload => JSON.parse(inflateRawSync(Buffer.from(url.split(OPEN_HASH)[1] as string, 'base64url')).toString('utf8')) as OpenPayload;

test('the link carries the character without MCP names, descriptions, commands, plugins or saved hidden names', async () => {
  const { home, cleanup } = await makeHome({ pi: true });
  try {
    const profile = await collectProfile({ home, codexHome: `${home}/.codex`, piAgentDir: `${home}/.pi/agent`, usage: true, plan: true });
    const url = openUrl(profile, NO_SETTINGS, mcpIcon);
    assert.ok(url.startsWith(`${SITE_URL}preview/#p=`));
    assert.match(url.split('#p=')[1] as string, /^[\w-]+$/);
    const all = read(url);
    const text = JSON.stringify(all);
    const tools = [profile.claudeCode, profile.codex, profile.pi].filter((t) => t != null);
    for (const s of tools.flatMap((t) => t.mcpServers)) assert.equal(text.includes(`"${s.name}"`), false, s.name);
    for (const marker of [...LEAK_MARKERS, home]) assert.equal(text.includes(marker), false, marker);
    const linked = [all.profile.claudeCode, all.profile.codex, all.profile.pi].filter((t) => t != null);
    assert.ok(linked.every((t) => t.commands.length === 0 && t.skills.every((s) => s.description === '')));
    assert.equal(all.profile.claudeCode?.plugins.length, 0);

    const skill = profile.claudeCode?.skills[0]?.name as string;
    const kept = read(openUrl(profile, { name: 'me', hide: [skill], feature: ['x'], plan: false }, mcpIcon));
    assert.deepEqual([kept.name, kept.featured, kept.profile.claudeCode?.plan], ['me', ['x'], null]);
    assert.equal(JSON.stringify(kept).includes(`"${skill}"`), false);
  } finally {
    await cleanup();
  }
});

test('nothing is offered without a terminal', () => {
  assert.equal(canOpen({ CI: '1' }), false);
  assert.equal(canOpen({ SSH_CONNECTION: 'x' }), false);
});
