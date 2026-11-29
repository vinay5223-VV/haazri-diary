import test from 'node:test';
import assert from 'node:assert/strict';
import { weekOf, summarize } from '../src/calc.js';
const row = { confirmed: 1, work_date: '2026-11-01', day_fraction: 0.5, pay_status: 'unpaid' };
test('Monday to Sunday across a month', () =>
  assert.deepEqual(weekOf(row.work_date), { start: '2026-10-26', end: '2026-11-01' }));
test('Monday starts another week', () => assert.equal(weekOf('2026-11-02').start, '2026-11-02'));
test('15 days is not overdue', () =>
  assert.deepEqual(summarize([row], 300, '2026-11-16').overdue, []));
test('sixteenth day and compensation rounding', () => {
  const s = summarize([row], 300, '2026-11-17');
  assert.equal(s.pending, 150);
  assert.equal(s.overdue[0].delayDays, 1);
  assert.equal(s.overdue[0].estimate, 0.08);
});
test('paid, future and check-in only', () => {
  const s = summarize(
    [
      { ...row, pay_status: 'paid' },
      { ...row, confirmed: 0 },
      { ...row, work_date: '2027-01-01' },
    ],
    300,
    '2026-11-25',
  );
  assert.equal(s.received, 150);
  assert.equal(s.pending, 0);
  assert.equal(s.days, 0.5);
});
