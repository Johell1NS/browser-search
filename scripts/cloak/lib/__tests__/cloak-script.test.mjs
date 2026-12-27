// cloak-script.mjs loads the script it is given from any folder — on Windows a path such as C:\... is not a valid address
// for import(), and everywhere a "#" or a "%" in the path would be read as part of an address.
// Run: node scripts/cloak/lib/__tests__/cloak-script.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLOAK_SCRIPT = fileURLToPath(new URL('../../cloak-script.mjs', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'bs-script-'));

function run(script, ...flags) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLOAK_SCRIPT, '--script', script, '--no-rate-limit', ...flags], { windowsHide: true, timeout: 40000, killSignal: 'SIGKILL' });
    let all = '';
    child.stdout.on('data', (d) => { all += d; });
    child.stderr.on('data', (d) => { all += d; });
    child.on('close', (code) => resolve({ code, all }));
  });
}

const TESTS = {
  'a script in a folder with spaces, "#" and "%"': async () => {
    const dir = join(home, 'my scripts #1 100%');
    mkdirSync(dir);
    const file = join(dir, 'title.mjs');
    writeFileSync(file, "export default async ({ page }) => { await page.goto('data:text/html,<title>loaded</title>'); return page.title(); };\n");
    const { code, all } = await run(file, '--unsafe'); // outside the folder of the skill
    assert.equal(code, 0, all.slice(0, 300));
    assert.match(all, /"data":"loaded"/, all.slice(0, 300));
  },
  'without --unsafe, only the scripts in the folder of the skill': async () => {
    const file = join(home, 'outside.mjs');
    writeFileSync(file, 'export default async () => 1;\n');
    const { code, all } = await run(file);
    assert.equal(code, 1);
    assert.match(all, /Script path must be within skill directory/);
  },
};

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
rmSync(home, { recursive: true, force: true });
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
