import test from 'node:test';
import assert from 'node:assert/strict';
import { createIdleLogout } from '../shared/idle-session.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('shared phone idle logout resets on activity and fires after 60 seconds', () => {
  const timers = {
    next: 0,
    callbacks: new Map(),
    setTimeout(callback, delay) {
      assert.equal(delay, 60_000);
      const id = ++this.next;
      this.callbacks.set(id, callback);
      return id;
    },
    clearTimeout(id) { this.callbacks.delete(id); },
  };
  let logouts = 0;
  const idle = createIdleLogout(() => logouts++, 60_000, timers);
  idle.reset();
  idle.reset();
  assert.equal(timers.callbacks.size, 1);
  [...timers.callbacks.values()][0]();
  assert.equal(logouts, 1);
  idle.reset();
  idle.cancel();
  assert.equal(timers.callbacks.size, 0);
  assert.equal(logouts, 1);
});

test('shared symbol check-in can write only a morning record and cannot read the diary', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-shared-checkin-'));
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
    const registered = await request('/register', 'POST', { worksite: 1, symbol: '🐘', pin: ['🐘', '🌙', '🌳'] });
    const workerCookie = registered.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/checkin-symbol', 'POST', { worksite: 1, symbol: '🐘', holiday: false })).status, 200);
    const workerId = db.prepare("SELECT id FROM accounts WHERE symbol='🐘' AND demo=0").get().id;
    assert.ok(db.prepare('SELECT checkin_time FROM entries WHERE account_id=?').get(workerId).checkin_time);
    assert.equal((await request('/diary')).status, 401);
    assert.equal((await request('/entries', 'POST', { date: '2026-11-30' })).status, 401);
    assert.equal((await request('/checkin-symbol', 'POST', { worksite: 1, symbol: '🐘', holiday: true })).status, 200);
    assert.equal((await request('/diary', 'GET', undefined, workerCookie)).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
    delete process.env.DATA_DIR;
  }
});
