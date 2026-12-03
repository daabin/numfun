import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');

const seq = (vals) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

function assertNumberOptions(options, answer, min, max) {
  assert.equal(options.length, 3, 'three options');
  assert.equal(new Set(options).size, 3, 'options distinct');
  assert.ok(options.includes(answer), 'options include the answer');
  for (const o of options) {
    assert.equal(typeof o, 'number');
    assert.ok(Number.isInteger(o) && o >= min && o <= max, `option ${o} within ${min}..${max}`);
  }
}

function validateQuestion(q) {
  if (q.type === 'count') {
    assert.ok(Number.isInteger(q.n) && q.n >= 1 && q.n <= 5, 'count n in 1..5');
    assert.equal(q.answer, q.n, 'count answer is n');
    assertNumberOptions(q.options, q.n, 1, 5);
  } else if (q.type === 'add') {
    assert.ok(q.a >= 1 && q.b >= 1, 'add operands >= 1');
    assert.ok(q.a + q.b <= 5, 'add sum <= 5');
    assert.equal(q.answer, q.a + q.b, 'add answer is sum');
    assertNumberOptions(q.options, q.a + q.b, 1, 5);
  } else if (q.type === 'compare') {
    assert.ok(q.left >= 1 && q.left <= 5, 'left in 1..5');
    assert.ok(q.right >= 1 && q.right <= 5, 'right in 1..5');
    const expected = q.left === q.right ? 'same' : q.left > q.right ? 'left' : 'right';
    assert.equal(q.answer, expected, 'compare answer derived from counts');
    assert.deepEqual(q.options, ['left', 'same', 'right']);
  } else {
    assert.fail(`unknown question type ${q.type}`);
  }
}

test('compare answer matches the larger side or equals', () => {
  const cases = [
    [[0.0, 0.0], 'same'],
    [[0.0, 0.99], 'right'],
    [[0.99, 0.0], 'left'],
    [[0.99, 0.99], 'same'],
    [[0.5, 0.0], 'left'],
    [[0.0, 0.5], 'right'],
  ];
  for (const [vals, want] of cases) {
    const q = L.makeCompareQuestion(seq(vals));
    assert.equal(q.answer, want);
  }
});

test('count questions stay within 1..5 with three distinct options', () => {
  const rng = Math.random;
  for (let i = 0; i < 200; i++) validateQuestion(L.makeCountQuestion(rng));
});

test('add questions never exceed 5 and always offer the sum', () => {
  const rng = Math.random;
  for (let i = 0; i < 200; i++) validateQuestion(L.makeAddQuestion(rng));
});

test('a full session has 5 questions covering all three levels', () => {
  const rng = Math.random;
  for (let i = 0; i < 100; i++) {
    const qs = L.makeSession(rng);
    assert.equal(qs.length, 5, 'five questions per session');
    const types = new Set(qs.map((q) => q.type));
    assert.ok(types.has('count') && types.has('compare') && types.has('add'), 'all levels appear');
    qs.forEach(validateQuestion);
  }
});

test('checkAnswer accepts the correct option and rejects others', () => {
  assert.equal(L.checkAnswer({ answer: 3 }, 3), true);
  assert.equal(L.checkAnswer({ answer: 3 }, 4), false);
  assert.equal(L.checkAnswer({ answer: 'same' }, 'same'), true);
  assert.equal(L.checkAnswer({ answer: 'left' }, 'right'), false);
});

test('character catalog exposes at least six shapes and three moods', () => {
  assert.ok(L.SHAPES.length >= 6, 'six or more shapes');
  assert.equal(new Set(L.SHAPES).size, L.SHAPES.length, 'shape ids unique');
  assert.ok(L.MOODS.length >= 3, 'three or more moods');
  for (const mood of ['normal', 'happy', 'doubt']) {
    assert.ok(L.MOODS.includes(mood), `mood ${mood} available`);
  }
});
