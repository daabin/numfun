import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');

test('two correct answers in a row raise the level by one', () => {
  let s = { level: 1, streak: 0 };
  s = L.updateDifficulty(s, true);
  assert.equal(s.level, 1, 'one correct does not raise yet');
  s = L.updateDifficulty(s, true);
  assert.equal(s.level, 2, 'second correct raises');
});

test('a wrong answer lowers the level and resets streak', () => {
  let s = { level: 3, streak: 0 };
  s = L.updateDifficulty(s, false);
  assert.equal(s.level, 2);
  assert.equal(s.streak, 0);
});

test('level never leaves 1..3 and never jumps more than one step per question', () => {
  let s = { level: 1, streak: 0 };
  for (let i = 0; i < 50; i++) {
    const prev = s.level;
    s = L.updateDifficulty(s, true);
    assert.ok(s.level >= 1 && s.level <= 3);
    assert.ok(Math.abs(s.level - prev) <= 1);
  }
  assert.equal(s.level, 3, 'climbs to cap and stays');
  for (let i = 0; i < 50; i++) {
    const prev = s.level;
    s = L.updateDifficulty(s, false);
    assert.ok(s.level >= 1 && s.level <= 3);
    assert.ok(Math.abs(s.level - prev) <= 1);
  }
  assert.equal(s.level, 1, 'falls to floor and stays');
});

test('a 70% correct player over 100 games (8 questions each) stays in bounds with no >1 jumps', () => {
  const rng = L.mulberry32(2026);
  let s = { level: 1, streak: 0 };
  for (let game = 0; game < 100; game++) {
    for (let i = 0; i < 8; i++) {
      const prev = s.level;
      const correct = rng() < 0.7;
      s = L.updateDifficulty(s, correct);
      assert.ok(s.level >= 1 && s.level <= 3, 'in bounds');
      assert.ok(Math.abs(s.level - prev) <= 1, 'no jump > 1');
    }
  }
});

test('stars follow accuracy thresholds with a completion floor of one', () => {
  assert.equal(L.starsForAccuracy(8, 8), 3, '100% => 3');
  assert.equal(L.starsForAccuracy(9, 10), 3, '90% => 3');
  assert.equal(L.starsForAccuracy(7, 10), 2, '70% => 2');
  assert.equal(L.starsForAccuracy(6, 10), 1, 'below 70% => 1');
  assert.equal(L.starsForAccuracy(0, 8), 1, 'completion floor');
  assert.equal(L.starsForAccuracy(0, 0), 1, 'safe for empty');
});
