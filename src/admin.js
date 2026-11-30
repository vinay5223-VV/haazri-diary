import express from 'express';
import { db } from './db.js';
import { adminSession, clearAdminSession, requireAdmin, verifyAdminPassphrase } from './admin-auth.js';

export const admin = express.Router();
const attempts = new Map();
const audit = db.prepare('INSERT INTO admin_audit(action,worksite_id,symbol,at) VALUES(?,?,?,?)');
function auditAction(action, account) {
  audit.run(action, account.worksite_id, account.symbol, new Date().toISOString());
}
admin.post('/login', (req, res) => {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let rate = attempts.get(key);
  if (!rate || now - rate.started >= 15 * 60 * 1000) rate = { started: now, count: 0 };
  rate.count++;
  attempts.set(key, rate);
  if (rate.count > 5) return res.status(429).json({ error: 'adminRate' });
  if (!verifyAdminPassphrase(req.body?.passphrase))
    return res.status(401).json({ error: 'adminSignin' });
  attempts.delete(key);
  adminSession(res);
  res.json({ ok: true });
});
admin.post('/logout', requireAdmin, (req, res) => {
  clearAdminSession(res);
  res.json({ ok: true });
});
admin.get('/summary', requireAdmin, (req, res) => {
  const worksites = db
    .prepare(
      `SELECT w.id,w.icon,w.label,count(a.id) AS accountCount
       FROM worksites w LEFT JOIN accounts a ON a.worksite_id=w.id AND a.demo=0
       GROUP BY w.id ORDER BY w.id`,
    )
    .all();
  const accounts = db
    .prepare(
      `SELECT a.id,a.worksite_id,a.symbol,a.locked_until,a.last_active_day,
       count(e.work_date) AS entriesCount,
       EXISTS(SELECT 1 FROM delete_requests d WHERE d.account_id=a.id) AS deleteRequested
       FROM accounts a LEFT JOIN entries e ON e.account_id=a.id
       WHERE a.demo=0 GROUP BY a.id ORDER BY a.worksite_id,a.symbol`,
    )
    .all()
    .map(({ locked_until, deleteRequested, ...account }) => ({
      ...account,
      locked: locked_until > Date.now(),
      deleteRequested: Boolean(deleteRequested),
    }));
  res.json({ worksites, accounts });
});
admin.post('/accounts/:id/unlock', requireAdmin, (req, res) => {
  const account = db.prepare('SELECT * FROM accounts WHERE id=? AND demo=0').get(req.params.id);
  if (!account) return res.status(404).json({ error: 'invalid' });
  db.prepare('UPDATE accounts SET failed_count=0,locked_until=0 WHERE id=?').run(account.id);
  auditAction('unlock', account);
  res.json({ ok: true });
});
admin.post('/accounts/:id/reset-pictures', requireAdmin, (req, res) => {
  const account = db.prepare('SELECT * FROM accounts WHERE id=? AND demo=0').get(req.params.id);
  if (!account) return res.status(404).json({ error: 'invalid' });
  db.prepare(
    'UPDATE accounts SET pin_salt=NULL,pin_hash=NULL,failed_count=0,locked_until=0 WHERE id=?',
  ).run(account.id);
  auditAction('reset_pictures', account);
  res.json({ ok: true });
});
admin.delete('/accounts/:id', requireAdmin, (req, res) => {
  const account = db
    .prepare(
      `SELECT a.* FROM accounts a JOIN delete_requests d ON d.account_id=a.id
       WHERE a.id=? AND a.demo=0`,
    )
    .get(req.params.id);
  if (!account) return res.status(404).json({ error: 'requestRequired' });
  auditAction('delete_account', account);
  db.prepare('DELETE FROM accounts WHERE id=?').run(account.id);
  res.json({ ok: true });
});
