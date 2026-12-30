import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { ancestorsBelowHome } from '../src/claude/projectSkills.js';
import { collectProfile } from '../src/collect.js';
import { Diagnostics } from '../src/diagnostics.js';
import { prepareShareProfile } from '../src/shareProfile.js';
import { attachRefs, countSkillFiles, MAX_SKILL_FILES } from '../src/skillDetail.js';
import type { Agent, HarnessProfile, McpServer, Skill } from '../src/types.js';
import { byName, FIXED_NOW, LEAK_MARKERS, makeHome, scanFixture } from './helpers.js';

const skill = (name: string, extra: Partial<Skill> = {}): Skill => ({
  name, description: '', source: 'user', uses: 0, lastUsedAt: null, ...extra,
});
const agent = (name: string, source: Agent['source'] = 'user'): Agent => ({
  name, description: '', model: null, effort: null, toolCount: null, mcpServers: [], source, uses: 0,
});
const server = (name: string): McpServer => ({ name, transport: 'stdio', scope: 'user', calls: 0 });

test('attachRefs: whole tokens only, mcp__x__ counts, self and builtins and unknown words left out', () => {
  const body = [
    'Run `alpha` first, then myplug:gamma. Not /alphabet, not /beta-x, not /x_beta.',
    'Ask `reviewer` or `Explore`. Call mcp__remote__search and npx-server.',
    'This is pr-check itself. unknownword. (gamma) is the plugin bare name.',
  ].join('\n');
  const drafts = [
    { skill: skill('pr-check', { source: 'project' }), body },
    { skill: skill('alpha'), body: 'plain text' },
    { skill: skill('beta'), body: null },
    { skill: skill('myplug:gamma', { source: 'plugin:myplug' }), body: 'see /alpha' },
  ];
  const out = attachRefs(drafts, [agent('reviewer'), agent('Explore', 'builtin')], [server('remote'), server('npx-server'), server('idle')]);
  assert.deepEqual(byName(out, 'pr-check').refs, { skills: ['alpha', 'myplug:gamma'], agents: ['reviewer'], mcp: ['npx-server', 'remote'] });
  assert.equal('refs' in byName(out, 'alpha'), false, 'a skill naming nothing gets no refs');
  assert.equal('refs' in byName(out, 'beta'), false);
  assert.deepEqual(byName(out, 'myplug:gamma').refs, { skills: ['alpha'], agents: [], mcp: [] });
  assert.equal(JSON.stringify(out).includes('unknownword'), false, 'bodies are dropped');
});

test('attachRefs: a bare name a user skill owns stays with the user skill', () => {
  const drafts = [
    { skill: skill('gamma'), body: null },
    { skill: skill('myplug:gamma', { source: 'plugin:myplug' }), body: null },
    { skill: skill('caller'), body: 'use `gamma`' },
  ];
  assert.deepEqual(attachRefs(drafts, [], [])[2]?.refs, { skills: ['gamma'], agents: [], mcp: [] });
});

test('attachRefs: a one-word skill or agent counts only as /word or `word`; MCP names do not need that', () => {
  const drafts = [
    { skill: skill('why'), body: null },
    { skill: skill('prose'), body: 'This is why we ask the scout and check notion.' },
    { skill: skill('marked'), body: 'Then run /why and ask `scout`.' },
  ];
  const out = attachRefs(drafts, [agent('scout')], [server('notion')]);
  assert.deepEqual(byName(out, 'prose').refs, { skills: [], agents: [], mcp: ['notion'] });
  assert.deepEqual(byName(out, 'marked').refs, { skills: ['why'], agents: ['scout'], mcp: [] });
});

test('countSkillFiles: dot entries skipped, symlinked folders not entered, capped', async () => {
  const { home, cleanup } = await makeHome({ codex: false });
  try {
    const dir = join(home, 'skillfolder');
    await mkdir(join(dir, 'refs', 'deep'), { recursive: true });
    await mkdir(join(dir, '.git'), { recursive: true });
    await writeFile(join(dir, 'SKILL.md'), 'x');
    await writeFile(join(dir, 'refs', 'a.md'), 'x');
    await writeFile(join(dir, 'refs', 'deep', 'b.md'), 'x');
    await writeFile(join(dir, '.hidden'), 'x');
    await writeFile(join(dir, '.git', 'HEAD'), 'x');
    await symlink(dir, join(dir, 'loop'));
    await symlink(join(dir, 'SKILL.md'), join(dir, 'linked.md'));
    assert.equal(await countSkillFiles(dir, new Diagnostics(home)), 4);
    const many = join(home, 'many');
    await mkdir(many);
    await Promise.all(Array.from({ length: MAX_SKILL_FILES + 5 }, (_, i) => writeFile(join(many, `f${i}`), '')));
    assert.equal(await countSkillFiles(many, new Diagnostics(home)), MAX_SKILL_FILES);
  } finally {
    await cleanup();
  }
});

