const glyphs = {
  '☀️': 'sun', '🌅': 'sun', '🎙️': 'mic', '🗓️': 'calendar', '📆': 'calendar',
  '✎': 'write', '✏️': 'draft', '🪙': 'coin', '💧': 'water', '✓': 'check', '✅': 'check',
  '✕': 'close', '❌': 'close', '🔊': 'speaker', '✉️': 'complaint', '📨': 'complaint',
  '⚙️': 'settings', '🌤️': 'half', '🌙': 'moon', '🚫': 'unpaid', '🌳': 'tree',
  '🌊': 'pond', '🛤️': 'road', '🌾': 'field',
  '🩹': 'first_aid', '🚶': 'far', '📤': 'shared', '👌': 'none',
};
const paths = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h2m3 0h2m-7 4h2"/>',
  write: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.7-.7-1.7-1-3-1-1.7 0-3 .9-3 2.2s1.3 2.1 3 2.3 3 .9 3 2.3-1.3 2.2-3 2.2c-1.3 0-2.3-.4-3-1m3-9v12"/>',
  water: '<path d="M12 22a7 7 0 0 0 7-7c0-4-7-13-7-13S5 11 5 15a7 7 0 0 0 7 7Z"/><path d="M9 16a3 3 0 0 0 3 3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  speaker: '<path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M17 9a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12"/>',
  complaint: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9Z"/>',
  half: '<path d="M4 15a4 4 0 0 1 4-4h1a6 6 0 0 1 11 2 3 3 0 0 1 0 6H7a3 3 0 0 1-3-4Z"/><path d="M12 2v3m-7.1-.1L7 7m10-2.1L15 7"/>',
  moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',
  unpaid: '<circle cx="12" cy="12" r="9"/><path d="m7 7 10 10"/>',
  tree: '<path d="m12 2 7 9h-4l5 7H4l5-7H5l7-9Zm0 16v4"/>',
  pond: '<path d="M2 7c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 7 0M2 13c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 7 0M2 19c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 7 0"/>',
  road: '<path d="M8 3 5 21m11-18 3 18"/><path d="M12 4v3m0 4v3m0 4v3"/>',
  field: '<path d="M12 22V5m0 5 5-4m-5 1L8 3m4 12 5-3m-5-1-5-3m5 10 5-2m-5-1-5-3"/><path d="M17 6c1-2 0-3-2-3m-6 1C7 2 8 1 10 2m9 11c2-1 2-2 1-4m-11 1c-2-2-3-1-3 1m12 6c2-1 3 0 2 2m-12-3c-2-1-3 0-2 2"/>',
  first_aid: '<path d="m10 3 11 11-7 7L3 10l7-7Z"/><path d="m11 8-3 3m6 1-3 3m4-10-3 3"/>',
  far: '<circle cx="13" cy="4" r="2"/><path d="m11 8-3 5 4 2 2-4 3 3-1 5m-7-5-3 7m6-4 4 4"/>',
  draft: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  shared: '<path d="M12 16V3m-5 5 5-5 5 5"/><path d="M5 13v7h14v-7"/>',
  none: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
};
export function iconMarkup(value) {
  const name = glyphs[value];
  return name
    ? `<svg class="icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name]}</svg>`
    : symbolIcons.includes(value) ? value : '';
}
import { icon, siteIcons, symbolIcons } from './i18n.js';
export const usedIconGlyphs = [...new Set([...Object.values(icon), ...siteIcons, '⚙️'])];
