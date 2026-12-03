/* 数学小游戏的纯逻辑：不依赖 DOM，浏览器与 Node 测试共用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MathGameLogic = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SHAPES = ['triangle', 'star', 'handbag', 'flame', 'blob', 'square'];
  var MOODS = ['normal', 'happy', 'doubt'];
  var LEVELS = ['count', 'compare', 'add'];

  function clampRng(rng) {
    if (typeof rng !== 'function') rng = Math.random;
    return function () {
      var v = Number(rng());
      if (!isFinite(v) || v < 0) return 0;
      return v >= 1 ? 0.999999999 : v;
    };
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function uniqueOptions(answer, rng, min, max, count) {
    var pool = [];
    for (var v = min; v <= max; v++) if (v !== answer) pool.push(v);
    var picked = shuffle(pool, rng).slice(0, count - 1);
    picked.push(answer);
    return shuffle(picked, rng);
  }

  function makeCountQuestion(rng) {
    rng = clampRng(rng);
    var n = randInt(rng, 1, 5);
    return { type: 'count', n: n, answer: n, options: uniqueOptions(n, rng, 1, 5, 3) };
  }

  function makeCompareQuestion(rng) {
    rng = clampRng(rng);
    var left = randInt(rng, 1, 5);
    var right = randInt(rng, 1, 5);
    var answer = left === right ? 'same' : left > right ? 'left' : 'right';
    return { type: 'compare', left: left, right: right, answer: answer, options: ['left', 'same', 'right'] };
  }

  function makeAddQuestion(rng) {
    rng = clampRng(rng);
    var sum = randInt(rng, 2, 5);
    var a = randInt(rng, 1, sum - 1);
    var b = sum - a;
    return { type: 'add', a: a, b: b, answer: sum, options: uniqueOptions(sum, rng, 1, 5, 3) };
  }

  function makeQuestion(type, rng) {
    if (type === 'count') return makeCountQuestion(rng);
    if (type === 'compare') return makeCompareQuestion(rng);
    if (type === 'add') return makeAddQuestion(rng);
    throw new Error('unknown question type: ' + type);
  }

  function makeSession(rng) {
    rng = clampRng(rng);
    var types = ['count', 'compare', 'add'];
    types.push(LEVELS[randInt(rng, 0, LEVELS.length - 1)]);
    types.push(LEVELS[randInt(rng, 0, LEVELS.length - 1)]);
    return shuffle(types, rng).map(function (t) {
      return makeQuestion(t, rng);
    });
  }

  function checkAnswer(question, value) {
    return question.answer === value;
  }

  return {
    SHAPES: SHAPES,
    MOODS: MOODS,
    LEVELS: LEVELS,
    randInt: randInt,
    shuffle: shuffle,
    uniqueOptions: uniqueOptions,
    makeQuestion: makeQuestion,
    makeCountQuestion: makeCountQuestion,
    makeCompareQuestion: makeCompareQuestion,
    makeAddQuestion: makeAddQuestion,
    makeSession: makeSession,
    checkAnswer: checkAnswer,
  };
});
