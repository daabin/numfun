import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');
const D = require('../math-game.data.js');

const CHARS = D.CHARACTER_IDS;
const WORLDS = D.WORLDS;

function assertNumericOptions(q, min, max) {
  assert.equal(q.options.length, 3, 'three options');
  assert.equal(new Set(q.options).size, 3, 'options distinct');
  assert.ok(q.options.includes(q.answer), 'options include answer');
  for (const o of q.options) {
    assert.ok(Number.isInteger(o) && o >= min && o <= max, `option ${o} within ${min}..${max}`);
  }
}

function validate(q, eff) {
  switch (q.type) {
    case 'count':
      assert.ok(Number.isInteger(q.n) && q.n >= 1 && q.n <= eff, 'count n in range');
      assert.equal(q.answer, q.n);
      assertNumericOptions(q, 1, eff);
      break;
    case 'add':
      assert.ok(q.a >= 1 && q.b >= 1, 'add operands >= 1');
      assert.ok(q.a + q.b <= eff, 'add sum <= eff');
      assert.equal(q.answer, q.a + q.b);
      assertNumericOptions(q, 1, eff);
      break;
    case 'subtract':
      assert.ok(q.n >= 2 && q.n <= eff, 'subtract n in 2..eff');
      assert.ok(q.m >= 1 && q.m < q.n, 'subtract 1 <= m < n');
      assert.equal(q.answer, q.n - q.m);
      assert.ok(q.answer >= 1, 'remainder positive');
      assertNumericOptions(q, 1, eff);
      break;
    case 'compare':
      assert.ok(q.left.count >= 1 && q.left.count <= eff);
      assert.ok(q.right.count >= 1 && q.right.count <= eff);
      const want = q.left.count === q.right.count ? 'same' : q.left.count > q.right.count ? 'left' : 'right';
      assert.equal(q.answer, want);
      assert.deepEqual(q.options, ['left', 'same', 'right']);
      break;
    case 'pattern': {
      assert.ok(L.PATTERN_KEYS.includes(q.pattern), 'known pattern key');
      assert.ok(q.sequence.length >= 4 && q.sequence.length <= 6, 'sequence 4..6');
      assert.ok(q.blankIndex >= 0 && q.blankIndex < q.sequence.length);
      assert.equal(q.answer, q.sequence[q.blankIndex], 'answer fills blank uniquely');
      assert.equal(q.options.length, 3);
      assert.equal(new Set(q.options).size, 3, 'pattern options distinct');
      assert.ok(q.options.includes(q.answer), 'pattern options include answer');
      break;
    }
    case 'sort': {
      assert.equal(q.cards.length, 3, 'three sort cards');
      const counts = q.cards.map((c) => c.count);
      assert.equal(new Set(counts).size, 3, 'sort counts distinct');
      for (const c of counts) assert.ok(c >= 1 && c <= eff, 'sort count in range');
      const expected = q.cards.slice().sort((x, y) => x.count - y.count).map((c) => c.id);
      assert.deepEqual(q.answer, expected, 'sort answer is ascending id order');
      break;
    }
    default:
      assert.fail('unknown type ' + q.type);
  }
}

for (const w of WORLDS) {
  for (let level = 1; level <= 3; level++) {
    test(`world ${w.id} L${level}: all six generators stay legal and bounded`, () => {
      const eff = L.effectiveMax(level, w.maxNumber);
      for (const type of L.TYPES) {
        for (let seed = 1; seed <= 40; seed++) {
          const q = L.makeQuestion(type, {
            rng: L.mulberry32(seed * 131 + level * 7 + w.maxNumber),
            worldMax: w.maxNumber, level, characters: CHARS
          });
          validate(q, eff);
        }
      }
    });
  }
}

test('effectiveMax never exceeds the world cap', () => {
  assert.equal(L.effectiveMax(3, 5), 5, 'world1 L3 capped at 5');
  assert.equal(L.effectiveMax(3, 10), 10, 'world2/3 L3 reaches 10');
  assert.equal(L.effectiveMax(2, 10), 5, 'L2 max 5');
  assert.equal(L.effectiveMax(1, 10), 3, 'L1 max 3');
});

test('targetSlot places the correct numeric option at the requested slot', () => {
  for (let slot = 0; slot < 3; slot++) {
    for (let seed = 1; seed <= 30; seed++) {
      const q = L.makeQuestion('count', {
        rng: L.mulberry32(seed), worldMax: 10, level: 3, characters: CHARS, targetSlot: slot
      });
      assert.equal(q.options[slot], q.answer, `answer at slot ${slot}`);
    }
  }
});
