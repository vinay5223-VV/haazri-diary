import express from 'express';
import { scryptSync, timingSafeEqual, randomBytes, randomUUID } from 'node:crypto';
import { db } from './db.js';
import { requireAccount, session } from './auth.js';
import { clock, quota } from './routes.js';
import { pictures, symbols, languages } from '../public/i18n.js';

if (!db.pragma('table_info(accounts)').some((c) => c.name === 'rate_set'))
  db.exec('ALTER TABLE accounts ADD COLUMN rate_set INTEGER DEFAULT 0');
export const accounts = express.Router();
const sharedCheckinRate = new Map();
function allowed(body) {
  return (
    Number.isInteger(body.worksite) &&
    body.worksite >= 1 &&
    body.worksite <= 4 &&
    symbols.some(([s]) => s === body.symbol) &&
    Array.isArray(body.pin) &&
    body.pin.length === 3 &&
    body.pin.every((p) => pictures.some(([s]) => s === p))
  );
}
const derive = (pin, salt) => scryptSync(JSON.stringify(pin), salt, 64);
accounts.get('/symbols', (req, res) => {
  const used = db
    .prepare('SELECT symbol FROM accounts WHERE worksite_id=? AND demo=0')
    .all(req.query.worksite)
    .map((r) => r.symbol);
  res.json(
    symbols
      .filter(([s]) => (req.query.mode === 'login' ? used.includes(s) : !used.includes(s)))
      .map(([s]) => [s, languages[req.get('X-Diary-Language') === 'en' ? 'en' : 'hi'][s]]),
  );
});
accounts.post('/checkin-symbol', (req, res) => {
  const key = req.ip || req.socket.remoteAddress || 'unknown', now = Date.now();
  let rate = sharedCheckinRate.get(key);
  if (!rate || now - rate.started >= 60_000) rate = { started: now, count: 0 };
  rate.count++;
  sharedCheckinRate.set(key, rate);
  if (rate.count > 20) return res.status(429).json({ error: 'adminRate' });
  const { worksite, symbol, holiday } = req.body || {};
  if (!Number.isInteger(worksite) || worksite < 1 || worksite > 4 || !symbols.some(([value]) => value === symbol) || typeof holiday !== 'boolean')
    return res.status(400).json({ error: 'invalid' });
  const account = db.prepare('SELECT id FROM accounts WHERE worksite_id=? AND symbol=? AND demo=0').get(worksite, symbol);
  if (!account) return res.status(404).json({ error: 'invalid' });
  const date = clock(req), existing = db.prepare('SELECT confirmed,day_fraction FROM entries WHERE account_id=? AND work_date=?').get(account.id, date);
  if (holiday && existing?.confirmed && existing.day_fraction > 0)
    return res.status(409).json({ error: 'alreadyWorked' });
  db.transaction(() => {
    quota(account.id, date);
    if (holiday)
      db.prepare(`INSERT INTO entries(account_id,work_date,day_fraction,pay_status,problems,transcript,confirmed,holiday)
        VALUES(?,?,0,NULL,'[]','',1,1) ON CONFLICT(account_id,work_date) DO UPDATE SET checkin_time=NULL,
        day_fraction=0,pay_status=NULL,problems='[]',transcript='',confirmed=1,holiday=1`).run(account.id, date);
    else db.prepare(`INSERT INTO entries(account_id,work_date,checkin_time,holiday) VALUES(?,?,?,0)
      ON CONFLICT(account_id,work_date) DO UPDATE SET checkin_time=coalesce(checkin_time,excluded.checkin_time),holiday=0`)
      .run(account.id, date, new Date().toISOString());
  })();
  res.json({ ok: true });
});
accounts.post('/register', (req, res) => {
  if (!allowed(req.body)) return res.status(400).json({ error: 'invalid' });
  const { worksite, symbol, pin } = req.body,
    id = randomUUID(),
    salt = randomBytes(16).toString('hex');
  try {
    db.prepare(
      'INSERT INTO accounts(id,worksite_id,symbol,pin_salt,pin_hash) VALUES(?,?,?,?,?)',
    ).run(id, worksite, symbol, salt, derive(pin, salt).toString('hex'));
  } catch (e) {
    if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'taken' });
    throw e;
  }
  session(res, id);
  res.json({ ok: true });
});
accounts.post('/login', (req, res) => {
  if (!allowed(req.body)) return res.status(400).json({ error: 'invalid' });
  const { worksite, symbol, pin } = req.body,
    now = Date.now();
  const a = db
    .prepare('SELECT * FROM accounts WHERE worksite_id=? AND symbol=? AND demo=0')
    .get(worksite, symbol);
  if (!a) return res.status(401).json({ error: 'wrong' });
  if (a.locked_until > now) return res.status(429).json({ error: 'locked' });
  if (!a.pin_hash) {
    const salt = randomBytes(16).toString('hex');
    db.prepare(
      'UPDATE accounts SET pin_salt=?,pin_hash=?,failed_count=0,locked_until=0 WHERE id=?',
    ).run(salt, derive(pin, salt).toString('hex'), a.id);
    session(res, a.id);
    return res.json({ ok: true, reset: true });
  }
  if (!timingSafeEqual(derive(pin, a.pin_salt), Buffer.from(a.pin_hash, 'hex'))) {
    const failed = a.locked_until ? 1 : a.failed_count + 1;
    db.prepare('UPDATE accounts SET failed_count=?,locked_until=? WHERE id=?').run(
      failed,
      failed >= 3 ? now + 600000 : 0,
      a.id,
    );
    return res.status(failed >= 3 ? 429 : 401).json({ error: failed >= 3 ? 'locked' : 'wrong' });
  }
  db.prepare('UPDATE accounts SET failed_count=0,locked_until=0 WHERE id=?').run(a.id);
  session(res, a.id);
  res.json({ ok: true });
});
accounts.get('/meter', requireAccount, (req, res) =>
  res.json({
    used: db.prepare('SELECT count(*) AS n FROM entries WHERE account_id=?').get(req.account.id).n,
    max: 500,
    rate: req.account.daily_rate,
    rateSet: !!req.account.rate_set,
  }),
);
accounts.post('/rate', requireAccount, (req, res) => {
  const rate = req.body.rate;
  if (!Number.isInteger(rate) || rate < 10 || rate > 5000)
    return res.status(400).json({ error: 'invalid' });
  if (
    !db
      .prepare('UPDATE accounts SET daily_rate=?,rate_set=1 WHERE id=? AND rate_set=0')
      .run(rate, req.account.id).changes
  )
    return res.status(409).json({ error: 'rateLocked' });
  res.json({ ok: true });
});
accounts.post('/checkin', requireAccount, (req, res) => {
  const date = clock(req),
    id = req.account.id,
    holiday = req.body.holiday === true;
  const existing = db.prepare('SELECT confirmed,day_fraction FROM entries WHERE account_id=? AND work_date=?').get(id, date);
  if (holiday && existing?.confirmed && existing.day_fraction > 0)
    return res.status(409).json({ error: 'alreadyWorked' });
  db.transaction(() => {
    quota(id, date);
    if (holiday)
      db.prepare(
        `INSERT INTO entries(account_id,work_date,day_fraction,pay_status,problems,transcript,confirmed,holiday)
         VALUES(?,?,0,NULL,'[]','',1,1)
         ON CONFLICT(account_id,work_date) DO UPDATE SET checkin_time=NULL,day_fraction=0,pay_status=NULL,
         problems='[]',transcript='',confirmed=1,holiday=1`,
      ).run(id, date);
    else
      db.prepare(
        `INSERT INTO entries(account_id,work_date,checkin_time,holiday) VALUES(?,?,?,0)
         ON CONFLICT(account_id,work_date) DO UPDATE SET checkin_time=coalesce(checkin_time,excluded.checkin_time),holiday=0`,
      ).run(id, date, new Date().toISOString());
  })();
  res.json({ ok: true });
});
accounts.patch('/complaints/:id', requireAccount, (req, res) => {
  const id = req.account.id,
    c = db.prepare('SELECT * FROM complaints WHERE id=? AND account_id=?').get(req.params.id, id);
  if (!c) return res.status(404).json({ error: 'invalid' });
  const next = req.body.status;
  if (next === c.status) return res.json({ ok: true });
  if (!['shared', 'resolved'].includes(next) || c.status === 'resolved')
    return res.status(409).json({ error: 'invalid' });
  db.transaction(() => {
    db.prepare(
      'UPDATE complaints SET status=?,shared_at=coalesce(shared_at,?) WHERE id=? AND account_id=?',
    ).run(next, next === 'shared' ? clock(req) : null, c.id, id);
    if (next === 'resolved' && c.type === 'pay') {
      const paid = db.prepare(
        "UPDATE entries SET pay_status='paid' WHERE account_id=? AND work_date=? AND day_fraction>0 AND confirmed=1",
      );
      for (const date of JSON.parse(c.dates)) paid.run(id, date);
    }
  })();
  res.json({ ok: true });
});
accounts.delete('/account', requireAccount, (req, res) => {
  if (req.body.confirmed !== true) return res.status(400).json({ error: 'invalid' });
  db.prepare('DELETE FROM accounts WHERE id=?').run(req.account.id);
  res.clearCookie('diary');
  res.json({ ok: true });
});
accounts.post('/account/delete-request', requireAccount, (req, res) => {
  db.prepare('INSERT OR IGNORE INTO delete_requests(account_id,created_at) VALUES(?,?)').run(
    req.account.id,
    new Date().toISOString(),
  );
  res.json({ ok: true });
});
