import { shiftDate } from '../shared/parser.js';
export const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export function weekOf(date) {
  const offset = (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;
  const start = shiftDate(date, -offset);
  return { start, end: shiftDate(start, 6) };
}
export function summarize(entries, rate, asOf) {
  let days = 0,
    received = 0;
  const weeks = new Map();
  for (const row of entries) {
    if (!row.confirmed || row.work_date > asOf) continue;
    const fraction = row.day_fraction || 0;
    days += fraction;
    if (row.pay_status === 'paid') {
      received += fraction * rate;
      continue;
    }
    if (!fraction || row.pay_status !== 'unpaid') continue;
    const { start, end } = weekOf(row.work_date);
    const delayDays = Math.round((Date.parse(asOf) - Date.parse(end)) / 86400000) - 15;
    if (delayDays <= 0) continue;
    const week = weeks.get(start) || { start, end, delayDays, days: 0, pending: 0, dates: [] };
    week.days += fraction;
    week.pending = money(week.pending + fraction * rate);
    week.dates.push(row.work_date);
    week.estimate = money(week.pending * 0.0005 * delayDays);
    weeks.set(start, week);
  }
  return {
    days,
    due: money(days * rate),
    received: money(received),
    pending: money(days * rate - received),
    overdue: [...weeks.values()],
  };
}
