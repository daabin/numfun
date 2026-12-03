/* 数学小游戏纯逻辑：种子随机、6 种玩法生成、牌堆规则、三级自适应难度、存档序列化。
   不依赖 DOM，可在浏览器（window.MathGameLogic）与 Node 测试共用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MathGameLogic = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TYPES = ['count', 'compare', 'add', 'subtract', 'pattern', 'sort'];
  var NUMERIC_TYPES = { count: true, add: true, subtract: true };
  var DIFFICULTY_RANGE = {
    1: { min: 1, max: 3 },
    2: { min: 1, max: 5 },
    3: { min: 1, max: 10 }
  };
  var PATTERN_KEYS = ['AB', 'AAB', 'ABB'];
  var DEFAULT_TOTAL = 8;
  var DAILY_TOTAL = 10;

  /* ---------- 随机 ---------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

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

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pickN(rng, arr, n) {
    var pool = arr.slice();
    var out = [];
    while (out.length < n && pool.length) {
      var idx = Math.floor(rng() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  /* ---------- 难度 ---------- */
  function clampLevel(level) {
    var l = Math.round(Number(level) || 1);
    if (l < 1) return 1;
    if (l > 3) return 3;
    return l;
  }

  function effectiveMax(level, worldMax) {
    var r = DIFFICULTY_RANGE[clampLevel(level)];
    return Math.max(r.min, Math.min(r.max, Number(worldMax) || r.max));
  }

  function effectiveRange(level, worldMax) {
    return { min: 1, max: effectiveMax(level, worldMax) };
  }

  /* 单题最多变化 1 档；连续答对 2 题升档，答错降档，最低 L1。 */
  function updateDifficulty(state, correct) {
    var level = clampLevel(state && state.level);
    var streak = (state && state.streak) || 0;
    if (correct) {
      streak += 1;
      if (streak >= 2 && level < 3) { level += 1; streak = 0; }
    } else {
      if (level > 1) level -= 1;
      streak = 0;
    }
    return { level: clampLevel(level), streak: streak };
  }

  /* ---------- 选项 ---------- */
  function isNumeric(type) { return !!NUMERIC_TYPES[type]; }

  function numericOptions(rng, answer, min, max, targetSlot) {
    if (max - min + 1 < 3) throw new Error('numeric option range too small: ' + min + '..' + max);
    var neighbors = [];
    var deltas = [-1, 1, -2, 2, -3, 3];
    for (var d = 0; d < deltas.length; d++) {
      var nv = answer + deltas[d];
      if (nv >= min && nv <= max && nv !== answer && neighbors.indexOf(nv) === -1) neighbors.push(nv);
    }
    neighbors = shuffle(neighbors, rng);
    var pool = [];
    for (var v = min; v <= max; v++) {
      if (v !== answer && neighbors.indexOf(v) === -1) pool.push(v);
    }
    pool = shuffle(pool, rng);
    var distractors = neighbors.concat(pool).slice(0, 2);
    var slot = (typeof targetSlot === 'number') ? targetSlot : randInt(rng, 0, 2);
    var options = [];
    var di = 0;
    for (var s = 0; s < 3; s++) {
      options[s] = s === slot ? answer : distractors[di++];
    }
    return options;
  }

  /* ---------- 6 种玩法生成 ---------- */
  function genCount(rng, params) {
    var eff = effectiveMax(params.level, params.worldMax);
    var n = randInt(rng, 1, eff);
    return {
      type: 'count',
      characterId: pick(rng, params.characters),
      n: n,
      answer: n,
      options: numericOptions(rng, n, 1, eff, params.targetSlot)
    };
  }

  function genCompare(rng, params) {
    var eff = effectiveMax(params.level, params.worldMax);
    var chars = pickN(rng, params.characters, 2);
    var left = randInt(rng, 1, eff);
    var right = randInt(rng, 1, eff);
    var answer = left === right ? 'same' : left > right ? 'left' : 'right';
    return {
      type: 'compare',
      left: { characterId: chars[0], count: left },
      right: { characterId: chars[1] || chars[0], count: right },
      answer: answer,
      options: ['left', 'same', 'right']
    };
  }

  function genAdd(rng, params) {
    var eff = effectiveMax(params.level, params.worldMax);
    var sum = randInt(rng, 2, eff);
    var a = randInt(rng, 1, sum - 1);
    var b = sum - a;
    return {
      type: 'add',
      characterId: pick(rng, params.characters),
      a: a, b: b,
      answer: sum,
      options: numericOptions(rng, sum, 1, eff, params.targetSlot)
    };
  }

  function genSubtract(rng, params) {
    var eff = effectiveMax(params.level, params.worldMax);
    var n = randInt(rng, 2, eff);
    var m = randInt(rng, 1, n - 1);
    var answer = n - m;
    return {
      type: 'subtract',
      characterId: pick(rng, params.characters),
      n: n, m: m,
      answer: answer,
      options: numericOptions(rng, answer, 1, eff, params.targetSlot)
    };
  }

  function genPattern(rng, params) {
    var chars = pickN(rng, params.characters, 3);
    if (chars.length < 3) throw new Error('pattern needs at least 3 characters');
    var aId = chars[0];
    var bId = chars[1];
    var key = pick(rng, PATTERN_KEYS);
    var base = key === 'AB' ? ['A', 'B'] : key === 'AAB' ? ['A', 'A', 'B'] : ['A', 'B', 'B'];
    var len = randInt(rng, 4, 6);
    var sequence = [];
    for (var i = 0; i < len; i++) {
      sequence.push(base[i % base.length] === 'A' ? aId : bId);
    }
    var blankIndex = randInt(rng, 1, len - 1);
    var answer = sequence[blankIndex];
    var distractors = [];
    for (var c = 0; c < chars.length; c++) {
      if (chars[c] !== answer) distractors.push(chars[c]);
    }
    var options = shuffle([answer].concat(distractors.slice(0, 2)), rng);
    return {
      type: 'pattern',
      pattern: key,
      sequence: sequence,
      blankIndex: blankIndex,
      answer: answer,
      options: options
    };
  }

  function genSort(rng, params) {
    var eff = effectiveMax(params.level, params.worldMax);
    // 需求 1.2#6：三张卡各含 1–5 个角色（数量互异），不随世界放宽。
    var cap = Math.min(eff, 5);
    if (cap < 3) throw new Error('sort needs max >= 3');
    var counts = pickN(rng, rangeArr(1, cap), 3);
    var chars = pickN(rng, params.characters, 3);
    var cards = counts.map(function (count, idx) {
      return { id: idx, characterId: chars[idx], count: count };
    });
    cards = shuffle(cards, rng).map(function (c, idx) { return { id: idx, characterId: c.characterId, count: c.count }; });
    var order = cards.slice().sort(function (x, y) { return x.count - y.count; }).map(function (c) { return c.id; });
    return { type: 'sort', cards: cards, answer: order };
  }

  function rangeArr(min, max) {
    var out = [];
    for (var v = min; v <= max; v++) out.push(v);
    return out;
  }

  var GENERATORS = {
    count: genCount, compare: genCompare, add: genAdd,
    subtract: genSubtract, pattern: genPattern, sort: genSort
  };

  function makeQuestion(type, params) {
    var gen = GENERATORS[type];
    if (!gen) throw new Error('unknown question type: ' + type);
    params = params || {};
    if (!params.characters || !params.characters.length) throw new Error('characters required');
    return gen(params.rng, params);
  }

  /* ---------- 牌堆 ---------- */
  function buildSlotPlan(rng, n) {
    var base = [];
    for (var i = 0; i < n; i++) base.push(i % 3);
    return shuffle(base, rng);
  }

  function planDeck(rng, count, minTypes) {
    var seedTypes = shuffle(TYPES, rng).slice(0, minTypes);
    var types = seedTypes.slice();
    while (types.length < count) {
      var prev = types[types.length - 1];
      var choices = TYPES.filter(function (t) { return t !== prev; });
      types.push(pick(rng, choices));
    }
    var numericCount = 0;
    for (var i = 0; i < types.length; i++) if (isNumeric(types[i])) numericCount++;
    var slots = buildSlotPlan(rng, numericCount);
    var slotByIndex = [];
    var cursor = 0;
    for (var j = 0; j < types.length; j++) slotByIndex.push(isNumeric(types[j]) ? slots[cursor++] : -1);
    return { types: types, slotByIndex: slotByIndex, numericCount: numericCount };
  }

  /* 依据牌堆计划与当前难度生成第 index 题；数字题避免与上一题答案相同。 */
  function makeDeckQuestion(plan, index, opts) {
    var type = plan.types[index];
    var params = {
      rng: opts.rng,
      worldMax: opts.worldMax,
      level: opts.level,
      characters: opts.characters,
      targetSlot: plan.slotByIndex[index] >= 0 ? plan.slotByIndex[index] : undefined
    };
    var q = makeQuestion(type, params);
    var attempts = 0;
    while (isNumeric(type) && typeof opts.avoidAnswer === 'number' && q.answer === opts.avoidAnswer && attempts < 16) {
      q = makeQuestion(type, params);
      attempts++;
    }
    q.difficulty = clampLevel(opts.level);
    return q;
  }

  /* 一次性生成整局（测试与每日挑战用；难度固定为 startLevel）。 */
  function generateDeck(opts) {
    var rng = clampRng(opts.seed != null ? mulberry32(opts.seed) : opts.rng);
    var count = opts.count || DEFAULT_TOTAL;
    var minTypes = opts.minTypes || 4;
    var level = clampLevel(opts.startLevel || 1);
    var plan = planDeck(rng, count, minTypes);
    var partners = pickN(rng, opts.characters, randInt(rng, 4, Math.min(6, opts.characters.length)));
    var questions = [];
    var lastNumericAnswer = null;
    var lastWasNumeric = false;
    for (var i = 0; i < count; i++) {
      var q = makeDeckQuestion(plan, i, {
        rng: rng, worldMax: opts.worldMax, level: level, characters: partners,
        avoidAnswer: lastWasNumeric ? lastNumericAnswer : null
      });
      if (isNumeric(q.type)) { lastNumericAnswer = q.answer; lastWasNumeric = true; }
      else { lastWasNumeric = false; }
      questions.push(q);
    }
    return { questions: questions, partners: partners, plan: plan };
  }

  /* ---------- 判定 / 星星 / 每日 ---------- */
  function checkAnswer(question, value) {
    if (question.type === 'sort') {
      if (!Array.isArray(value) || value.length !== question.answer.length) return false;
      for (var i = 0; i < value.length; i++) if (value[i] !== question.answer[i]) return false;
      return true;
    }
    return question.answer === value;
  }

  function starsForAccuracy(correctFirst, total) {
    if (!total || total <= 0) return 1;
    var ratio = correctFirst / total;
    if (ratio >= 0.9) return 3;
    if (ratio >= 0.7) return 2;
    return 1;
  }

  function dailySeed(dateStr) {
    return hashSeed('daily:' + String(dateStr));
  }

  /* ---------- 存档 ---------- */
  function defaultSave() {
    return {
      version: 2,
      stars: { total: 0, byLevel: {} },
      levels: { bestStars: {}, unlocked: { w1l1: true } },
      gallery: { seen: {}, correct: {} },
      daily: { date: '', done: false, stars: 0 },
      settings: { sfx: true, music: true, motion: 'standard' },
      stats: { days: {} },
      tutorialSeen: {}
    };
  }

  function isPlainObject(o) {
    return !!o && typeof o === 'object' && !Array.isArray(o);
  }

  function asObject(v) { return isPlainObject(v) ? v : {}; }
  function num(v, def) { return (typeof v === 'number' && isFinite(v)) ? v : def; }
  function bool(v, def) { return typeof v === 'boolean' ? v : def; }
  function str(v, def) { return typeof v === 'string' ? v : def; }
  function copyMap(v) {
    var out = {};
    if (isPlainObject(v)) {
      for (var k in v) {
        if (Object.prototype.hasOwnProperty.call(v, k)) out[k] = v[k];
      }
    }
    return out;
  }

  /* 返回 {save, migrated, degraded}；损坏 JSON 降级默认档，未知字段丢弃，缺字段补全。 */
  function mergeSave(raw) {
    var def = defaultSave();
    if (raw == null || raw === '') return { save: def, migrated: false, degraded: false };
    var obj = raw;
    if (typeof raw === 'string') {
      try { obj = JSON.parse(raw); }
      catch (e) { return { save: def, migrated: false, degraded: true }; }
    }
    if (!isPlainObject(obj)) return { save: def, migrated: false, degraded: true };

    var s = asObject(obj.stars);
    var lv = asObject(obj.levels);
    var gl = asObject(obj.gallery);
    var dy = asObject(obj.daily);
    var se = asObject(obj.settings);
    var st = asObject(obj.stats);

    var unlocked = copyMap(lv.unlocked);
    unlocked.w1l1 = true;

    var save = {
      version: 2,
      stars: { total: num(s.total, def.stars.total), byLevel: copyMap(s.byLevel) },
      levels: { bestStars: copyMap(lv.bestStars), unlocked: unlocked },
      gallery: { seen: copyMap(gl.seen), correct: copyMap(gl.correct) },
      daily: { date: str(dy.date, ''), done: bool(dy.done, false), stars: num(dy.stars, 0) },
      settings: {
        sfx: bool(se.sfx, true), music: bool(se.music, true),
        motion: se.motion === 'reduced' ? 'reduced' : 'standard'
      },
      stats: { days: copyMap(st.days) },
      tutorialSeen: copyMap(obj.tutorialSeen)
    };
    return { save: save, migrated: obj.version !== 2, degraded: false };
  }

  function serializeSave(save) {
    return JSON.stringify(save);
  }

  return {
    TYPES: TYPES,
    NUMERIC_TYPES: NUMERIC_TYPES,
    DIFFICULTY_RANGE: DIFFICULTY_RANGE,
    PATTERN_KEYS: PATTERN_KEYS,
    DEFAULT_TOTAL: DEFAULT_TOTAL,
    DAILY_TOTAL: DAILY_TOTAL,
    mulberry32: mulberry32,
    hashSeed: hashSeed,
    randInt: randInt,
    pick: pick,
    shuffle: shuffle,
    pickN: pickN,
    clampLevel: clampLevel,
    effectiveMax: effectiveMax,
    effectiveRange: effectiveRange,
    updateDifficulty: updateDifficulty,
    isNumeric: isNumeric,
    numericOptions: numericOptions,
    makeQuestion: makeQuestion,
    genCount: genCount,
    genCompare: genCompare,
    genAdd: genAdd,
    genSubtract: genSubtract,
    genPattern: genPattern,
    genSort: genSort,
    buildSlotPlan: buildSlotPlan,
    planDeck: planDeck,
    makeDeckQuestion: makeDeckQuestion,
    generateDeck: generateDeck,
    checkAnswer: checkAnswer,
    starsForAccuracy: starsForAccuracy,
    dailySeed: dailySeed,
    defaultSave: defaultSave,
    mergeSave: mergeSave,
    serializeSave: serializeSave
  };
});