test('ancestorsBelowHome stops before the home directory and the root', () => {
  assert.deepEqual(ancestorsBelowHome('/h/u/work/repo/sub', '/h/u'), ['/h/u/work/repo/sub', '/h/u/work/repo', '/h/u/work']);
  assert.deepEqual(ancestorsBelowHome('/h/u', '/h/u'), []);
  assert.deepEqual(ancestorsBelowHome('/srv/x', '/h/u'), ['/srv/x', '/srv']);
});

const REPO_BODY_MARKER = 'REPOBODY-414';

function line(record: Record<string, unknown>): string {
  return JSON.stringify({ timestamp: '2026-10-07T00:00:00.000Z', ...record });
}
function skillCall(id: string, name: string, cwd: string): string {
  return line({ type: 'assistant', cwd, message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Skill', input: { skill: name } }] } });
}
function slash(name: string, cwd: string): string {
  return line({ type: 'user', cwd, message: { role: 'user', content: `<command-name>/${name}</command-name>` } });
}

async function writeSkill(dir: string, name: string, body: string, description = 'A repo skill'): Promise<void> {
  await mkdir(join(dir, name, 'refs'), { recursive: true });
  const text = `---\ndescription: ${description}\n---\n${body}\n`;
  await writeFile(join(dir, name, 'SKILL.md'), text);
  await writeFile(join(dir, name, 'refs', 'notes.md'), REPO_BODY_MARKER);
}

/**
 * A repo with `pr-check` (called from a sub-folder) and `never-called`; `old-skill` was called from a deleted worktree
 * and lives in the main checkout that ~/.claude.json lists under projects; ~/.claude.json skillUsage names it too.
 */
async function withRepoHome<T>(run: (home: string) => Promise<T>): Promise<T> {
  const { home, cleanup } = await makeHome({ codex: false });
  try {
    const repo = join(home, 'work', 'repo');
    const main = join(home, 'work', 'main');
    const gone = join(home, 'work', 'gone-worktree');
    const body = `${REPO_BODY_MARKER} run /alpha then \`beta\`. Ask \`reviewer\`. Use mcp__remote__search.`;
    // The description names its own folder, to check it is redacted like any other description.
    await writeSkill(join(repo, '.claude', 'skills'), 'pr-check', body, `Checks a PR in ${repo}`);
    await writeSkill(join(repo, '.claude', 'skills'), 'never-called', REPO_BODY_MARKER);
    await writeSkill(join(main, '.claude', 'skills'), 'old-skill', REPO_BODY_MARKER);
    await mkdir(join(repo, 'sub'), { recursive: true });

    const claudeJsonPath = join(home, '.claude.json');
    const claudeJson = JSON.parse(await readFile(claudeJsonPath, 'utf8')) as Record<string, Record<string, unknown>>;
    claudeJson.projects = { ...claudeJson.projects, [main]: {} };
    claudeJson.skillUsage = { ...claudeJson.skillUsage, 'old-skill': { usageCount: 1, lastUsedAt: 1790000400000 } };
    await writeFile(claudeJsonPath, JSON.stringify(claudeJson));

    const projects = join(home, '.claude', 'projects', '-work-repo');
    await mkdir(join(projects, 's3', 'subagents'), { recursive: true });
    const cwd = join(repo, 'sub');
    await writeFile(join(projects, 's3.jsonl'), [
      skillCall('p1', 'pr-check', cwd), slash('clear', cwd), skillCall('p2', 'pr-check', cwd), slash('beta', cwd), skillCall('p3', 'alpha', cwd),
    ].join('\n'));
    await writeFile(join(projects, 's4.jsonl'), [
      skillCall('p4', 'pr-check', cwd), slash('beta', cwd), skillCall('p5', 'alpha', cwd), skillCall('p6', 'nope', cwd), skillCall('p7', 'old-skill', gone),
    ].join('\n'));
    // Subagent transcripts add uses too.
    await writeFile(join(projects, 's3', 'subagents', 'agent-x.jsonl'), [slash('beta', cwd), skillCall('p8', 'alpha', cwd)].join('\n'));
    return await run(home);
  } finally {
    await cleanup();
  }
}

test('repository skills: found from the call cwd upward and from known projects; only used ones; nothing of the path or body leaks', async () => {
  await withRepoHome(async (home) => {
    const profile = await collectProfile({ home, usage: true, now: FIXED_NOW });
    const c = profile.claudeCode;
    assert.ok(c);
    const pr = byName(c.skills, 'pr-check');
    assert.deepEqual({ ...pr, refs: undefined }, {
      name: 'pr-check', description: 'Checks a PR in ~/work/repo', source: 'project', uses: 3, lastUsedAt: null,
      lines: 4, files: 2, refs: undefined,
    });
    assert.deepEqual(pr.refs, { skills: ['alpha', 'beta'], agents: ['reviewer'], mcp: ['remote'] });
    assert.equal(byName(c.skills, 'old-skill').source, 'project');
    assert.equal(byName(c.skills, 'old-skill').uses, 1);
    for (const name of ['never-called', 'nope', 'clear']) assert.equal(c.skills.some((s) => s.name === name), false, name);

    const json = JSON.stringify(profile);
    for (const marker of [...LEAK_MARKERS, home, REPO_BODY_MARKER, 'gone-worktree', 'work/main']) {
      assert.equal(json.includes(marker), false, `leaked: ${marker}`);
    }
  });
});

test('repository skills without usage: skillUsage names are looked up in ~/.claude.json projects', async () => {
  await withRepoHome(async (home) => {
    const c = (await collectProfile({ home, usage: false, now: FIXED_NOW })).claudeCode;
    assert.ok(c);
    assert.equal(byName(c.skills, 'old-skill').source, 'project');
    assert.equal(c.skills.some((s) => s.name === 'pr-check'), false);
  });
});

test('a deleted repo skill folder is skipped quietly', async () => {
  await withRepoHome(async (home) => {
    await rm(join(home, 'work', 'repo'), { recursive: true });
    const profile = await collectProfile({ home, usage: true, now: FIXED_NOW });
    assert.equal(profile.claudeCode?.skills.some((s) => s.name === 'pr-check'), false);
    assert.equal(profile.warnings.some((w) => w.includes('work/repo')), false);
  });
});

test('share --hide: hidden names leave refs, and a skill left naming nothing loses refs', async () => {
  await withRepoHome(async (home) => {
    const profile: HarnessProfile = await collectProfile({ home, usage: true, now: FIXED_NOW });
    const { profile: shared } = prepareShareProfile(profile, { hide: ['beta', 'remote'], descriptions: false });
    const c = shared.claudeCode;
    assert.ok(c);
    assert.deepEqual(byName(c.skills, 'pr-check').refs, { skills: ['alpha'], agents: ['reviewer'], mcp: [] });
    const json = JSON.stringify(shared);
    assert.equal(json.includes('"beta"'), false);
    assert.equal(json.includes('"remote"'), false);

    const all = prepareShareProfile(profile, { hide: ['alpha', 'reviewer', 'beta', 'remote'], descriptions: false }).profile;
    assert.equal('refs' in byName(all.claudeCode?.skills ?? [], 'pr-check'), false);
    // The input is untouched.
    assert.deepEqual(byName(profile.claudeCode?.skills ?? [], 'pr-check').refs?.skills, ['alpha', 'beta']);
  });
});

test('Codex and Pi skills carry lines and files too; a loose .md Pi skill has no folder count', async () => {
  const { profile } = await scanFixture({ pi: true });
  assert.ok(profile.codex?.skills.every((s) => typeof s.lines === 'number' && s.files === 1));
  assert.deepEqual([byName(profile.pi?.skills ?? [], 'pi-alpha').lines, byName(profile.pi?.skills ?? [], 'pi-alpha').files], [5, 1]);
  const loose = byName(profile.pi?.skills ?? [], 'loose-skill');
  assert.deepEqual([loose.lines, 'files' in loose], [4, false]);
});

test('the shared HTML carries the repo skill but no path, body text or hidden name', async () => {
  const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
  await withRepoHome(async (home) => {
    const r = spawnSync(process.execPath, [cli, 'share', '--home', home, '--hide', 'reviewer', '--descriptions'], { cwd: home, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const html = await readFile(join(home, 'harness-sheet.html'), 'utf8');
    assert.ok(html.includes('"pr-check"'));
    for (const marker of [...LEAK_MARKERS, home, REPO_BODY_MARKER, 'gone-worktree', 'work/main', '"reviewer"']) {
      assert.equal(html.includes(marker), false, `leaked: ${marker}`);
    }
  });
});
