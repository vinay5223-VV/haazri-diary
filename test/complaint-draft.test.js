import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('complaint voice drafts persist, update, and clear for the signed-in worker', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-complaint-draft-'));
  process.env.DATA_DIR = directory;
  const [{ default: express }, { api }, { accounts }, { db }, { seed }] = await Promise.all([
    import('express'), import('../src/routes.js'), import('../src/accounts.js'), import('../src/db.js'), import('../src/seed.js'),
  ]);
  seed();
  const app = express();
  app.use(express.json(), api, accounts);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const request = (path, method = 'GET', body, cookie = '') => fetch(
    `http://127.0.0.1:${server.address().port}${path}`,
    { method, headers: { 'content-type': 'application/json', cookie }, body: body === undefined ? undefined : JSON.stringify(body) },
  );
  try {
    const created = await request('/register', 'POST', { worksite: 1, symbol: '🐘', pin: ['🐘', '🌙', '🌳'] });
    const cookie = created.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/complaints/draft', 'POST', { text: 'Paani nahi mila' }, cookie)).status, 200);
    let drafts = (await (await request('/complaints', 'GET', undefined, cookie)).json()).filter((c) => c.type === 'voice');
    assert.equal(drafts.length, 1);
    assert.equal(drafts[0].body, 'Paani nahi mila');
    await request('/complaints/draft', 'POST', { text: 'Paani nahi mila, aur mazdoori bhi baki hai' }, cookie);
    drafts = (await (await request('/complaints', 'GET', undefined, cookie)).json()).filter((c) => c.type === 'voice');
    assert.equal(drafts.length, 1);
    assert.match(drafts[0].body, /mazdoori/);
    assert.equal((await request('/complaints/draft', 'DELETE', undefined, cookie)).status, 200);
    drafts = (await (await request('/complaints', 'GET', undefined, cookie)).json()).filter((c) => c.type === 'voice');
    assert.equal(drafts.length, 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
    delete process.env.DATA_DIR;
  }
});
