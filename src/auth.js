import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { db, directory } from './db.js';
import { indiaToday } from '../shared/parser.js';

const file = join(directory, 'secret.key');
try {
  writeFileSync(file, randomBytes(48), { flag: 'wx', mode: 0o600 });
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
}
const secret = readFileSync(file);
const sign = (value) => createHmac('sha256', secret).update(value).digest('hex');
export function session(res, id) {
  const payload = id + '.' + (Date.now() + 30 * 86400000);
  res.cookie('diary', payload + '.' + sign(payload), {
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 30 * 86400000,
    secure: res.req.secure,
  });
}
export function identity(req, res, next) {
  const raw = (req.headers.cookie || '').match(/(?:^|;\s*)diary=([\w.-]+)/)?.[1];
  if (raw) {
    const [id, expires, signature] = raw.split('.');
    if (
      Number(expires) > Date.now() &&
      /^[a-f0-9]{64}$/.test(signature || '') &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id + '.' + expires)))
    ) {
      req.account = db.prepare('SELECT * FROM accounts WHERE id=? AND demo<>2').get(id);
      if (req.account)
        db.prepare('UPDATE accounts SET last_active_day=? WHERE id=?').run(indiaToday(), id);
    }
  }
  next();
}
export function requireAccount(req, res, next) {
  if (!req.account) return res.status(401).json({ error: 'signin' });
  next();
}
