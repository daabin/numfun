import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const JS_FILES = [
  'math-game.data.js', 'math-game.logic.js', 'math-game.store.js',
  'math-game.audio.js', 'math-game.ui.js', 'math-game.js'
];
const GAME_FILES = ['math-game.html', 'math-game.css', ...JS_FILES];
const EXPECTED_ORDER = [
  'math-game.data.js', 'math-game.logic.js', 'math-game.store.js',
  'math-game.audio.js', 'math-game.ui.js', 'math-game.js'
];

function read(f) { return fs.readFileSync(path.join(repoRoot, f), 'utf8'); }

test('all game files exist', () => {
  for (const f of GAME_FILES) assert.ok(fs.existsSync(path.join(repoRoot, f)), `${f} exists`);
});

test('no file references a URL, bitmap image, or external font', () => {
  for (const f of GAME_FILES) {
    const src = read(f);
    assert.ok(!/https?:\/\//i.test(src), `${f} has no URL`);
    assert.ok(!/@font-face/i.test(src), `${f} has no font-face`);
  }
  const html = read('math-game.html');
  assert.ok(!/<img\b/i.test(html), 'html has no img element');
  assert.ok(!/<link[^>]+href=["']https?:/i.test(html), 'html has no external stylesheet');
  const css = read('math-game.css');
  assert.ok(!/@import/i.test(css), 'css has no @import');
  assert.ok(!/url\(\s*["']?https?:/i.test(css), 'css has no external url()');
});

test('files use classic scripts only: no module syntax', () => {
  for (const f of GAME_FILES) {
    const src = read(f);
    assert.ok(!/\bimport\s+[\w{*]/.test(src), `${f} has no import statement`);
    assert.ok(!/\bexport\s+(default|const|function|class|\{)/.test(src), `${f} has no export`);
    assert.ok(!/type\s*=\s*["']module["']/i.test(src), `${f} has no module script`);
  }
});

test('html loads scripts in dependency order, with the entry last', () => {
  const html = read('math-game.html');
  const srcs = [...html.matchAll(/<script\s+src=["']([^"']+)["']/g)].map((m) => m[1]);
  assert.deepEqual(srcs, EXPECTED_ORDER, 'scripts appear once each in order');
});

test('character catalog is self-consistent and reaches the content targets', () => {
  const D = require('../math-game.data.js');
  const shapeIds = new Set(D.SHAPE_IDS);
  assert.ok(D.CHARACTERS.length >= 24, 'at least 24 characters');
  assert.ok(D.SHAPE_IDS.length >= 12, 'at least 12 silhouettes');
  assert.ok(D.MOODS.length >= 6, 'six moods');
  for (const c of D.CHARACTERS) assert.ok(shapeIds.has(c.shape), `char ${c.id} shape exists`);
  const ids = D.CHARACTERS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'character ids unique');
});

test('audio exposes at least 10 sound effects and 2 music loops', () => {
  const A = require('../math-game.audio.js');
  assert.ok(A.SFX_NAMES.length >= 10, `sfx count ${A.SFX_NAMES.length}`);
  assert.equal(new Set(A.SFX_NAMES).size, A.SFX_NAMES.length, 'sfx names unique');
  assert.ok(A.MUSIC_NAMES.length >= 2, 'two music loops');
});

test('size budget: game JS <= 250KB and CSS <= 40KB', () => {
  let jsBytes = 0;
  for (const f of JS_FILES) jsBytes += fs.statSync(path.join(repoRoot, f)).size;
  const cssBytes = fs.statSync(path.join(repoRoot, 'math-game.css')).size;
  assert.ok(jsBytes <= 250 * 1024, `js ${jsBytes} <= 256000`);
  assert.ok(cssBytes <= 40 * 1024, `css ${cssBytes} <= 40960`);
});

test('no TODO or FIXME markers remain in game sources', () => {
  for (const f of GAME_FILES) {
    const src = read(f);
    assert.ok(!/\b(TODO|FIXME)\b/.test(src), `${f} has no TODO/FIXME`);
  }
});
