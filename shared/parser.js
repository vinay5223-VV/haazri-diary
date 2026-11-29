export function indiaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function shiftDate(date, days) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function normalized(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function last(text, rules, initial) {
  let index = -1,
    value = initial;
  for (const [pattern, result] of rules) {
    for (const match of text.matchAll(new RegExp('(?:^| )(' + pattern + ')(?= |$)', 'gu'))) {
      if (match.index >= index) {
        index = match.index;
        value = result;
      }
    }
  }
  return value;
}
export function parseEntry(input, today = indiaToday()) {
  const t = normalized(input).replace(/\bday before yesterday\b/g, 'day_before_yesterday');
  const dayFraction = last(
    t,
    [
      ['full day|(?:poora|pura|पूरा|पुरा) (?:din|दिन)', 1],
      ['half day|(?:aadha|adha|आधा) (?:din|दिन)', 0.5],
      ['did not work|no work|day off|kaam nah[ií]n? kiya|काम नहीं किया|chhutti|छुट्टी', 0],
    ],
    null,
  );
  const offset = last(
    t,
    [
      ['today|aaj|आज', 0],
      ['yesterday|kal|कल', -1],
      ['day_before_yesterday|parson|परसों', -2],
    ],
    0,
  );
  const payStatus = last(
    t,
    [
      [
        'not paid|payment not received|(?:paisa|paise) nahi[n]? (?:aaya|aya|mila)|पैसा नहीं (?:आया|मिला)',
        'unpaid',
      ],
      [
        'got paid|payment received|(?:paisa|paise) (?:aa gaya|a gaya|mil gaya)|पैसा (?:आ गया|मिल गया)',
        'paid',
      ],
    ],
    null,
  );
  const payScope = last(
    t,
    [
      ['last week|pichh?le hafte|पिछले हफ़?्?ते', 'lastWeek'],
      ['today s pay|this day s pay|aaj ka paisa|is din ka paisa|आज का पैसा|इस दिन का पैसा', 'entry'],
    ],
    'entry',
  );
  const problems = Object.entries({
    water: /\bno water\b|paani nahi|pani nahi|पानी नहीं/u,
    shade: /\bno shade\b|chh?aya nahi|छाया नहीं/u,
    first_aid: /\bno first aid\b|first aid nahi|dawa nahi|दवा नहीं/u,
    far: /(?:^| )(?:too far|door|दूर|\d+ *(?:km|किमी|किलोमीटर))(?: |$)/u,
  })
    .filter(([, pattern]) => pattern.test(t))
    .map(([key]) => key);
  const missing = [];
  if (dayFraction === null) missing.push('dayFraction');
  if (dayFraction !== 0 && !payStatus) missing.push('payStatus');
  return { date: shiftDate(today, offset), dayFraction, payStatus, payScope, problems, missing };
}
