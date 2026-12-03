import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const GAME_FILES = ['math-game.html', 'math-game.css', 'math-game.js', 'math-game.logic.js'];

test('game page files exist', () => {
  for (const f of GAME_FILES) {
    assert.ok(fs.existsSync(path.join(repoRoot, f)), `${f} should exist`);
  }
});

test('game page has no external asset or network references', () => {
  for (const f of GAME_FILES) {
    const src = fs.readFileSync(path.join(repoRoot, f), 'utf8');
    assert.ok(!/https?:\/\//i.test(src), `${f} must not reference a URL`);
  }
  const html = fs.readFileSync(path.join(repoRoot, 'math-game.html'), 'utf8');
  assert.ok(!/<img\b/i.test(html), 'game page must not embed bitmap images');
});

test('game renders characters from the shared catalog', () => {
  const L = require('../math-game.logic.js');
  assert.ok(L.SHAPES.length >= 6, 'at least six character shapes');
  assert.ok(L.MOODS.length >= 3, 'at least three moods');
});
