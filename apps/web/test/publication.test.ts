import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { DEFAULT_VISIBILITY, parseProfile, toSheet, type HarnessProfile } from '@harness-craft/sheet';

import { DEFAULT_SETTINGS, buildPublication, hideGroups } from '../lib/publication.ts';
import { formatSettings, parseSettings } from '../lib/savedSettings.ts';

const parsed = parseProfile(JSON.parse(readFileSync(new URL('../data/sample-profile.json', import.meta.url), 'utf8')));
if (!parsed.ok) throw new Error(parsed.errors.join(', '));
const SAMPLE: HarnessProfile = parsed.profile;

/** The sample with names in every place an MCP server, plugin or command name can sit. */
function loaded(): HarnessProfile {
  const p = structuredClone(SAMPLE);
  const c = p.claudeCode;
  assert.ok(c?.skills[0] && c.agents[0]);
  c.mcpServers.push({ ...c.mcpServers[0]!, name: 'acme-internal', calls: 5000 });
  c.skills[0].refs = { skills: [], agents: [], mcp: ['acme-internal'] };
  c.agents[0].mcpServers = ['acme-internal', 'acme-unlisted'];
  c.hooks.push({ event: 'PreToolUse', matcher: 'mcp__acme-internal__*', type: 'command', label: 'check' });
  c.commands.push({ name: 'acme-command', description: 'x' });
  c.plugins.push({ name: 'acme-plugin', marketplace: 'acme-market', version: null, enabled: true, uses: 0 });
  c.plan = 'max';
  p.warnings = ['acme-warning'];
  return p;
}
const sheet = (p: HarnessProfile) => toSheet(p, DEFAULT_VISIBILITY);

test('the default publication names no MCP server, plugin, command or warning', () => {
  const pub = buildPublication(loaded(), DEFAULT_SETTINGS);
  const text = JSON.stringify(pub);
  assert.equal(text.includes('acme'), false);
  for (const s of SAMPLE.claudeCode?.mcpServers ?? []) assert.equal(text.includes(`"${s.name}"`), false, s.name);
  assert.ok(parseProfile(pub.profile).ok, 'still a valid profile');
});

test('hiding MCP names changes nothing else on the sheet', () => {
  const profile = loaded();
  const named = sheet(buildPublication(profile, { ...DEFAULT_SETTINGS, mcpNames: true }).profile);
  const plain = sheet(buildPublication(profile, DEFAULT_SETTINGS).profile);
  const look = (m: typeof named) => m.equipment.map((s) => s.item && [s.item.icon, s.item.rarity, s.item.calls]);
  assert.deepEqual(look(plain), look(named));
  assert.deepEqual(plain.stats, named.stats);
  assert.deepEqual(plain.level, named.level);
  assert.equal(named.equipment[0]?.item?.name, 'acme-internal');
});

test('hidden items and the plan are gone from the data, and the input is not modified', () => {
  const profile = loaded();
  const before = JSON.stringify(profile);
  const groups = hideGroups(profile);
  const names = groups.flatMap((g) => g.items.slice(0, 1).map((i) => i.name));
  assert.equal(names.length, 4);
  const pub = buildPublication(profile, { handle: 'me', hidden: names, featured: [], mcpNames: true, plan: false });
  const left = hideGroups(pub.profile).flatMap((g) => g.items.map((i) => i.name));
  for (const name of names) assert.equal(left.includes(name), false, name);
  assert.equal(sheet(pub.profile).stage, null);
  assert.equal(JSON.stringify(profile), before);
});

test('a featured skill leads the sheet, but not when it is hidden', () => {
  const skills = hideGroups(SAMPLE)[0]!.items.map((i) => i.name);
  const last = skills.at(-1)!;
  const shown = buildPublication(SAMPLE, { ...DEFAULT_SETTINGS, featured: [last] });
  assert.deepEqual(shown.featured, [last]);
  const first = toSheet(shown.profile, { ...DEFAULT_VISIBILITY, featured: shown.featured }).skills.shown[0];
  assert.deepEqual([first?.name, first?.featured], [last, true]);
  const hidden = buildPublication(SAMPLE, { ...DEFAULT_SETTINGS, featured: [last], hidden: [last] });
  assert.equal(JSON.stringify(hidden).includes(`"${last}"`), false);
});

test('saved settings come back without the MCP choice, and broken ones are ignored', () => {
  const settings = { handle: 'me', hidden: ['a'], featured: ['b'], mcpNames: true, plan: false };
  assert.deepEqual(parseSettings(formatSettings(settings)), { ...settings, mcpNames: false });
  for (const text of [null, '{', '3']) assert.deepEqual(parseSettings(text), DEFAULT_SETTINGS);
});
