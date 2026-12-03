import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildSrc = path.join(repoRoot, 'build.js');
const charactersSrc = path.join(repoRoot, 'assets', 'characters.json');

const FIXTURE = JSON.stringify({
  bodyShapes: [{ id: 'x' }],
  eyeStyles: [{ id: 'y' }],
  colors: [{ id: 'z' }],
});

function makeTempRepo(indexHtml) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'numfun-build-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.copyFileSync(buildSrc, path.join(dir, 'build.js'));
  fs.writeFileSync(path.join(dir, 'assets', 'characters.json'), FIXTURE);
  fs.writeFileSync(path.join(dir, 'index.html'), indexHtml);
  return dir;
}

function runBuild(dir) {
  return spawnSync(process.execPath, ['build.js'], { cwd: dir, encoding: 'utf8' });
}

test('build injects character data when the placeholder is present', () => {
  const dir = makeTempRepo('<html><script id="character-data">/*__CHARACTERS_JSON__*/</script></html>');
  try {
    const res = runBuild(dir);
    assert.equal(res.status, 0, res.stderr);
    const out = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    assert.ok(!out.includes('/*__CHARACTERS_JSON__*/'), 'placeholder replaced');
    assert.ok(out.includes('"bodyShapes"'), 'character json injected');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('build is idempotent when character data is already injected', () => {
  const dir = makeTempRepo('<html><script id="character-data">{"bodyShapes":[]}</script></html>');
  try {
    const res = runBuild(dir);
    assert.equal(res.status, 0, 'already-built repo must exit 0');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('build still fails when neither placeholder nor injected data exists', () => {
  const dir = makeTempRepo('<html><body>broken</body></html>');
  try {
    const res = runBuild(dir);
    assert.equal(res.status, 1, 'missing source should fail');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
