import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

async function unusedPort() {
  const server = await import('node:net').then(({ createServer }) => createServer());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test('cold server start creates secrets, schema, seeded demos and serves health', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'haazri-startup-test-'));
  const port = await unusedPort();
  const root = fileURLToPath(new URL('..', import.meta.url));
  const env = { ...process.env, DATA_DIR: directory, PORT: String(port) };
  delete env.ADMIN_PASSPHRASE;
  let log = '';
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.setEncoding('utf8').on('data', (chunk) => (log += chunk));
  child.stderr.setEncoding('utf8').on('data', (chunk) => (log += chunk));

  try {
    let response;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error(`server exited (${child.exitCode}): ${log}`);
      try {
        response = await fetch(`http://127.0.0.1:${port}/health`);
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.ok(response, `health endpoint did not start: ${log}`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
    const page = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(page, /id="app"/);
    assert.match(page, /HAAZRI DIARY/i);
    assert.match(log, /Generated demo admin passphrase/);
    for (const file of ['secret.key', 'admin-session.key', 'admin.key', 'diary.sqlite']) {
      assert.ok(existsSync(path.join(directory, file)), `${file} was not created`);
    }
    const db = new Database(path.join(directory, 'diary.sqlite'), { readonly: true });
    try {
      assert.equal(db.prepare('SELECT count(*) AS n FROM worksites').get().n, 4);
      assert.equal(db.prepare('SELECT count(*) AS n FROM accounts WHERE demo=2').get().n, 3);
      assert.equal(
        db.prepare('SELECT count(*) AS n FROM entries e JOIN accounts a ON a.id=e.account_id WHERE a.demo=2').get().n,
        60,
      );
    } finally {
      db.close();
    }
  } finally {
    child.kill();
    if (child.exitCode === null) await once(child, 'exit');
    rmSync(directory, { recursive: true, force: true });
  }
});
