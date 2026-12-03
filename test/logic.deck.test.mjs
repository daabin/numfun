import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');
const D = require('../math-game.data.js');

const CHARS = D.CHARACTER_IDS;

function numericAnswer(q) { return L.isNumeric(q.type) ? q.answer : null; }

test('level deck obeys adjacency, coverage, numeric continuity and partner rules', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const deck = L.generateDeck({
      seed, count: 8, minTypes: 4, worldMax: seed % 2 ? 10 : 5,
      characters: CHARS, startLevel: (seed % 3) + 1
    });
    const qs = deck.questions;
    assert.equal(qs.length, 8);
    assert.ok(deck.partners.length >= 4 && deck.partners.length <= 6, 'partners 4..6');
    const distinct = new Set(qs.map((q) => q.type));
    assert.ok(distinct.size >= 4, `needs >=4 types, got ${distinct.size}`);
    for (let i = 1; i < qs.length; i++) {
      assert.notEqual(qs[i].type, qs[i - 1].type, 'adjacent types differ');
      if (L.isNumeric(qs[i].type) && L.isNumeric(qs[i - 1].type)) {
        assert.notEqual(qs[i].answer, qs[i - 1].answer, 'adjacent numeric answers differ');
      }
    }
  }
});

test('daily deck needs >=5 distinct types and 10 questions', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const deck = L.generateDeck({
      seed: seed + 5000, count: L.DAILY_TOTAL, minTypes: 5, worldMax: 10,
      characters: CHARS, startLevel: 2
    });
    assert.equal(deck.questions.length, 10);
    assert.ok(new Set(deck.questions.map((q) => q.type)).size >= 5);
  }
});

test('correct option slot distribution stays within 20-45% for each of three slots', () => {
  const counts = [0, 0, 0];
  let numeric = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const deck = L.generateDeck({
      seed: seed + 9000, count: 8, minTypes: 4, worldMax: 10,
      characters: CHARS, startLevel: 3
    });
    for (const q of deck.questions) {
      if (!L.isNumeric(q.type)) continue;
      const slot = q.options.indexOf(q.answer);
      assert.ok(slot >= 0 && slot < 3, 'answer present in options');
      counts[slot]++;
      numeric++;
    }
  }
  assert.ok(numeric > 1000, 'enough numeric samples');
  for (let s = 0; s < 3; s++) {
    const ratio = counts[s] / numeric;
    assert.ok(ratio >= 0.2 && ratio <= 0.45, `slot ${s} ratio ${ratio.toFixed(3)} in 20-45%`);
  }
});

test('300 generated decks pass the AC-05 automatic validation', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const worldMax = seed % 3 === 0 ? 5 : 10;
    const deck = L.generateDeck({
      seed: seed + 15000, count: 8, minTypes: 4, worldMax,
      characters: CHARS, startLevel: (seed % 3) + 1
    });
    const qs = deck.questions;
    assert.equal(qs.length, 8);
    assert.ok(new Set(qs.map((q) => q.type)).size >= 4);
    for (let i = 1; i < qs.length; i++) {
      assert.notEqual(qs[i].type, qs[i - 1].type);
      if (L.isNumeric(qs[i].type) && L.isNumeric(qs[i - 1].type)) {
        assert.notEqual(numericAnswer(qs[i]), numericAnswer(qs[i - 1]));
      }
    }
  }
});

test('same seed reproduces an identical deck', () => {
  const opts = { seed: 424242, count: 8, minTypes: 4, worldMax: 10, characters: CHARS, startLevel: 2 };
  const a = L.generateDeck(opts);
  const b = L.generateDeck(opts);
  assert.deepEqual(a.questions, b.questions);
  assert.deepEqual(a.partners, b.partners);
});

test('daily seed is stable per date but differs across dates', () => {
  const s1 = L.dailySeed('2026-12-03');
  assert.equal(s1, L.dailySeed('2026-12-03'));
  assert.notEqual(s1, L.dailySeed('2026-12-04'));
});
