import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const directory = path.resolve(process.env.DATA_DIR || 'data');
mkdirSync(directory, { recursive: true });
export const db = new Database(path.join(directory, 'diary.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
 CREATE TABLE IF NOT EXISTS worksites(id INTEGER PRIMARY KEY, icon TEXT, label TEXT);
 CREATE TABLE IF NOT EXISTS accounts(
 id TEXT PRIMARY KEY, worksite_id INTEGER REFERENCES worksites, symbol TEXT NOT NULL,
 name TEXT, pin_hash TEXT, pin_salt TEXT, daily_rate INTEGER DEFAULT 300,
 failed_count INTEGER DEFAULT 0, locked_until INTEGER DEFAULT 0, demo INTEGER DEFAULT 0,
 last_active_day TEXT,
 UNIQUE(worksite_id,symbol));
 CREATE TABLE IF NOT EXISTS entries(
 account_id TEXT REFERENCES accounts ON DELETE CASCADE, work_date TEXT,
 checkin_time TEXT, day_fraction REAL, pay_status TEXT, problems TEXT DEFAULT '[]',
 transcript TEXT DEFAULT '', confirmed INTEGER DEFAULT 0, holiday INTEGER DEFAULT 0, PRIMARY KEY(account_id,work_date));
 CREATE TABLE IF NOT EXISTS complaints(
 id INTEGER PRIMARY KEY, account_id TEXT REFERENCES accounts ON DELETE CASCADE,
 type TEXT, body TEXT, status TEXT DEFAULT 'draft', created_at TEXT, shared_at TEXT,
 dates TEXT, topic TEXT, UNIQUE(account_id,type,topic));
 CREATE TABLE IF NOT EXISTS official_attendance(
 account_id TEXT REFERENCES accounts ON DELETE CASCADE, work_date TEXT, present INTEGER,
 PRIMARY KEY(account_id,work_date));
 CREATE TABLE IF NOT EXISTS admin_audit(
 id INTEGER PRIMARY KEY, action TEXT NOT NULL, worksite_id INTEGER, symbol TEXT,
 at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS delete_requests(
 account_id TEXT PRIMARY KEY REFERENCES accounts ON DELETE CASCADE, created_at TEXT NOT NULL);
`);

if (!db.pragma('table_info(accounts)').some((column) => column.name === 'last_active_day')) {
  db.exec('ALTER TABLE accounts ADD COLUMN last_active_day TEXT');
}
if (!db.pragma('table_info(entries)').some((column) => column.name === 'holiday')) {
  db.exec('ALTER TABLE entries ADD COLUMN holiday INTEGER DEFAULT 0');
}

if (!db.pragma('table_info(complaints)').some((column) => column.name === 'body_en')) {
  db.exec('ALTER TABLE complaints ADD COLUMN body_en TEXT');
}
