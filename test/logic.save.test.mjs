import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');

test('default save has version 2 and every documented field', () => {
  const s = L.defaultSave();
  assert.equal(s.version, 2);
  assert.ok(s.stars && typeof s.stars.total === 'number' && s.stars.byLevel);
  assert.ok(s.levels.unlocked.w1l1 === true, 'first level unlocked');
  assert.ok(s.gallery.seen && s.gallery.correct);
  assert.ok(s.daily && typeof s.daily.done === 'boolean');
  assert.equal(s.settings.sfx, true);
  assert.equal(s.settings.music, true);
  assert.equal(s.settings.motion, 'standard');
  assert.ok(s.stats.days);
  assert.ok(s.tutorialSeen);
});

test('save round-trips through serialize and merge', () => {
  const save = L.defaultSave();
  save.stars.total = 12;
  save.levels.bestStars.w1l1 = 3;
  save.gallery.seen.leaf_a = true;
  const raw = L.serializeSave(save);
  const res = L.mergeSave(raw);
  assert.equal(res.degraded, false);
  assert.equal(res.migrated, false);
  assert.deepEqual(res.save, save);
});

test('corrupt JSON degrades to defaults without throwing', () => {
  const res = L.mergeSave('{ this is not json');
  assert.equal(res.degraded, true);
  assert.deepEqual(res.save, L.defaultSave());
});

test('an old schema version migrates and keeps known values', () => {
  const res = L.mergeSave(JSON.stringify({ version: 1, stars: { total: 7 } }));
  assert.equal(res.migrated, true);
  assert.equal(res.degraded, false);
  assert.equal(res.save.version, 2);
  assert.equal(res.save.stars.total, 7, 'known value preserved');
  assert.ok(res.save.levels.unlocked.w1l1, 'missing fields filled with defaults');
});

test('missing fields are filled and unknown fields dropped', () => {
  const res = L.mergeSave({ version: 2, stars: { total: 3 }, extra: { junk: true } });
  assert.equal(res.save.stars.total, 3);
  assert.equal(res.save.extra, undefined, 'unknown key removed');
  assert.equal(res.save.settings.music, true, 'default restored');
});

test('non-object payloads degrade safely', () => {
  assert.equal(L.mergeSave('123').degraded, true);
  assert.equal(L.mergeSave('null').degraded, true);
  assert.equal(L.mergeSave('[]').degraded, true);
});
