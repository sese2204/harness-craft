import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseProfile, toSheet } from '../src/index.js';
import { agent, claudeSource, codexSource, mcp, profile, skill, visibility } from './helpers.js';

test('skill cards: last use, SKILL.md shape and refs merged across tools; hidden names leave refs', () => {
  const claude = claudeSource({
    skills: [
      skill('deploy', 3, { lastUsedAt: '2026-11-01T09:00:00.000Z', lines: 220, files: 5, refs: { skills: ['check'], agents: ['rev'], mcp: ['gh'] } }),
      skill('check', 2, { source: 'project' }),
    ],
    agents: [agent('rev', 1)],
    mcpServers: [mcp('gh', 1)],
  });
  const codex = codexSource({
    skills: [skill('deploy', 1, { lastUsedAt: '2026-11-17T01:00:00Z', lines: 200, files: 7, refs: { skills: [], agents: [], mcp: ['exa'] } })],
  });
  const sheet = toSheet(profile({ claudeCode: claude, codex }), visibility());
  const deploy = sheet.skills.shown.find((s) => s.name === 'deploy');
  assert.deepEqual(
    { lastUsedAt: deploy?.lastUsedAt, lines: deploy?.lines, files: deploy?.files, refs: deploy?.refs },
    { lastUsedAt: '2026.11.17', lines: 220, files: 7, refs: { skills: ['check'], agents: ['rev'], mcp: ['exa', 'gh'] } },
  );
  const check = sheet.skills.shown.find((s) => s.name === 'check');
  assert.deepEqual([check?.acquired, check?.lastUsedAt, check?.lines, check?.files], ['저장소', null, null, null]);
  assert.deepEqual(check?.refs, { skills: [], agents: [], mcp: [] });

  const hidden = toSheet(profile({ claudeCode: claude, codex }), visibility({ hidden: { mcp: ['gh'], skills: ['check'], agents: ['rev'], hooks: [] } }));
  assert.deepEqual(hidden.skills.shown.find((s) => s.name === 'deploy')?.refs, { skills: [], agents: [], mcp: ['exa'] });
});

test('acquired: 직접 제작 beats 저장소, which beats a plugin', () => {
  const p = profile({
    claudeCode: claudeSource({ skills: [skill('both', 2, { source: 'project' }), skill('repo', 1, { source: 'project' })] }),
    codex: codexSource({ skills: [skill('both', 1), skill('repo', 1, { source: 'plugin:kit' })] }),
  });
  const shown = toSheet(p, visibility()).skills.shown;
  assert.equal(shown.find((s) => s.name === 'both')?.acquired, '직접 제작');
  assert.equal(shown.find((s) => s.name === 'repo')?.acquired, '저장소');
});

test('validator: old profiles pass, new optional fields are checked', () => {
  const old = profile({ claudeCode: claudeSource({ skills: [skill('a', 1)] }) });
  assert.equal(parseProfile(JSON.parse(JSON.stringify(old))).ok, true);
  const fresh = profile({
    claudeCode: claudeSource({ skills: [skill('a', 1, { lines: 3, files: 1, refs: { skills: [], agents: ['x'], mcp: [] } }), skill('b', 1)] }),
  });
  assert.equal(parseProfile(JSON.parse(JSON.stringify(fresh))).ok, true);

  const bad = JSON.parse(JSON.stringify(fresh)) as Record<string, any>;
  bad.claudeCode.skills[0].lines = -1;
  bad.claudeCode.skills[0].refs = { skills: [1], agents: [], mcp: [] };
  const result = parseProfile(bad);
  assert.deepEqual(result.ok ? [] : result.errors, [
    'claudeCode.skills[0].lines 값이 올바르지 않습니다',
    'claudeCode.skills[0].refs.skills 값이 올바르지 않습니다',
  ]);
});
