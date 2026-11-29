import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, indiaToday } from '../shared/parser.js';
const today = '2026-11-29';
const cases = [
  [
    'Aaj talab pe kaam kiya, poora din. Nahi, aadha din. Paani nahi tha. Pichhle hafte ka paisa nahi aaya.',
    { dayFraction: 0.5, payStatus: 'unpaid', payScope: 'lastWeek', problems: ['water'] },
  ],
  [
    'आज तालाब पे काम किया, पूरा दिन। नहीं, आधा दिन। पानी नहीं था। पिछले हफ्ते का पैसा नहीं आया।',
    { dayFraction: 0.5, payStatus: 'unpaid', payScope: 'lastWeek', problems: ['water'] },
  ],
  ['pura din', { dayFraction: 1 }],
  ['पुरा दिन', { dayFraction: 1 }],
  ['adha din', { dayFraction: 0.5 }],
  ['kaam nahi kiya', { dayFraction: 0, missing: [] }],
  ['छुट्टी', { dayFraction: 0 }],
  ['chhutti', { dayFraction: 0 }],
  ['कल', { date: '2026-11-28' }],
  ['parson', { date: '2026-11-27' }],
  ['कल आज', { date: today }],
  ['paisa nahi mila, paisa aa gaya', { payStatus: 'paid' }],
  ['पैसा मिल गया पैसा नहीं आया', { payStatus: 'unpaid' }],
  ['chhaya nahi dawa nahi ५ km', { problems: ['shade', 'first_aid', 'far'] }],
  ['पानी नहीं पानी नहीं', { problems: ['water'] }],
  ['पूरा दिन', { missing: ['payStatus'] }],
  ['', { missing: ['dayFraction', 'payStatus'] }],
  ['AAJ;AADHA DIN!', { dayFraction: 0.5 }],
];
for (const [input, expected] of cases)
  test(input || 'empty', () => {
    const actual = parseEntry(input, today);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(actual[key], value);
  });
test('Indian midnight', () => assert.equal(indiaToday(new Date('2026-11-28T19:00Z')), today));

test('later pay scope supersedes an earlier week reference', () => {
  const entry = parseEntry('पिछले हफ़्ते का पैसा नहीं आया। आज का पैसा मिल गया।', today);
  assert.equal(entry.payScope, 'entry');
  assert.equal(entry.payStatus, 'paid');
});

const englishCases = [
  [
    "Worked today, full day, no, half day. No water. Last week's pay was not paid.",
    { dayFraction: 0.5, payStatus: 'unpaid', payScope: 'lastWeek', problems: ['water'] },
  ],
  ['day before yesterday, full day', { date: '2026-11-27' }],
  ['day before yesterday, no, yesterday', { date: '2026-11-28' }],
  ['yesterday, today', { date: today }],
  ['did not work', { dayFraction: 0 }],
  ['day off', { dayFraction: 0 }],
  ['no work', { dayFraction: 0 }],
  ['got paid, no, payment not received', { payStatus: 'unpaid' }],
  ['payment received', { payStatus: 'paid' }],
  ['was not paid', { payStatus: 'unpaid' }],
  [
    'आधा दिन no shade no first aid too far',
    { dayFraction: 0.5, problems: ['shade', 'first_aid', 'far'] },
  ],
];
for (const [sentence, expected] of englishCases)
  test(sentence, () => {
    const parsed = parseEntry(sentence, today);
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(parsed[key], value);
  });
