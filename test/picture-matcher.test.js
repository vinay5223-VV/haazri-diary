import test from 'node:test';
import assert from 'node:assert/strict';
import { matchPictureSpeech, matchYesNo, normalizeSpeech, pictureNames } from '../shared/picture-matcher.js';

const choices = [
  { value: '🐘', label: 'हाथी', names: ['हाथी', 'haathi', 'hathi', 'elephant'] },
  { value: '🐅', label: 'शेर', names: ['शेर', 'sher', 'tiger', 'बाघ'] },
];

test('matches Devanagari and Roman picture names with synonyms', () => {
  assert.equal(matchPictureSpeech('हाथी', choices).value, '🐘');
  assert.equal(matchPictureSpeech('haati', choices).value, '🐘');
  assert.equal(matchPictureSpeech('sher', choices).value, '🐅');
  assert.equal(pictureNames('🐅').includes('tiger'), true);
});
test('tolerates a short phrase but refuses weak or ambiguous matches', () => {
  assert.equal(matchPictureSpeech('please show me the elephant', choices).value, '🐘');
  assert.equal(matchPictureSpeech('something', choices).status, 'weak');
  assert.equal(
    matchPictureSpeech('elephan', [
      { value: 'a', names: ['elephant'] },
      { value: 'b', names: ['elephent'] },
    ]).status,
    'ambiguous',
  );
  assert.equal(matchPictureSpeech('', choices).status, 'weak');
});
test('normalizes spelling and recognizes spoken yes/no', () => {
  assert.equal(normalizeSpeech('  HĀTHI! '), 'hathi');
  assert.equal(normalizeSpeech('हाथी'), 'हाथी');
  assert.equal(matchYesNo('हाँ'), 'yes');
  assert.equal(matchYesNo('Haan'), 'yes');
  assert.equal(matchYesNo('Nahi'), 'no');
  assert.equal(matchYesNo('No'), 'no');
  assert.equal(matchYesNo('maybe'), null);
});
