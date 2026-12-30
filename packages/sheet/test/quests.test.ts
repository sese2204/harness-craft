import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextQuests, toSheet } from '../src/index.js';
import { agent, claudeSource, hook, mcp, profile, skill, visibility } from './helpers.js';

const quests = (source: Parameters<typeof claudeSource>[0]) => nextQuests(toSheet(profile({ claudeCode: claudeSource(source) }), visibility()));

test('a new sheet is told how to fill its empty places, and how to grow', () => {
  const q = quests({ mcpServers: [], skills: [skill('first', 2)], agents: [], hooks: [] });
  assert.deepEqual(q.map((x) => x.reward), ['투구 획득', '첫 파티원 합류', '레어 등급으로 승급']);
  assert.equal(q[2]?.task, 'first 3번 더 쓰기');
});

test('a full sheet gets the closest skill tier and the next level only', () => {
  const q = quests({
    mcpServers: Array.from({ length: 6 }, (_, i) => mcp(`m${i}`, 10)),
    skills: [skill('done', 500), skill('near', 98), skill('far', 6)],
    agents: [agent('a', 1)],
    hooks: [hook('Stop')],
  });
  assert.equal(q[0]?.task, 'near 2번 더 쓰기');
  assert.equal(q[0]?.reward, '레전더리 등급으로 승급');
  assert.match(q[1]?.reward ?? '', /^LV\.\d+/);
  assert.equal(q.length, 2);
});
