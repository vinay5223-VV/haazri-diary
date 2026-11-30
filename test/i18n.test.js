import test from 'node:test';
import assert from 'node:assert/strict';
import { hi, en, symbolIcons, siteIcons, initialLanguage, complaintBody } from '../public/i18n.js';
test('Hindi and English have identical nonempty UI and picture labels', () => {
  assert.deepEqual(Object.keys(hi).sort(), Object.keys(en).sort());
  for (const dict of [hi, en]) {
    for (const value of Object.values(dict)) assert.ok(typeof value === 'string' && value.trim());
    for (const emoji of [...symbolIcons, ...siteIcons]) assert.ok(dict[emoji]);
  }
});
test('stored language takes precedence over browser locale', () => {
  assert.equal(initialLanguage(null, 'hi-IN'), 'hi');
  assert.equal(initialLanguage(null, 'fr-FR'), 'en');
  assert.equal(initialLanguage('en', 'hi'), 'en');
  assert.equal(initialLanguage('hi', 'en-US'), 'hi');
});
test('language-first greeting includes both language prompts', () => {
  assert.equal(hi.greetingHindi, 'Namaste. Hindi ke liye dabaiye.');
  assert.equal(en.greetingEnglish, 'Press for English.');
  assert.equal(hi.languageHindi, 'हिन्दी');
  assert.equal(en.languageEnglish, 'English');
});
test('welcome narration explains language, phone, account, picture login and services', () => {
  for (const phrase of ['पहले हिन्दी या अंग्रेज़ी', 'साझा फ़ोन', 'सहमति दें', 'तीन गुप्त तस्वीरें', 'डेमो देखें', 'लॉग इन']) {
    assert.ok(hi.howNarration.includes(phrase), `Hindi narration should include ${phrase}`);
  }
  for (const phrase of ['Hindi or English', 'My phone', 'Shared phone', 'three secret pictures', 'See demo', 'sign in', 'Complaints']) {
    assert.ok(en.howNarration.includes(phrase), `English narration should include ${phrase}`);
  }
});
test('both complaint variants preserve the same official record', () => {
  const w = { dates: ['2026-11-02'], days: 1, pending: 300, delayDays: 3, estimate: 0.45 };
  const hindi = complaintBody(w, null, null, 'hi').split('\n\n');
  const english = complaintBody(w, null, null, 'en').split('\n\n');
  assert.notEqual(hindi[0], english[0]);
  assert.equal(hindi[1], english[1]);
  assert.match(english[0], /₹300/);
  assert.match(hindi[1], /0.45/);
});
