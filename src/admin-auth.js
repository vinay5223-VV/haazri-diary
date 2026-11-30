import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { directory } from './db.js';

const credentialFile = join(directory, 'admin.key');
let credentials;
if (process.env.ADMIN_PASSPHRASE) {
  const salt = randomBytes(16).toString('hex');
  credentials = {
    salt,
    hash: scryptSync(process.env.ADMIN_PASSPHRASE, salt, 64).toString('hex'),
  };
  writeFileSync(credentialFile, JSON.stringify(credentials), { mode: 0o600 });
} else if (existsSync(credentialFile)) credentials = JSON.parse(readFileSync(credentialFile, 'utf8'));
else {
  const passphrase = randomBytes(18).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  credentials = { salt, hash: scryptSync(passphrase, salt, 64).toString('hex') };
  writeFileSync(credentialFile, JSON.stringify(credentials), { flag: 'wx', mode: 0o600 });
  console.log(`Generated demo admin passphrase (save it now): ${passphrase}`);
}
const storedHash = Buffer.from(credentials.hash, 'hex');
export function verifyAdminPassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length > 512) return false;
  const candidate = scryptSync(passphrase, credentials.salt, 64);
  return candidate.length === storedHash.length && timingSafeEqual(candidate, storedHash);
}

const sessionFile = join(directory, 'admin-session.key');
if (!existsSync(sessionFile)) {
  try {
    writeFileSync(sessionFile, randomBytes(48), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
const sessionSecret = readFileSync(sessionFile);
const sign = (value) => createHmac('sha256', sessionSecret).update(value).digest('hex');
const cookieName = 'haazri_admin';
export function adminSession(res) {
  const payload = String(Date.now() + 4 * 60 * 60 * 1000);
  res.cookie(cookieName, payload + '.' + sign(payload), {
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 4 * 60 * 60 * 1000,
    secure: res.req.secure,
    path: '/api/admin',
  });
}
export function clearAdminSession(res) {
  res.clearCookie(cookieName, { path: '/api/admin', sameSite: 'strict', secure: res.req.secure });
}
export function requireAdmin(req, res, next) {
  const raw = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + cookieName + '=([\\w.-]+)'))?.[1];
  if (!raw) return res.status(401).json({ error: 'adminSignin' });
  const [expires, signature] = raw.split('.');
  const expected = sign(expires || '');
  if (
    Number(expires) <= Date.now() ||
    !/^[a-f0-9]{64}$/.test(signature || '') ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    return res.status(401).json({ error: 'adminSignin' });
  next();
}
