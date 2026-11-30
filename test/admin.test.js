import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('admin sessions are separate, privacy limited and audited', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'haazri-admin-test-'));
  process.env.DATA_DIR = directory;
  process.env.ADMIN_PASSPHRASE = 'test-supervisor-passphrase';
  const [{ default: express }, { api }, { accounts }, { admin }, { db }, { seed }] = await Promise.all([
    import('express'),
    import('../src/routes.js'),
    import('../src/accounts.js'),
    import('../src/admin.js'),
    import('../src/db.js'),
    import('../src/seed.js'),
  ]);
  seed();
  const app = express();
  app.use(express.json());
  app.use('/api/admin', admin);
  app.use('/api', api, accounts);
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
    const registered = await request('/api/register', 'POST', credentials);
    const workerCookie = registered.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('/api/summary', 'GET', undefined, workerCookie)).status, 200);
    assert.equal((await request('/api/admin/summary', 'GET', undefined, workerCookie)).status, 401);
    assert.equal((await request('/api/admin/login', 'POST', { passphrase: 'wrong' })).status, 401);
    const login = await request('/api/admin/login', 'POST', { passphrase: process.env.ADMIN_PASSPHRASE });
    assert.equal(login.status, 200);
    const adminCookie = login.headers.get('set-cookie').split(';')[0];
    assert.match(adminCookie, /^haazri_admin=/);
    assert.equal((await request('/api/diary', 'GET', undefined, adminCookie)).status, 401);
    const summaryResponse = await request('/api/admin/summary', 'GET', undefined, adminCookie);
    assert.equal(summaryResponse.status, 200);
    const summary = await summaryResponse.json();
    assert.equal(summary.worksites.find((site) => site.id === 1).accountCount, 1);
    const workerView = summary.accounts.find((account) => account.symbol === '🐘');
    assert.equal(workerView.entriesCount, 0);
    assert.equal(workerView.locked, false);
    assert.equal(workerView.deleteRequested, false);
    assert.deepEqual(
      Object.keys(workerView).sort(),
      ['deleteRequested', 'entriesCount', 'id', 'last_active_day', 'locked', 'symbol', 'worksite_id'].sort(),
    );
    assert.equal(JSON.stringify(summary).includes('transcript'), false);
    assert.equal(JSON.stringify(summary).includes('complaint'), false);

    const accountId = db.prepare('SELECT id FROM accounts WHERE demo=0').get().id;
    db.prepare('UPDATE accounts SET locked_until=? WHERE id=?').run(Date.now() + 60_000, accountId);
    assert.equal((await request(`/api/admin/accounts/${accountId}/unlock`, 'POST', {}, adminCookie)).status, 200);
    assert.equal(db.prepare('SELECT locked_until FROM accounts WHERE id=?').get(accountId).locked_until, 0);
    assert.equal((await request(`/api/admin/accounts/${accountId}/reset-pictures`, 'POST', {}, adminCookie)).status, 200);
    assert.equal(db.prepare('SELECT pin_hash FROM accounts WHERE id=?').get(accountId).pin_hash, null);
    assert.equal((await request('/api/login', 'POST', { ...credentials, pin: ['🐟', '🌻', '🦚'] })).status, 200);
    assert.equal((await request('/api/account/delete-request', 'POST', {}, workerCookie)).status, 200);
    const requested = await (await request('/api/admin/summary', 'GET', undefined, adminCookie)).json();
    assert.equal(requested.accounts.find((account) => account.id === accountId).deleteRequested, true);
    assert.equal((await request(`/api/admin/accounts/${accountId}`, 'DELETE', {}, adminCookie)).status, 200);
    assert.equal(db.prepare('SELECT count(*) AS n FROM accounts WHERE id=?').get(accountId).n, 0);
    assert.deepEqual(
      db.prepare('SELECT action FROM admin_audit ORDER BY id').all().map((row) => row.action),
      ['unlock', 'reset_pictures', 'delete_account'],
    );
    const auditFields = db.pragma('table_info(admin_audit)').map((column) => column.name);
    assert.deepEqual(auditFields, ['id', 'action', 'worksite_id', 'symbol', 'at']);
    for (let i = 0; i < 5; i++)
      assert.equal((await request('/api/admin/login', 'POST', { passphrase: 'bad' })).status, 401);
    assert.equal((await request('/api/admin/login', 'POST', { passphrase: 'bad' })).status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(directory, { recursive: true, force: true });
    delete process.env.ADMIN_PASSPHRASE;
  }
});
