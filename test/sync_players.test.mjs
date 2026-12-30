// Run: node --test test/sync_players.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { convert } from '../scripts/sync_players.mjs';

const saved = JSON.parse(fs.readFileSync(new URL('../players.json', import.meta.url), 'utf8'));
const cell = (v) => (v.includes(',') ? `"${v}"` : v);
const sheet = (rows, head = 'PLAYER,,TEAM,2026,CH') => [head, ...rows.map((p) => [p._col0, '', p._col2, p._col3, p._col4].map(cell).join(','))].join('\n');

test('players.json is a full player list', () => {
  assert.ok(saved.length > 400);
  assert.equal(new Set(saved.map((p) => p._col2)).size, 30);
  assert.ok(saved.every((p) => p._col0 && !JSON.stringify(p).includes('<')));
});
test('a good sheet is converted', () => {
  const out = convert(sheet(saved));
  assert.equal(out.length, saved.length);
  assert.deepEqual([out[0]._col0, out[0]._col2, out[0]._col3], [saved[0]._col0, saved[0]._col2, saved[0]._col3]);
});
test('bad data is refused', () => {
  assert.throws(() => convert(''), /empty/);
  assert.throws(() => convert('<!DOCTYPE html><html><style>a{}</style>'), /web page/);
  assert.throws(() => convert(sheet(saved.slice(0, 100))), /only 100 players/);
  assert.throws(() => convert(sheet(saved, 'X,PLAYER,,TEAM,2026')), /first columns/);
  assert.throws(() => convert(sheet(saved.map((p) => ({ ...p, _col3: 'Loading...' })))), /salary/);
  assert.throws(() => convert(sheet(saved.map((p) => ({ ...p, _col2: 'Atlanta' })))), /teams/);
});
test('a refused file leaves players.json alone and fails the run', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-'));
  fs.writeFileSync(path.join(dir, 'in.csv'), '<html>sign in</html>');
  fs.writeFileSync(path.join(dir, 'out.json'), 'before');
  const r = spawnSync(process.execPath, [new URL('../scripts/sync_players.mjs', import.meta.url).pathname, path.join(dir, 'in.csv'), path.join(dir, 'out.json')]);
  assert.equal(r.status, 1);
  assert.equal(fs.readFileSync(path.join(dir, 'out.json'), 'utf8'), 'before');
});
