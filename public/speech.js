import { language, locale, languages } from './i18n.js';
let active,
  sequence = 0,
  unlocked = false;
document.addEventListener(
  'pointerdown',
  () => {
    unlocked = true;
  },
  { capture: true },
);
document.addEventListener(
  'keydown',
  () => {
    unlocked = true;
  },
  { capture: true },
);
export function activeVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  return (
    voices.find((v) => v.lang.toLowerCase() === locale().toLowerCase()) ||
    voices.find((v) => v.lang.split(/[-_]/)[0].toLowerCase() === language)
  );
}
export function stopAudio() {
  sequence++;
  window.speechSynthesis?.cancel();
  if (active) {
    active.onend = null;
    active.onerror = null;
    active.onresult = null;
    active.abort();
    active = null;
  }
}
export function speak(text, onDone) {
  stopAudio();
  const voice = activeVoice();
  if (!unlocked || !voice || !text) {
    onDone?.();
    return;
  }
  const token = sequence;
  const parts = String(text)
    .split(/(?<=[।?!\n])\s*/u)
    .flatMap((s) => {
      const words = s.trim().split(/\s+/),
        out = [];
      for (let i = 0; i < words.length; i += 11) out.push(words.slice(i, i + 11).join(' '));
      return out;
    })
    .filter(Boolean);
  const next = () => {
    if (token !== sequence) return;
    if (!parts.length) {
      onDone?.();
      return;
    }
    const u = new SpeechSynthesisUtterance(parts.shift());
    u.voice = voice;
    u.lang = locale();
    u.rate = 0.92;
    u.onend = next;
    u.onerror = next;
    speechSynthesis.speak(u);
  };
  next();
}
export function speakGreeting(onDone) {
  stopAudio();
  if (!unlocked || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    onDone?.();
    return;
  }
  const token = sequence;
  const pairs = [
    [languages.hi.greetingHindi, 'hi-IN'],
    [languages.en.greetingEnglish, 'en-IN'],
  ];
  const next = () => {
    if (token !== sequence) return;
    if (!pairs.length) {
      onDone?.();
      return;
    }
    const [text, lang] = pairs.shift();
    const voices = window.speechSynthesis?.getVoices() || [];
    const voice = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.split(/[-_]/)[0].toLowerCase() === lang.slice(0, 2));
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.92;
    utterance.onend = next;
    utterance.onerror = next;
    speechSynthesis.speak(utterance);
  };
  next();
}
export function recognize(result, failure) {
  stopAudio();
  const Engine = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Engine) {
    failure('unavailable');
    return;
  }
  const rec = new Engine();
  active = rec;
  rec.lang = locale();
  rec.interimResults = false;
  rec.continuous = false;
  let settled = false;
  const settle = (fn) => (value) => {
    if (settled) return;
    settled = true;
    active = null;
    fn(value);
  };
  const ok = settle(result),
    bad = settle(failure);
  rec.onresult = (e) => {
    const r = e.results[0]?.[0];
    if (!r?.transcript.trim()) bad('empty');
    else if (r.confidence > 0 && r.confidence < 0.12) bad('quiet');
    else ok(r.transcript);
  };
  rec.onerror = (e) => bad(e.error === 'no-speech' ? 'empty' : 'unavailable');
  rec.onend = () => bad('empty');
  try {
    rec.start();
  } catch {
    bad('unavailable');
  }
}
export function chime() {
  try {
    const c = new AudioContext(),
      g = c.createGain(),
      o = c.createOscillator();
    o.connect(g);
    g.connect(c.destination);
    o.frequency.setValueAtTime(523, c.currentTime);
    o.frequency.setValueAtTime(659, c.currentTime + 0.09);
    g.gain.setValueAtTime(0.07, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.23);
    o.start();
    o.stop(c.currentTime + 0.24);
    o.onended = () => c.close();
  } catch {}
}
