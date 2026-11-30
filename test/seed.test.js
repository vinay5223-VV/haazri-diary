import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('cold start seeds all worksites and demo profiles idempotently', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-seed-test-'));
  process.env.DATA_DIR = directory;
  const [{ db }, { seed }] = await Promise.all([import('../src/db.js'), import('../src/seed.js')]);
  try {
    seed();
    assert.equal(db.prepare('SELECT count(*) AS n FROM worksites').get().n, 4);
    assert.equal(db.prepare('SELECT count(*) AS n FROM accounts WHERE demo=2').get().n, 3);
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM entries e JOIN accounts a ON a.id=e.account_id WHERE a.demo=2').get().n,
      60,
    );
    seed();
    assert.equal(db.prepare('SELECT count(*) AS n FROM worksites').get().n, 4);
    assert.equal(db.prepare('SELECT count(*) AS n FROM accounts WHERE demo=2').get().n, 3);
    assert.equal(
      db.prepare('SELECT count(*) AS n FROM entries e JOIN accounts a ON a.id=e.account_id WHERE a.demo=2').get().n,
      60,
    );
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
    delete process.env.DATA_DIR;
  }
});
