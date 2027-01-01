import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

// The scripts write relative to cwd: run only against a fresh synthetic DB.
test('contact CLI reads, generates, adds, counts and removes synthetic contacts', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'contacts-cli-test-'));
  try {
    await mkdir(join(cwd, 'src/db'), { recursive: true });
    const db = join(cwd, 'src/db/db.json');
    await writeFile(db, '[]');
    const read = async () => JSON.parse(await readFile(db, 'utf8'));
    function run(script) {
      const result = spawnSync(process.execPath, [fileURLToPath(new URL(`../src/scripts/${script}.js`, import.meta.url))], { cwd, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr.split('\n').filter(line => !line.includes('[UNDICI-EHPA] Warning: EnvHttpProxyAgent') && !line.includes('(Use `node --trace-warnings ...` to show where the warning was created)')).join('\n').trim(), '');
      return result.stdout.trim();
    }
    assert.equal(run('countContacts'), '0');
    run('generateContacts');
    assert.equal((await read()).length, 5);
    run('addOneContact');
    const contacts = await read();
    assert.equal(contacts.length, 6);
    assert.equal(new Set(contacts.map(c => c.id)).size, 6);
    for (const contact of contacts) assert.ok(contact.name && contact.email && contact.phone && contact.job);
    assert.equal(run('countContacts'), '6');
    assert.match(run('getAllContacts'), /name:/);
    run('removeLastContact');
    assert.deepEqual(await read(), contacts.slice(0, -1));
    run('removeAllContacts');
    assert.deepEqual(await read(), []);
  } finally { await rm(cwd, { recursive: true, force: true }); }
});
