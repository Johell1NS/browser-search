// The version is written in three places: npm install would change the lock file of who installs the skill.
// Run: node scripts/__tests__/package.test.mjs

import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
const { version } = read('package.json');
const lock = read('package-lock.json');
assert.deepEqual([lock.version, lock.packages[''].version], [version, version], 'package-lock.json has another version: run npm install --package-lock-only');
console.log(`✓ package.json and package-lock.json: ${version}\n\n1 passed, 0 failed`);
