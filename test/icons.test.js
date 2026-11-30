import test from 'node:test';
import assert from 'node:assert/strict';
import { icon } from '../public/i18n.js';
import { iconMarkup, usedIconGlyphs } from '../public/icons.js';

test('every app icon key has an inline SVG glyph', () => {
  const missing = usedIconGlyphs.filter((glyph) => !iconMarkup(glyph).startsWith('<svg '));
  assert.deepEqual(missing, []);
});
