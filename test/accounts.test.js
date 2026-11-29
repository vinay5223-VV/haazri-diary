import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('isolated accounts, server lockout, quota and cascading deletion', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-test-'));
  process.env.DATA_DIR = directory;
  const [{ default: express }, { api }, { accounts }, { db }, { seed }] = await Promise.all([
    import('express'),
    import('../src/routes.js'),
    import('../src/accounts.js'),
    import('../src/db.js'),
    import('../src/seed.js'),
  ]);
  seed();
  const app = express();
  app.use(express.json(), api, accounts);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const request = (path, method = 'GET', body, cookie = '') =>
    fetch('http://127.0.0.1:' + server.address().port + path, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
  try {
    const credentials = { worksite: 1, symbol: '🐘', pin: ['🐘', '🌙', '🌳'] };
    const register = await request('/register', 'POST', credentials);
    assert.equal(register.status, 200);
    const cookie = register.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/register', 'POST', credentials)).status, 409);
    assert.equal((await request('/diary')).status, 401);
    for (const code of [401, 401, 429])
      assert.equal(
        (await request('/login', 'POST', { ...credentials, pin: ['🌙', '🌙', '🌙'] })).status,
        code,
      );
    assert.equal((await request('/login', 'POST', credentials)).status, 429);
    const { id, pin_hash } = db.prepare('SELECT id,pin_hash FROM accounts WHERE demo=0').get();
    assert.match(pin_hash, /^[a-f0-9]{128}$/);
    db.prepare('UPDATE accounts SET locked_until=? WHERE id=?').run(Date.now() - 1, id);
    assert.equal((await request('/login', 'POST', credentials)).status, 200);
    const second = await request('/demo', 'POST', {});
    const other = second.headers.get('set-cookie').split(';')[0];
    assert.equal((await (await request('/meter', 'GET', undefined, other)).json()).used, 20);
    const insert = db.prepare('INSERT INTO entries(account_id,work_date) VALUES(?,?)');
    db.transaction(() => {
      for (let i = 0; i < 500; i++)
        insert.run(id, new Date(Date.UTC(2010, 0, i + 1)).toISOString().slice(0, 10));
    })();
    assert.equal((await request('/checkin', 'POST', {}, cookie)).status, 409);
    assert.equal((await request('/account', 'DELETE', { confirmed: true }, cookie)).status, 200);
    assert.equal(db.prepare('SELECT count(*) AS n FROM entries WHERE account_id=?').get(id).n, 0);
    assert.equal((await request('/meter', 'GET', undefined, cookie)).status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
