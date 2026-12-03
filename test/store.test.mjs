import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../math-game.logic.js');
const S = require('../math-game.store.js');

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map
  };
}

test('store round-trips a save through the provided storage', () => {
  const st = S.create(fakeStorage());
  const { save } = st.load();
  assert.equal(save.stars.total, 0);
  save.stars.total = 5;
  assert.equal(st.save(save), true);
  const again = st.load();
  assert.equal(again.save.stars.total, 5);
  assert.equal(st.isDegraded(), false);
});

test('reset clears stored progress back to defaults', () => {
  const storage = fakeStorage();
  const st = S.create(storage);
  const { save } = st.load();
  save.stars.total = 9;
  st.save(save);
  const fresh = st.reset();
  assert.equal(fresh.stars.total, 0);
  assert.equal(st.load().save.stars.total, 0);
});

test('a throwing setItem degrades to memory but keeps the game playable', () => {
  const storage = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); },
    removeItem: () => {}
  };
  const st = S.create(storage);
  const { save } = st.load();
  save.stars.total = 4;
  assert.equal(st.save(save), false, 'write reports failure');
  assert.equal(st.isDegraded(), true, 'degraded flag set');
  assert.equal(st.load().save.stars.total, 4, 'still readable from memory');
});

test('a throwing getItem degrades safely to defaults', () => {
  const storage = {
    getItem: () => { throw new Error('SecurityError'); },
    setItem: () => {},
    removeItem: () => {}
  };
  const st = S.create(storage);
  const res = st.load();
  assert.equal(st.isDegraded(), true);
  assert.deepEqual(res.save, L.defaultSave());
});

test('no storage falls back to pure memory mode', () => {
  const st = S.create(null);
  const { save } = st.load();
  save.stars.total = 2;
  st.save(save);
  assert.equal(st.load().save.stars.total, 2);
  assert.equal(st.isMemory(), true);
});
