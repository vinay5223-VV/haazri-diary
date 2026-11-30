import { randomUUID } from 'node:crypto';
import { db } from './db.js';
import { indiaToday, shiftDate } from '../shared/parser.js';
import { weekOf } from './calc.js';
import { sites } from '../public/i18n.js';

function populate(id, asOf) {
  const monday = weekOf(asOf).start;
  const insert = db.prepare(
    'INSERT INTO entries(account_id,work_date,checkin_time,day_fraction,pay_status,problems,confirmed) VALUES(?,?,?,?,?,?,1)',
  );
  for (let i = 0; i < 28; i++) {
    if (i % 7 >= 5) continue;
    const date = shiftDate(monday, i - 28);
    insert.run(
      id,
      date,
      date + 'T03:00:00Z',
      i % 9 === 1 ? 0.5 : 1,
      i < 7 ? 'unpaid' : 'paid',
      i === 9 ? '["water"]' : '[]',
    );
    if (i === 23) db.prepare('INSERT INTO official_attendance VALUES(?,?,0)').run(id, date);
  }
}
export const seed = db.transaction(() => {
  sites.forEach(([icon, label], i) =>
    db.prepare('INSERT OR IGNORE INTO worksites VALUES(?,?,?)').run(i + 1, icon, label),
  );
  if (db.prepare('SELECT id FROM accounts WHERE demo=2 LIMIT 1').get()) return;
  for (let i = 1; i <= 3; i++) {
    const id = randomUUID();
    db.prepare('INSERT INTO accounts(id,worksite_id,symbol,demo) VALUES(?,?,?,2)').run(id, i, '📗');
    populate(id, indiaToday());
  }
});
export const newDemo = db.transaction(() => {
  const id = randomUUID();
  const site = Math.floor(Math.random() * 3) + 1;
  db.prepare('INSERT INTO accounts(id,worksite_id,symbol,demo) VALUES(?,NULL,?,1)').run(id, '📗');
  const template = db.prepare('SELECT id FROM accounts WHERE demo=2 AND worksite_id=?').get(site);
  const last = db
    .prepare('SELECT max(work_date) AS d FROM entries WHERE account_id=?')
    .get(template.id).d;
  if (last === shiftDate(weekOf(indiaToday()).start, -3)) {
    db.prepare(
      'INSERT INTO entries(account_id,work_date,checkin_time,day_fraction,pay_status,problems,transcript,confirmed,holiday) SELECT ?,work_date,checkin_time,day_fraction,pay_status,problems,transcript,confirmed,holiday FROM entries WHERE account_id=?',
    ).run(id, template.id);
    db.prepare(
      'INSERT INTO official_attendance SELECT ?,work_date,present FROM official_attendance WHERE account_id=?',
    ).run(id, template.id);
  } else populate(id, indiaToday());
  return id;
});
