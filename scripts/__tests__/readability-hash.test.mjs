// The integrity check of Readability.js in setup.sh and audit.sh — the real scripts on a copy of the files, with the line
// endings of Linux and of Windows. npm and node are replaced: nothing is installed.
// Run: node scripts/__tests__/readability-hash.test.mjs

import assert from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (spawnSync('bash', ['-c', 'exit 0'], { windowsHide: true }).status !== 0) {
  console.log('- bash is not available: nothing to check\n\n0 passed, 0 failed');
  process.exit(0);
}

const scripts = fileURLToPath(new URL('..', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'bs-hash-'));
const LF = readFileSync(join(scripts, 'camofox', 'Readability.js'), 'utf8').replaceAll('\r\n', '\n');
const HASH = readFileSync(join(scripts, 'camofox', 'Readability.js.sha256'), 'utf8').trim();
const bin = join(root, 'bin');
mkdirSync(bin);
for (const name of ['npm', 'node']) writeFileSync(join(bin, name), '#!/bin/bash\nexit 0\n', { mode: 0o755 });

// A copy of the skill with only what the two scripts read. hash null: the file with the expected one is missing.
let count = 0;
function copy(source, hash = `${HASH}\n`) {
  const dir = join(root, `skill-${++count}`);
  mkdirSync(join(dir, 'scripts', 'camofox'), { recursive: true });
  for (const name of ['setup.sh', 'audit.sh']) copyFileSync(join(scripts, name), join(dir, 'scripts', name));
  writeFileSync(join(dir, 'package.json'), '{}');
  writeFileSync(join(dir, 'scripts', 'camofox', 'Readability.js'), source);
  if (hash !== null) writeFileSync(join(dir, 'scripts', 'camofox', 'Readability.js.sha256'), hash);
  return dir;
}
function run(dir, name) {
  const env = { ...process.env };
  const path = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  env[path] = bin + delimiter + env[path];
  return new Promise((resolve) => {
    const child = spawn('bash', [`scripts/${name}`], { cwd: dir, env, windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
}
async function both(dir) {
  const [setup, audit] = await Promise.all([run(dir, 'setup.sh'), run(dir, 'audit.sh')]);
  return { setup, audit };
}

const TESTS = {
  'the file as it is in the repository': async () => {
    const { setup, audit } = await both(copy(LF));
    assert.equal(setup.code, 0, setup.out);
    assert.match(setup.out, /integrity verified/);
    assert.match(audit.out, /SHA-256 matches/);
  },
  'the same file with the line endings of Windows': async () => {
    const { setup, audit } = await both(copy(LF.replaceAll('\n', '\r\n'), `${HASH}\r\n`));
    assert.equal(setup.code, 0, setup.out);
    assert.match(setup.out, /integrity verified/);
    assert.match(audit.out, /SHA-256 matches/);
  },
  'a file that was changed is still reported': async () => {
    for (const eol of ['\n', '\r\n']) {
      const { setup, audit } = await both(copy(`${LF}// changed\n`.replaceAll('\n', eol)));
      assert.equal(setup.code, 1);
      assert.match(setup.out, /integrity check FAILED/);
      assert.match(audit.out, /SHA-256 mismatch/);
    }
  },
  'setup.sh writes the same hash with both line endings': async () => {
    for (const eol of ['\n', '\r\n']) {
      const dir = copy(LF.replaceAll('\n', eol), null);
      const { code, out } = await run(dir, 'setup.sh');
      assert.equal(code, 0, out);
      assert.equal(readFileSync(join(dir, 'scripts', 'camofox', 'Readability.js.sha256'), 'utf8').trim(), HASH);
    }
  },
};

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
rmSync(root, { recursive: true, force: true });
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
