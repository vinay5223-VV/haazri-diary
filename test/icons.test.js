import test from 'node:test';
import assert from 'node:assert/strict';
import { icon, siteIcons } from '../public/i18n.js';
import { iconMarkup, usedIconGlyphs } from '../public/icons.js';

test('every app icon key has an inline SVG glyph', () => {
  const missing = usedIconGlyphs.filter((glyph) => !iconMarkup(glyph).startsWith('<svg '));
  assert.deepEqual(missing, []);
});

test('all worksite choices have a visible inline SVG icon', () => {
  for (const site of siteIcons) assert.match(iconMarkup(site), /^<svg /, `${site} should render an icon`);
});
