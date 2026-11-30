import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { indiaToday } from '../shared/parser.js';

test('morning holiday is persisted and cannot overwrite recorded work', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-holiday-test-'));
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
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    const credentials = { worksite: 1, symbol: '🐘', pin: ['🐘', '🌙', '🌳'] };
    const registration = await request('/register', 'POST', credentials);
    const cookie = registration.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/checkin', 'POST', { holiday: true }, cookie)).status, 200);
    const accountId = db.prepare('SELECT id FROM accounts WHERE demo=0').get().id;
    const holiday = db.prepare('SELECT day_fraction,holiday,confirmed FROM entries WHERE account_id=?').get(accountId);
    assert.deepEqual(holiday, { day_fraction: 0, holiday: 1, confirmed: 1 });
    assert.equal((await (await request('/summary', 'GET', undefined, cookie)).json()).days, 0);
    assert.equal(
      (await request('/entries', 'POST', {
        date: indiaToday(),
        dayFraction: 1,
        payStatus: 'unpaid',
        payScope: 'entry',
        problems: [],
        transcript: 'Worked today',
        confirmed: true,
      }, cookie)).status,
      200,
    );
    assert.equal(db.prepare('SELECT holiday FROM entries WHERE account_id=?').get(accountId).holiday, 0);
    assert.equal((await request('/checkin', 'POST', { holiday: true }, cookie)).status, 409);
    assert.equal((await request('/demo', 'POST', {}, cookie)).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
    delete process.env.DATA_DIR;
  }
});
