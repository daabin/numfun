import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const D = require('../math-game.data.js');

test('catalog has at least 24 characters with unique ids', () => {
  assert.ok(D.CHARACTERS.length >= 24, `character count ${D.CHARACTERS.length} >= 24`);
  const ids = D.CHARACTERS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'ids unique');
});

test('gallery cards are unique by shape + palette + texture', () => {
  const triples = new Set(D.CHARACTERS.map((c) => `${c.shape}|${c.palette}|${c.texture}`));
  assert.equal(triples.size, D.CHARACTERS.length, 'every card combination unique');
  assert.ok(D.CHARACTERS.length >= 24);
});

test('at least 12 distinct silhouettes, each with drawable paths and a face anchor', () => {
  assert.ok(D.SHAPE_IDS.length >= 12, `shape count ${D.SHAPE_IDS.length} >= 12`);
  for (const id of D.SHAPE_IDS) {
    const s = D.SHAPES[id];
    assert.ok(Array.isArray(s.paths) && s.paths.length >= 1, `${id} has paths`);
    assert.ok(s.paths.every((p) => typeof p === 'string' && p.length > 4), `${id} paths non-trivial`);
    assert.ok(s.face && typeof s.face.x === 'number' && typeof s.face.y === 'number', `${id} face anchor`);
    assert.ok(typeof s.label === 'string' && s.label.length > 0, `${id} label`);
  }
});

test('every character references an existing shape, palette and texture', () => {
  const shapeIds = new Set(D.SHAPE_IDS);
  const paletteIds = new Set(D.PALETTES.map((p) => p.id));
  const textures = new Set(D.TEXTURES);
  for (const c of D.CHARACTERS) {
    assert.ok(shapeIds.has(c.shape), `${c.id} shape exists`);
    assert.ok(paletteIds.has(c.palette), `${c.id} palette exists`);
    assert.ok(textures.has(c.texture), `${c.id} texture exists`);
    assert.ok(typeof c.name === 'string' && c.name.length > 0, `${c.id} has name`);
  }
});

test('six moods including the base three', () => {
  assert.ok(D.MOODS.length >= 6);
  for (const m of ['normal', 'happy', 'doubt', 'surprised', 'sleepy', 'wink']) {
    assert.ok(D.MOODS.includes(m), `mood ${m}`);
  }
});

test('three worlds times four levels yields twelve uniquely identified levels', () => {
  assert.equal(D.WORLDS.length, 3);
  for (const w of D.WORLDS) {
    assert.equal(w.levels.length, 4, `${w.id} four levels`);
    assert.ok(w.maxNumber === 5 || w.maxNumber === 10);
  }
  assert.equal(D.LEVEL_LIST.length, 12);
  assert.equal(new Set(D.LEVEL_LIST.map((l) => l.id)).size, 12);
  assert.equal(D.GALLERY_TOTAL, D.CHARACTERS.length);
});
