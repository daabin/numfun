import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');

test('mulberry32 is deterministic for a given seed and stays in [0,1)', () => {
  const a = L.mulberry32(12345);
  const b = L.mulberry32(12345);
  for (let i = 0; i < 1000; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb, 'same seed same stream');
    assert.ok(va >= 0 && va < 1, 'in [0,1)');
  }
});

test('mulberry32 different seeds diverge', () => {
  const a = L.mulberry32(1);
  const b = L.mulberry32(2);
  let same = 0;
  for (let i = 0; i < 50; i++) if (a() === b()) same++;
  assert.ok(same < 5, 'streams should mostly differ');
});

test('randInt covers inclusive range without leaving bounds', () => {
  const rng = L.mulberry32(7);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const v = L.randInt(rng, 1, 5);
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 5);
    seen.add(v);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5]);
});

test('shuffle keeps the same multiset and does not mutate input', () => {
  const src = [1, 2, 3, 4, 5, 6];
  const out = L.shuffle(src, L.mulberry32(9));
  assert.deepEqual(src, [1, 2, 3, 4, 5, 6], 'input untouched');
  assert.deepEqual(out.slice().sort(), src, 'same elements');
});

test('hashSeed is stable and distinguishes date strings', () => {
  assert.equal(L.hashSeed('daily:2026-12-03'), L.hashSeed('daily:2026-12-03'));
  assert.notEqual(L.hashSeed('daily:2026-12-03'), L.hashSeed('daily:2026-12-04'));
});
