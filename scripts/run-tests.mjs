#!/usr/bin/env node
// Every test of the skill with one command, to be run before a release: node scripts/run-tests.mjs [--quick]
// First the *.test.mjs files, a few together, then the matrix (every kind of page, in every mode, with both browsers: about
// two minutes, it needs Camofox running). --quick leaves the matrix out. A test alone: node <file>.

import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const TOGETHER = 4;

function find(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : find(join(dir, e.name));
    return e.name.endsWith('.test.mjs') ? [join(dir, e.name)] : [];
  });
}

function run(file, { live = false } = {}) {
  const start = Date.now();
  return new Promise((resolve) => {
    let out = '';
    const child = spawn(process.execPath, [file], { stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'], windowsHide: true });
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { out += d; });
    child.on('close', (code) => {
      const ok = code === 0;
      console.log(`${ok ? '✓' : '✗'} ${relative(ROOT, file)} (${Math.round((Date.now() - start) / 1000)} s)`);
      if (!ok && out) console.log(out.trimEnd().split('\n').slice(-40).map((l) => `    ${l}`).join('\n'));
      resolve(ok);
    });
  });
}

const files = find(ROOT).sort();
const matrix = files.filter((f) => f.endsWith('matrix.test.mjs'));
const others = files.filter((f) => !matrix.includes(f));
const results = [];
await Promise.all(Array.from({ length: TOGETHER }, async () => {
  while (others.length) results.push(await run(others.shift()));
}));
if (!process.argv.includes('--quick')) for (const f of matrix) results.push(await run(f, { live: true }));
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} of ${results.length} test files FAILED` : `\nAll ${results.length} test files passed`);
process.exit(failed ? 1 : 0);
