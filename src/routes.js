import express from 'express';
import { db } from './db.js';
import { identity, session, requireAccount } from './auth.js';
import { newDemo } from './seed.js';
import { parseEntry, indiaToday, shiftDate } from '../shared/parser.js';
import { weekOf, summarize } from './calc.js';
import { complaintBody, en } from '../public/i18n.js';

export const api = express.Router();
api.use(identity);
const fail = (code = 'invalid', status = 400) => {
  throw Object.assign(new Error(code), { status, code });
};
export const validDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
export function clock(req) {
  const d = req.body?.asOf || req.query.asOf;
  if (!d || !req.account?.demo) return indiaToday();
  if (!validDate(d)) fail();
  return d;
}
function rows(id) {
  return db
    .prepare(
      `SELECT e.*,o.present AS official FROM entries e LEFT JOIN official_attendance o USING(account_id,work_date)
    WHERE e.account_id=? ORDER BY e.work_date DESC`,
    )
    .all(id)
    .map(({ account_id, ...row }) => ({ ...row, problems: JSON.parse(row.problems) }));
}
export function quota(id, date) {
  if (
    !db.prepare('SELECT 1 FROM entries WHERE account_id=? AND work_date=?').get(id, date) &&
    db.prepare('SELECT count(*) AS n FROM entries WHERE account_id=?').get(id).n >= 500
  )
    fail('quota', 409);
}
api.get('/config', (req, res) =>
  res.json({
    signedIn: !!req.account,
    demo: !!req.account?.demo,
    today: indiaToday(),
    rate: req.account?.daily_rate || 300,
  }),
);
api.get('/worksites', (req, res) =>
  res.json(
    db
      .prepare('SELECT * FROM worksites')
      .all()
      .map((site) => ({
        ...site,
        label: req.get('X-Diary-Language') === 'en' ? en[site.icon] : site.label,
      })),
  ),
);
api.post('/demo', (req, res) => {
  session(res, newDemo());
  res.json({ ok: true });
});
api.post('/logout', (req, res) => {
  res.clearCookie('diary');
  res.json({ ok: true });
});
api.post('/parse', requireAccount, (req, res) => {
  if (typeof req.body.text !== 'string' || req.body.text.length > 2000) fail();
  res.json(parseEntry(req.body.text, clock(req)));
});
api.post('/entries', requireAccount, (req, res) => {
  const { date, dayFraction, payStatus, payScope, problems, transcript = '', confirmed } = req.body;
  if (
    confirmed !== true ||
    !validDate(date) ||
    date > clock(req) ||
    ![0, 0.5, 1].includes(dayFraction) ||
    !((dayFraction === 0 && payStatus === null) || ['paid', 'unpaid'].includes(payStatus)) ||
    !['entry', 'lastWeek'].includes(payScope) ||
    !Array.isArray(problems) ||
    problems.length > 4 ||
    !problems.every((p) => ['water', 'shade', 'far', 'first_aid'].includes(p)) ||
    typeof transcript !== 'string' ||
    transcript.length > 2000
  )
    fail();
  const id = req.account.id;
  db.transaction(() => {
    quota(id, date);
    const previous = db
      .prepare('SELECT pay_status FROM entries WHERE account_id=? AND work_date=?')
      .get(id, date);
    const status =
      dayFraction === 0
        ? null
        : payScope === 'entry'
          ? payStatus
          : previous?.pay_status || 'unpaid';
    db.prepare(
      `INSERT INTO entries(account_id,work_date,day_fraction,pay_status,problems,transcript,confirmed,holiday) VALUES(?,?,?,?,?,?,1,0)
      ON CONFLICT(account_id,work_date) DO UPDATE SET day_fraction=excluded.day_fraction,pay_status=excluded.pay_status,problems=excluded.problems,transcript=excluded.transcript,confirmed=1,holiday=0`,
    ).run(id, date, dayFraction, status, JSON.stringify([...new Set(problems)]), transcript);
    if (payScope === 'lastWeek' && payStatus) {
      const { start, end } = weekOf(shiftDate(clock(req), -7));
      db.prepare(
        'UPDATE entries SET pay_status=? WHERE account_id=? AND confirmed=1 AND day_fraction>0 AND work_date BETWEEN ? AND ?',
      ).run(payStatus, id, start, end);
    }
  })();
  res.json({ ok: true });
});
api.get('/diary', requireAccount, (req, res) =>
  res.json(
    rows(req.account.id).filter(
      (r) => r.work_date <= clock(req) && r.work_date >= shiftDate(clock(req), -29),
    ),
  ),
);
api.get('/summary', requireAccount, (req, res) =>
  res.json(summarize(rows(req.account.id), req.account.daily_rate, clock(req))),
);
api.get('/complaints', requireAccount, (req, res) =>
  res.json(
    db
      .prepare(
        'SELECT id,type,body,body_en,status,created_at,shared_at,topic FROM complaints WHERE account_id=? ORDER BY id DESC',
      )
      .all(req.account.id)
      .map(({ body, body_en, ...row }) => {
        const official = body.split('\n\n').slice(1).join('\n\n');
        // Older drafts already contain their original dates and amounts in English.
        const english = body_en || official.replace('\n' + en.proof, '\n\n' + en.proof);
        return {
          ...row,
          body: req.get('X-Diary-Language') === 'en' ? english : body,
          translations: { hi: body, en: english },
        };
      }),
  ),
);
api.post('/complaints', requireAccount, (req, res) => {
  const { type, topic } = req.body,
    asOf = clock(req),
    entries = rows(req.account.id);
  let dates, body, english;
  if (type === 'pay') {
    const week = summarize(entries, req.account.daily_rate, asOf).overdue.find(
      (w) => w.start === topic,
    );
    if (!week) fail('noWeek');
    dates = week.dates;
    body = complaintBody(week);
    english = complaintBody(week, null, null, 'en');
  } else if (type === 'facility') {
    dates = entries
      .filter((e) => e.work_date <= asOf && e.problems.includes(topic))
      .map((e) => e.work_date);
    if (!dates.length) fail();
    body = complaintBody(null, topic, dates);
    english = complaintBody(null, topic, dates, 'en');
  } else fail();
  db.prepare(
    'INSERT OR IGNORE INTO complaints(account_id,type,topic,body,body_en,dates,created_at) VALUES(?,?,?,?,?,?,?)',
  ).run(req.account.id, type, topic, body, english, JSON.stringify(dates), asOf);
  res.json({ ok: true });
});
api.post('/complaints/draft', requireAccount, (req, res) => {
  const body = String(req.body.text || '').trim().slice(0, 5000);
  if (!body) fail('invalid');
  const asOf = clock(req);
  db.prepare(
    `INSERT INTO complaints(account_id,type,topic,body,body_en,dates,created_at)
     VALUES(?,'voice','worker-note',?,?, '[]',?)
     ON CONFLICT(account_id,type,topic) DO UPDATE SET body=excluded.body,body_en=excluded.body_en`,
  ).run(req.account.id, body, body, asOf);
  res.json({ ok: true });
});
api.delete('/complaints/draft', requireAccount, (req, res) => {
  db.prepare("DELETE FROM complaints WHERE account_id=? AND type='voice' AND topic='worker-note'").run(req.account.id);
  res.json({ ok: true });
});
