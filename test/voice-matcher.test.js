import test from 'node:test';
import assert from 'node:assert/strict';
import { matchConfirmation, matchHomeIntent, matchMorningIntent } from '../shared/voice-matcher.js';

test('confirmation matcher accepts requested Hindi, Hinglish and English phrases', () => {
  for (const phrase of ['haan', 'ha', 'likh lo', 'likh le', 'sahi hai', 'theek hai', 'yes'])
    assert.equal(matchConfirmation(phrase), 'yes', phrase);
  for (const phrase of ['nahi', 'galat', 'badlo', 'no']) assert.equal(matchConfirmation(phrase), 'no', phrase);
});
test('empty and conflicting confirmations cannot approve an entry', () => {
  assert.equal(matchConfirmation(''), 'empty');
  assert.equal(matchConfirmation('haan nahi'), 'ambiguous');
  assert.equal(matchConfirmation('maybe'), 'ambiguous');
});
test('morning intent matches check-in and holiday language, including conflicts', () => {
  for (const phrase of ['main aa gaya', 'haazri', 'aa gaya'])
    assert.equal(matchMorningIntent(phrase), 'checkin', phrase);
  for (const phrase of ['chhutti', 'holiday', 'aaj kaam nahi'])
    assert.equal(matchMorningIntent(phrase), 'holiday', phrase);
  assert.equal(matchMorningIntent('haazri aur chhutti'), 'ambiguous');
});
test('home navigation accepts all four voice destinations', () => {
  assert.equal(matchHomeIntent('haazri'), 'morning');
  assert.equal(matchHomeIntent('aaj ka kaam'), 'evening');
  assert.equal(matchHomeIntent('diary'), 'diary');
  assert.equal(matchHomeIntent('shikayat'), 'complaints');
  assert.equal(matchHomeIntent(''), null);
});
