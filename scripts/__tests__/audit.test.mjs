// audit.sh: what it says about an installed copy, a git clone and the answers of npm audit — the real script on a copy of
// the files. npm is replaced: no connection is needed.
// Run: node scripts/__tests__/audit.test.mjs

import assert from 'node:assert';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (spawnSync('bash', ['-c', 'exit 0'], { windowsHide: true }).status !== 0) {
  console.log('- bash is not available: nothing to check\n\n0 passed, 0 failed');
  process.exit(0);
}

const scripts = fileURLToPath(new URL('..', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'bs-audit-'));

// The answer of npm audit with these packages: { name: severity }.
function answer(packages = {}) {
  const count = { info: 0, low: 0, moderate: 0, high: 0, critical: 0 };
  const vulnerabilities = {};
  for (const [name, severity] of Object.entries(packages)) {
    count[severity]++;
    vulnerabilities[name] = { name, severity };
  }
  return JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: { vulnerabilities: count } }, null, 2);
}

// A sound copy of the skill, changed by the options, and the output of its audit.
let number = 0;
function run({ clone = false, dotfiles = clone, lock = true, skill = 'No examples here.\n', npm = answer(), npmCode = 0, folder = '', extra = {} } = {}) {
  const dir = join(root, folder, `skill-${++number}`);
  const bin = join(dir, 'bin');
  for (const d of ['scripts/camofox', 'docker', 'node_modules', 'bin']) mkdirSync(join(dir, d), { recursive: true });
  if (clone) mkdirSync(join(dir, '.git'));
  for (const f of ['audit.sh', 'camofox/Readability.js', 'camofox/Readability.js.sha256']) copyFileSync(join(scripts, f), join(dir, 'scripts', f));
  const files = {
    'package.json': '{ "dependencies": { "a": "^1.0.0" } }\n',
    'SKILL.md': skill,
    'docker/setup.md': 'docker run -p 127.0.0.1:9377:9377 --env-file .env image\n',
    'npm-answer.txt': npm,
  };
  if (lock) files['package-lock.json'] = '{}\n';
  if (dotfiles) {
    files['.npmrc'] = 'strict-ssl=true\nregistry=https://registry.npmjs.org/\n';
    files['.gitignore'] = '.env\n*.key\n*.pem\n*.png\nprofile/\n';
  }
  for (const [name, text] of Object.entries({ ...files, ...extra })) writeFileSync(join(dir, name), text);
  // audit.sh calls npm from the folder of the skill
  writeFileSync(join(bin, 'npm'), `#!/bin/bash\ncat npm-answer.txt\nexit ${npmCode}\n`, { mode: 0o755 });

  const env = { ...process.env };
  const path = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  env[path] = [bin, dirname(process.execPath), env[path]].join(delimiter);
  return new Promise((resolve) => {
    const child = spawn('bash', ['scripts/audit.sh'], { cwd: dir, env, windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
}

const TESTS = {
  'an installed copy without .gitignore and .npmrc is sound': async () => {
    const { code, out } = await run();
    assert.equal(code, 0, out);
    assert.match(out, /Warnings: +0\b/);
    assert.match(out, /Failed: +0\b/);
  },
  'a git clone with its files is sound, without them it is not': async () => {
    const whole = await run({ clone: true });
    assert.equal(whole.code, 0, whole.out);
    assert.match(whole.out, /strict-ssl=true/);
    assert.match(whole.out, /\.gitignore covers/);
    const bare = await run({ clone: true, dotfiles: false });
    assert.equal(bare.code, 1, bare.out);
    assert.match(bare.out, /\.npmrc missing/);
    assert.match(bare.out, /\.gitignore missing/);
  },
  'npm audit: a high vulnerability is a warning with the name of the package': async () => {
    const { code, out } = await run({ npm: answer({ tar: 'high', other: 'low' }), npmCode: 1 });
    assert.equal(code, 0, out);
    assert.match(out, /high=1 critical=0 tar$/m);
    assert.match(out, /found high vulnerabilities/);
    assert.doesNotMatch(out, /npm audit clean/);
  },
  'npm audit: a critical vulnerability is an error': async () => {
    const { code, out } = await run({ npm: answer({ bad: 'critical', tar: 'high' }), npmCode: 1 });
    assert.equal(code, 1, out);
    assert.match(out, /high=1 critical=1 bad, tar$/m);
    assert.match(out, /found critical vulnerabilities/);
  },
  'npm audit: only minor ones, or none': async () => {
    for (const options of [{}, { npm: answer({ other: 'moderate' }), npmCode: 1 }]) {
      const { code, out } = await run(options);
      assert.equal(code, 0, out);
      assert.match(out, /npm audit clean/);
    }
  },
  'npm audit: no answer is never "clean"': async () => {
    const offline = JSON.stringify({ message: 'request to the registry failed', error: { summary: '', detail: '' } });
    for (const npm of ['', 'not JSON', offline]) {
      const { code, out } = await run({ npm, npmCode: 1 });
      assert.equal(code, 0, out);
      assert.match(out, /vulnerabilities not checked/);
      assert.doesNotMatch(out, /npm audit clean/);
    }
  },
  'Docker examples in SKILL.md: checked only when there are some': async () => {
    const none = await run();
    assert.doesNotMatch(none.out, /SKILL\.md/);
    const local = await run({ skill: 'docker run -p 127.0.0.1:8080:8080 image\n' });
    assert.match(local.out, /SKILL\.md uses 127\.0\.0\.1/);
    for (const port of ['8080:8080', '0.0.0.0:8080:8080']) {
      const open = await run({ skill: `docker run -p 127.0.0.1:9377:9377 image\ndocker run -p ${port} image\n` });
      assert.match(open.out, /SKILL\.md should use 127\.0\.0\.1/);
    }
  },
  'a key written in a file is found, whatever the path of the skill is': async () => {
    for (const folder of ['plain', 'github']) {
      for (const quote of ['"', "'"]) {
        const { code, out } = await run({ folder, extra: { 'note.md': `CAMOFOX_API_KEY=${quote}abcdefghij12345${quote}\n` } });
        assert.equal(code, 1, out);
        assert.match(out, /note\.md:1:/);
        assert.match(out, /Potential hardcoded API key/);
      }
    }
  },
  'keys: variables, .git and node_modules are not reported': async () => {
    const key = `CAMOFOX_ADMIN_KEY = ${'"'}abcdefghij12345"\n`;
    const { code, out } = await run({ clone: true, extra: { 'note.md': 'CAMOFOX_API_KEY="$CAMOFOX_API_KEY"\n', '.git/a.md': key, 'node_modules/b.md': key } });
    assert.equal(code, 0, out);
    assert.match(out, /No hardcoded API keys/);
  },
  'version ranges: a problem only without package-lock.json': async () => {
    const locked = await run();
    assert.match(locked.out, /package-lock\.json pins the versions/);
    const free = await run({ lock: false });
    assert.equal(free.code, 1, free.out);
    assert.match(free.out, /no package-lock\.json to pin them/);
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
