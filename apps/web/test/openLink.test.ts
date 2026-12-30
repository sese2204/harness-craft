import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';

import { profileRepo } from '../lib/github.ts';
import { readOpenLink } from '../lib/openLink.ts';

const profile = JSON.parse(readFileSync(new URL('../data/sample-profile.json', import.meta.url), 'utf8')) as unknown;
const link = (value: unknown) => `#p=${deflateRawSync(JSON.stringify(value)).toString('base64url')}`;

test('a link from the CLI opens, with its name', async () => {
  const opened = await readOpenLink(link({ v: 1, name: '세현', featured: ['a', 3], profile }));
  assert.equal(opened?.result.ok, true);
  assert.deepEqual([opened?.name, opened?.featured], ['세현', ['a']]);
  assert.equal(await readOpenLink(''), null);
  assert.equal(await readOpenLink('#other'), null);
});

test('broken, foreign and oversized links give an error, not a crash', async () => {
  for (const hash of ['#p=', '#p=%%%', '#p=AAAA', link(null), link({ profile: { schemaVersion: 9 } }), link('x'.repeat(6 * 1024 * 1024)), link({ profile }).slice(0, -20)]) {
    assert.equal((await readOpenLink(hash))?.result.ok, false, hash.slice(0, 20));
  }
  assert.equal((await readOpenLink(link({ name: 'a\nb', profile })))?.name, null);
});

test('repository links only for names that can be a GitHub login', () => {
  assert.equal(profileRepo('sese2204', 'player')?.upload, 'https://github.com/sese2204/sese2204/upload/main');
  for (const name of ['player', '세현', '-a', 'a--b', 'a/b', 'a'.repeat(40)]) assert.equal(profileRepo(name, 'player'), null, name);
});
