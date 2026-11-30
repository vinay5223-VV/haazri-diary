import {
  L,
  language,
  selectLanguage,
  initialLanguage,
  icon,
  num,
  dateLabel,
  fractionKey,
} from './i18n.js';
import { speak, speakGreeting, stopAudio, recognize, chime, activeVoice } from './speech.js';
import { iconMarkup } from './icons.js';
import { shouldAutoListen } from '/shared/voice-flow.js';
import { shiftDate, parseEntry } from '/shared/parser.js';
import {
  matchConfirmation,
  matchCorrectionField,
  matchHomeIntent,
  matchStartIntent,
} from '/shared/voice-matcher.js';

let preference;
try {
  preference = localStorage.getItem('haazri-language');
} catch {}
selectLanguage(initialLanguage(preference, navigator.language));
export const app = document.querySelector('#app');
const nav = document.querySelector('#tools');
export const state = {
  cfg: {},
  screen: 'welcome',
  prompt: '',
  sample: false,
  entry: null,
  transcript: '',
  tries: 0,
  intent: 'home',
  replayGreeting: false,
  handsFree: false,
  autoListenRetries: 0,
  silentRefresh: false,
  sharedPhone: false,
  sharedAuthenticated: false,
};
try {
  state.handsFree = localStorage.getItem('haazri-hands-free') === 'yes';
  state.sharedPhone = localStorage.getItem('haazri-phone-mode') === 'shared';
} catch {}
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const btn = (act, label, emoji = '', cls = '', val = '') =>
  `<button type="button" data-act="${act}" data-val="${esc(val)}" class="${cls}">${emoji ? `<span class="glyph">${iconMarkup(emoji)}</span>` : ''}${esc(label)}</button>`;
export const choice = (act, options, selected = []) =>
  `<div class="choice">${options.map(([value, label, emoji]) => btn(act, label, emoji, selected.includes(value) ? 'selected' : '', value)).join('')}</div>`;
export const panel = (emoji, title, content) =>
  `<section class="panel"><span class="face">${iconMarkup(emoji)}</span><h1>${esc(title)}</h1>${content}</section>`;
export const today = () => (state.sample ? shiftDate(state.cfg.today, 7) : state.cfg.today);
export async function api(url, method = 'GET', data) {
  const response = await fetch('/api/' + url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Diary-Language': language },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'server');
  return result;
}
export const dated = (url) => url + '?asOf=' + today();
let timer;
export function notify(text) {
  const el = document.querySelector('#notice');
  el.textContent = '';
  if (text === L.saved) {
    const tick = document.createElement('span');
    tick.className = 'successTick';
    tick.innerHTML = iconMarkup('✓');
    el.append(tick, document.createTextNode(' ' + text));
  } else el.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = ''), 4200);
}
export function enableHandsFree() {
  state.handsFree = true;
  try {
    localStorage.setItem('haazri-hands-free', 'yes');
  } catch {}
}
function beginAutomaticListening(screen, handler) {
  if (!state.handsFree || state.screen !== screen || typeof handler !== 'function') return;
  recognize(
    (transcript) => {
      if (state.screen !== screen) return;
      if (handler(transcript) === false) retryAutomaticListening(screen, handler);
    },
    () => retryAutomaticListening(screen, handler),
  );
}
function retryAutomaticListening(screen, handler) {
  if (!state.handsFree || state.screen !== screen) return;
  if (state.autoListenRetries < 1) {
    state.autoListenRetries++;
    speak(L.voiceRetry, () => beginAutomaticListening(screen, handler));
  } else {
    state.autoListenRetries = 0;
    notify(L.voiceTapFallback);
    speak(L.voiceTapFallback);
  }
}
function defaultVoiceHandler(transcript) {
  const intent = matchHomeIntent(transcript);
  if (intent) {
    navigate(intent).catch(handle);
    return true;
  }
  if (/\b(back|go back|wapas|वापस)\b/i.test(transcript)) {
    actions.back();
    return true;
  }
  return false;
}
export function speakAndListen(text) {
  const screen = state.screen;
  speak(text, () =>
    beginAutomaticListening(screen, state.voiceRoutes?.[screen] || defaultVoiceHandler),
  );
}
export function show(name, html, prompt, bilingualReplay = false) {
  state.leavingScreen?.();
  stopAudio();
  state.screen = name;
  state.autoListenRetries = 0;
  state.prompt = prompt;
  state.replayGreeting = bilingualReplay;
  document.documentElement.lang = language;
  document.querySelector('#brand').textContent = L.brand;
  document.querySelector('#latin').textContent = language === 'hi' ? L.latin : '';
  document.body.dataset.screen = name;
  const bar = document.querySelector('#sections');
  bar.setAttribute('aria-label', L.navigation);
  const active =
    {
      field: 'evening',
      correct: 'evening',
      review: 'evening',
      day: 'diary',
      checked: 'morning',
      follow: 'complaints',
    }[name] || name;
  bar.innerHTML = keys
    .map(
      (k) =>
        `<button data-act="tile" data-val="${k}" ${active === k ? 'aria-current="page"' : ''}><span>${iconMarkup(icon[k])}</span><small>${L['nav' + k[0].toUpperCase() + k.slice(1)]}</small></button>`,
    )
    .join('');
  nav.innerHTML = btn('replay', L.listen, '🔊', 'listen') + btn('language', L.toggle, '', 'language');
  const languageButton = nav.querySelector('[data-act=language]');
  languageButton.innerHTML = L.toggle
    .split(' | ')
    .map((label, i) => {
      const code = i === 0 ? 'hi' : 'en';
      return `<span lang="${code}" class="${language === code ? 'current' : ''}">${label}</span>`;
    })
    .join(' | ');
  languageButton.setAttribute('aria-label', L.language + ' · ' + L.toggle);
  app.innerHTML = (name !== 'welcome' && name !== 'home' ? `<div class="screenToolbar">${btn('back', L.back)}</div>` : '') + html;
  document.querySelector('#foot').innerHTML =
    `<span>▣ &nbsp;${L.proof}</span><span>${L.scheme}</span><small id="voiceAvailability"></small>`;
  voiceAvailability();
  window.scrollTo(0, 0);
  const voiceHandler = state.voiceRoutes?.[name] || defaultVoiceHandler;
  if (!state.silentRefresh) {
    const listenAfterPrompt = () => {
      if (shouldAutoListen(name)) setTimeout(() => beginAutomaticListening(name, voiceHandler), 100);
    };
    bilingualReplay ? speakGreeting(listenAfterPrompt) : speak(prompt, listenAfterPrompt);
  }
}
const keys = ['morning', 'evening', 'diary', 'complaints'];
function voiceAvailability() {
  const label = document.getElementById('voiceAvailability');
  if (label) label.textContent = activeVoice() || state.screen === 'evening' ? '' : L.noVoice;
  const note = document.getElementById('voiceNote');
  if (note) note.textContent = activeVoice() ? '' : L.noVoice;
}
window.speechSynthesis?.addEventListener('voiceschanged', voiceAvailability);
function tiles() {
  return (
    '<div class="tiles">' +
    keys
      .map(
        (key) =>
          `<button class="tile" data-act="tile" data-val="${key}"><span class="big">${iconMarkup(icon[key])}</span><strong>${L[key]}</strong><small>${L[key + 'Sub']}</small></button>`,
      )
      .join('') +
    '</div>'
  );
}
function art() {
  return `<div class="art" aria-hidden="true"><span class="spark">✦</span><div class="book"><b>${L.page}</b>${[
    [iconMarkup('☀️'), L.sampleWork],
    [iconMarkup('🪙'), L.samplePay],
    [iconMarkup('✎'), L.samplePlace],
  ]
    .map(([e, s]) => `<div><span>${e}</span>${s}<i>${iconMarkup('✓')}</i></div>`)
    .join('')}</div><span class="wheat">🌾</span></div>`;
}
export function welcome() {
  const steps = [
    ['howSpeak', '🎙️', L.howStepSpeak, L.howStepSpeakDetail],
    ['howHear', '🔊', L.howStepHear, L.howStepHearDetail],
    ['howHelp', '✎', L.howStepHelp, L.howStepHelpDetail],
  ]
    .map(
      ([action, glyph, title, detail]) =>
        `<button type="button" class="howStep" data-act="${action}"><span>${iconMarkup(glyph)}</span><strong>${title}</strong><small>${detail}</small></button>`,
    )
    .join('');
  show(
    'welcome',
    `<section class="hero"><div class="heroCopy"><span class="overline">${L.welcome}</span><h1>${L.titleA}<br><em>${L.titleB}</em></h1><p>${L.intro}</p><div class="actions">${btn('start', L.start, '✎', 'primary')}${btn('demo', L.demo, '▷')}</div></div>${art()}</section><section class="howStrip"><div class="howHead"><h2>${L.howTitle}</h2>${btn('howListen', L.howListen, '🔊')}</div><div class="howSteps">${steps}</div></section><div class="sectionTitle"><h2>${L.peek}</h2></div>${tiles()}`,
    L.intro,
  );
}
function languageStart() {
  show(
    'languageStart',
    `<section class="languageStart"><span class="overline">${L.brand}</span><h1>${L.languagePrompt}</h1><div class="languageChoices"><button type="button" data-act="chooseLanguage" data-val="hi" class="languageChoice"><span class="languageLetter">अ</span><strong>${L.languageHindi}</strong></button><button type="button" data-act="chooseLanguage" data-val="en" class="languageChoice"><span class="languageLetter">A</span><strong>${L.languageEnglish}</strong></button></div><p class="note">${L.languageGreetingHint}</p></section>`,
    L.languagePrompt,
    true,
  );
}
function phoneMode() {
  show(
    'phoneMode',
    `<section class="languageStart"><span class="overline">${L.phoneModeTitle}</span><div class="languageChoices">${btn('phoneMode', L.myPhone, '📱', 'languageChoice', 'own')}${btn('phoneMode', L.sharedPhoneLabel, '👥', 'languageChoice', 'shared')}</div></section>`,
    L.phoneModeTitle,
  );
}
function consent(mode) {
  state.mode = mode;
  show(
    'consent',
    panel(
      '📗',
      L.start,
      `<p>${L.consent}</p>${mode === 'demo' ? '<p>' + L.demoConsent + '</p>' : ''}${btn('accept', L.accept, '✓', 'primary')}`,
    ),
    L.consent,
  );
}
export function home() {
  show(
    'home',
    `<section class="heroHome"><button class="settingsGear" data-act="settings" aria-label="${L.settings}" title="${L.settings}">${iconMarkup('⚙️')}</button><span class="overline">${state.cfg.demo ? L.sample : L.actual} · ${dateLabel(today(), true)}</span><h1>${L.hello}!</h1><p>${L.ready}</p><p class="homeSpokenPrompt">${L.homePrompt}</p><button class="homeMic primary" data-act="tile" data-val="evening" aria-label="${L.say}">${iconMarkup('🎙️')}</button></section>${tiles()}`,
    L.ready,
  );
}
function startEntry() {
  state.entry = null;
  state.transcript = '';
  state.tries = 0;
  state.pictureProblem = false;
  entryPage();
}
function entryPage(note = '') {
  show(
    'evening',
    panel(
      '🎙️',
      L.ask,
      `<div class="center">${btn('mic', '', '🎙️', 'primary mic')}<p id="micStatus">${note || L.say}</p></div><div class="actions">${btn('picture', L.pictures, '☀️')}</div><p class="note" id="voiceNote">${activeVoice() ? '' : L.noVoice}</p><div class="typeBox"><label for="words">${L.typed}</label><textarea maxlength="2000" id="words" aria-label="${L.typed}" placeholder="${L.placeholder}"></textarea>${btn('typed', L.read, '🔊')}</div><details id="cloud"></details>`,
    ),
    note || L.ask,
  );
  state.addCloud?.().catch(handle);
  app.querySelector('.mic').setAttribute('aria-label', L.say);
}
async function parse(text) {
  if (!text.trim()) {
    entryPage(L.empty);
    return;
  }
  state.transcript = text;
  state.entry = await api('parse', 'POST', { text, asOf: today() });
  advance();
}
function advance() {
  const e = state.entry;
  if (e.dayFraction === null) return field('dayFraction');
  if (e.dayFraction !== 0 && !e.payStatus) return field('payStatus');
  if (state.pictureProblem) {
    state.pictureProblem = false;
    return field('problems');
  }
  review();
}
function field(key) {
  const e = state.entry;
  const options = {
    dayFraction: ['full', 'half', 'off'],
    payStatus: ['paid', 'unpaid'],
    problems: ['water', 'shade', 'first_aid', 'far', 'none'],
    date: ['when', 'yesterday', 'before'],
    payScope: ['entry', 'lastWeek'],
  };
  const question =
    { dayFraction: L.dayPrompt, payStatus: L.payPrompt, problems: L.problemPrompt }[key] || L[key];
  state.field = key;
  show(
    'field',
    panel(
      icon[key],
      question,
      choice(
        'pick',
        options[key].map((k) => [k, L[k], icon[k] || '📆']),
        key === 'problems' ? e.problems : [],
      ) + (key === 'problems' ? btn('fieldDone', L.done, '✓', 'primary') : ''),
    ),
    question,
  );
}
function pick(v) {
  const e = state.entry;
  if (state.field === 'problems') {
    if (v === 'none') {
      e.problems = [];
      return advance();
    }
    e.problems = e.problems.includes(v) ? e.problems.filter((p) => p !== v) : [...e.problems, v];
    return field('problems');
  }
  if (state.field === 'dayFraction') {
    e.dayFraction = { full: 1, half: 0.5, off: 0 }[v];
    if (!e.dayFraction && e.payScope === 'entry') e.payStatus = null;
  } else if (state.field === 'date')
    e.date = shiftDate(today(), { when: 0, yesterday: -1, before: -2 }[v]);
  else e[state.field] = v;
  advance();
}
function acceptFieldSpeech(transcript) {
  const key = state.field;
  const parsed = parseEntry(transcript, today());
  if (key === 'dayFraction' && parsed.dayFraction !== null)
    return pick({ 1: 'full', 0.5: 'half', 0: 'off' }[parsed.dayFraction]);
  if (key === 'payStatus' && parsed.payStatus) return pick(parsed.payStatus);
  if (key === 'problems' && parsed.problems?.length) {
    state.entry.problems = parsed.problems;
    return advance();
  }
  if (key === 'problems' && /\b(none|no problem|nothing)\b|कोई दिक्कत नहीं/i.test(transcript)) {
    state.entry.problems = [];
    return advance();
  }
  if (key === 'date') {
    if (/\b(yesterday|kal)\b|कल/i.test(transcript)) return pick('yesterday');
    if (/\b(day before yesterday|parson)\b|परसों/i.test(transcript)) return pick('before');
    if (/\b(today|aaj)\b|आज/i.test(transcript)) return pick('when');
  }
  if (key === 'payScope' && /last week|pichhle hafte|पिछले हफ्ते/i.test(transcript))
    return pick('lastWeek');
  if (key === 'payScope' && /this day|today|aaj|आज/i.test(transcript)) return pick('entry');
  return false;
}
function acceptCorrectionSpeech(transcript) {
  const key = matchCorrectionField(transcript);
  if (key && state.entry) {
    const parsed = parseEntry(transcript, today());
    if (key === 'dayFraction' && parsed.dayFraction !== null) {
      state.entry.dayFraction = parsed.dayFraction;
      return review();
    }
    if (key === 'payStatus' && parsed.payStatus) {
      state.entry.payStatus = parsed.payStatus;
      return review();
    }
  }
  return actions.correct();
}
function acceptReadbackSpeech(transcript) {
  const answer = matchConfirmation(transcript);
  if (answer === 'yes') {
    actions.save().catch(handle);
    return true;
  }
  if (answer === 'no') {
    acceptCorrectionSpeech(transcript);
    return true;
  }
  return false;
}
const chip = (key) => `<span class="chip status-${key}">${iconMarkup(icon[key] || '📆')} ${L[key]}</span>`;
function review() {
  const e = state.entry,
    keys = [
      fractionKey(e.dayFraction),
      ...(e.payStatus ? [e.payStatus] : []),
      ...(e.payScope === 'lastWeek' ? ['lastWeek'] : []),
      ...e.problems,
    ];
  const spoken = [dateLabel(e.date), ...keys.map((k) => L[k]), L.correct].join(L.speechBreak);
  show(
    'review',
    panel(
      '📖',
      L.correct,
      `<p>${dateLabel(e.date, true)}</p><div class="chips">${keys.map(chip).join('')}</div>${e.payScope === 'lastWeek' ? '<p>' + L.lastWeekInfo + '</p>' : ''}<div class="actions">${btn('save', L.yes, '✓', 'primary')}${btn('correct', L.no, '✕', 'danger')}</div>`,
    ),
    spoken,
  );
}
const four = ['days', 'due', 'received', 'pending'];
function totalSpeech(s) {
  return four
    .map((k) => L[k] + ' ' + num(s[k]) + (k === 'days' ? '' : ' ' + L.rs))
    .join(L.speechBreak);
}
function stats(s) {
  const paidPercent = s.due ? Math.round((s.received / s.due) * 100) : 0;
  return (
    `<div class="wageRing" style="--paid-angle:${paidPercent * 3.6}deg"><span>${paidPercent}%</span><small>${L.paid}</small></div><div class="stats">` +
    four
      .map(
        (k) =>
          `<div class="stat"><span>${L[k]}</span><b>${k === 'days' ? '' : '₹'}${num(s[k])}</b><span aria-hidden="true" class="dots">${'●'.repeat(Math.min(6, Math.ceil(s[k] / (k === 'days' ? 1 : state.cfg.rate))))}</span></div>`,
      )
      .join('') +
    '</div>'
  );
}
export async function diary() {
  const [rows, s] = await Promise.all([api(dated('diary')), api(dated('summary'))]);
  state.rows = rows;
  const cells = Array.from({ length: 30 }, (_, i) => {
    const date = shiftDate(today(), -29 + i),
      row = rows.find((r) => r.work_date === date);
    const status = row?.holiday ? 'holiday' : row?.confirmed ? fractionKey(row.day_fraction) : row ? 'checkin' : 'empty';
    const mark = row ? iconMarkup(status === 'holiday' ? '🗓️' : icon[status] || '☀️') : '·';
    const extra = row
      ? [
          row.pay_status ? iconMarkup(icon[row.pay_status]) : '',
          ...row.problems.map((p) => iconMarkup(icon[p])),
          row.checkin_time && row.official === 0 ? '🚩' : '',
        ]
          .filter(Boolean)
          .join('')
      : '';
    return `<button data-act="day" data-val="${date}" class="dayCell day-${status} pay-${row?.pay_status || 'none'}" aria-label="${dateLabel(date)} ${row ? L.diary : L.noEntry}"><small>${dateLabel(date)}</small><b>${mark}${extra}</b></button>`;
  }).join('');
  show(
    'diary',
    `<h1>${L.diary}</h1><div class="ledger"><section class="card"><h2>${L.allTotals}</h2>${stats(s)}${s.overdue.length ? overdue(s.overdue[0]) : ''}</section><section class="card"><h2>${L.last30}</h2><div class="calendar">${cells}</div></section></div>`,
    totalSpeech(s),
  );
}
function overdue(w) {
  return `<div class="alert"><strong>🪙 ${L.overdue}</strong><p>${dateLabel(w.start)} – ${dateLabel(w.end)} · ₹${num(w.pending)}</p>${btn('draft', L.create, '✏️', 'primary', w.start)}</div>`;
}
export async function complaints(focus) {
  const [list, s, rows] = await Promise.all([
    api('complaints'),
    api(dated('summary')),
    api(dated('diary')),
  ]);
  state.complaints = list;
  const offers = s.overdue
    .filter((w) => !list.some((c) => c.type === 'pay' && c.topic === w.start))
    .map(overdue)
    .join('');
  const facilities = [...new Set(rows.flatMap((r) => r.problems))]
    .filter((p) => !list.some((c) => c.type === 'facility' && c.topic === p))
    .map((p) => btn('facility', L[p] + ' · ' + L.create, icon[p], '', p))
    .join('');
  const cards = list
    .map(
      (c) =>
        `<article class="card"><span class="chip status-${c.status}">${iconMarkup(icon[c.status])} ${L[c.status]}</span><h2>${c.type === 'voice' ? L.voiceComplaint : L[c.type]}</h2><p class="bodyText">${esc(c.body)}</p><div class="actions">${btn('readDraft', L.listen, '🔊', '', c.id)}${state.complaintButtons?.(c) || ''}</div></article>`,
    )
    .join('');
  show(
    'complaints',
    `<h1>${L.complaints}</h1><p>${L.rule}</p>${state.cfg.demo ? btn('sample', state.sample ? L.realDate : L.sampleDate, '📆') : ''}<section class="card complaintComposer"><h2>${L.complaintDraft}</h2><label class="srOnly" for="complaintText">${L.complaintPlaceholder}</label><textarea id="complaintText" maxlength="5000" placeholder="${esc(L.complaintPlaceholder)}">${esc(list.find((c) => c.type === 'voice')?.body || '')}</textarea><div class="actions">${btn('complaintMic', L.complaintMic, '🎙️', 'primary')}${btn('saveComplaintDraft', L.saveDraft, '💾')}${btn('clearComplaintDraft', L.clearDraft, '✕')}</div><small id="draftStatus" aria-live="polite"></small></section>${offers}<div class="chips">${facilities}</div><div class="complaintGrid">${cards || (!offers && !facilities ? `<div class="emptyState">${iconMarkup('✎')}<p>${L.emptyComplaints}</p></div>` : '')}</div>`,
    focus ? focus.split('\n\n')[0] : s.overdue.length ? L.overdue : L.complaints,
  );
}
export async function navigate(key) {
  if (key === 'home') return home();
  if (key === 'evening') return startEntry();
  if (key === 'diary') return diary();
  if (key === 'complaints') return complaints();
  return state.other?.(key);
}
export const actions = {
  replay: () => (state.replayGreeting ? speakGreeting() : speak(state.prompt)),
  chooseLanguage: (code) => {
    selectLanguage(code);
    try {
      localStorage.setItem('haazri-language', language);
    } catch {}
    enableHandsFree();
    phoneMode();
  },
  phoneMode: (mode) => {
    state.sharedPhone = mode === 'shared';
    try { localStorage.setItem('haazri-phone-mode', state.sharedPhone ? 'shared' : 'own'); } catch {}
    welcome();
  },
  howListen: () => speak(L.howNarration),
  howSpeak: () => speak(L.howStepSpeakDetail),
  howHear: () => speak(L.howStepHearDetail),
  howHelp: () => actions.tile('complaints'),
  language: switchLanguage,
  back: () => (state.cfg.signedIn ? home() : welcome()),
  start: () => {
    enableHandsFree();
    state.intent = 'home';
    consent('account');
  },
  demo: () => {
    enableHandsFree();
    state.intent = 'home';
    consent('demo');
  },
  accept: async () => {
    if (state.mode === 'account' && state.accountPage) return state.accountPage();
    await api('demo', 'POST', {});
    state.cfg = await api('config');
    return navigate(state.intent);
  },
  tile: (v) => {
    if (state.cfg.signedIn) return navigate(v);
    state.intent = v;
    consent('account');
  },
  settings: () => navigate('settings'),
  typed: () => parse(document.querySelector('#words').value),
  picture: () => {
    state.entry = parseEntry('', today());
    state.pictureProblem = true;
    state.transcript = '';
    field('dayFraction');
  },
  mic: () => {
    stopAudio();
    document.querySelector('.mic')?.classList.add('is-listening');
    document.querySelector('#micStatus').textContent = L.listening;
    recognize(
      (t) => parse(t).catch(handle),
      (why) => {
        state.tries++;
        if (why === 'unavailable' || state.tries >= 2) {
          actions.picture();
          speak(L.noMic + ' ' + L.dayPrompt);
        } else entryPage(why === 'quiet' ? L.quiet : L.empty);
      },
    );
  },
  pick,
  fieldDone: advance,
  correct: () =>
    show(
      'correct',
      panel(
        '✏️',
        L.change,
        choice(
          'field',
          ['dayFraction', 'payStatus', 'problems', 'date', 'payScope'].map((k) => [
            k,
            L[k],
            icon[k],
          ]),
        ),
      ),
      L.change,
    ),
  field,
  save: async () => {
    await api('entries', 'POST', {
      ...state.entry,
      confirmed: true,
      transcript: state.transcript,
      asOf: today(),
    });
    if (state.sharedAuthenticated && state.sharedLogout) return state.sharedLogout();
    chime();
    state.editingDate = false;
    await diary();
    notify(L.saved);
    speakAndListen(L.saved + ' ' + state.prompt);
  },
  day: (d) => {
    state.selectedDate = d;
    const r = state.rows.find((x) => x.work_date === d),
      ks = r
        ? [
            ...(r.holiday ? ['holiday'] : r.confirmed ? [fractionKey(r.day_fraction)] : ['morning']),
            ...(r.pay_status ? [r.pay_status] : []),
            ...r.problems,
          ]
        : [];
    const mismatch = r?.checkin_time && r?.official === 0;
    show(
      'day',
      panel(
        '🗓️',
        dateLabel(d, true),
        `<div class="chips">${ks.map(chip).join('') || L.noEntry}</div>${mismatch ? '<p>🚩 ' + L.mismatch + ' · ' + L.simulated + '</p>' : ''}${r?.confirmed ? btn('editEntry', L.editEntry, '✏️', 'primary') : ''}${btn('diary', L.diary, '🗓️')}`,
      ),
      [
        dateLabel(d),
        ...ks.map((k) => L[k]),
        !r ? L.noEntry : '',
        mismatch ? L.mismatch + ' ' + L.simulated : '',
      ]
        .filter(Boolean)
        .join(L.speechBreak),
    );
  },
  diary,
  editEntry: () => {
    const r = state.rows.find((x) => x.work_date === state.selectedDate);
    if (!r?.confirmed) return;
    state.entry = {
      date: r.work_date,
      dayFraction: r.day_fraction,
      payStatus: r.pay_status,
      payScope: 'entry',
      problems: r.problems,
    };
    state.transcript = r.transcript || '';
    state.editingDate = true;
    actions.correct();
  },
  draft: (v) => makeDraft('pay', v),
  facility: (v) => makeDraft('facility', v),
  sample: () => {
    state.sample = !state.sample;
    return complaints();
  },
  readDraft: (v) => speak(state.complaints.find((c) => c.id === +v).body.split('\n\n')[0]),
};
state.voiceRoutes = {
  phoneMode: (transcript) => {
    if (/saajha|shared|साझा/i.test(transcript)) actions.phoneMode('shared');
    else if (/mera phone|my phone|मेरा फोन/i.test(transcript)) actions.phoneMode('own');
    else return false;
    return true;
  },
  welcome: (transcript) => {
    const intent = matchStartIntent(transcript);
    if (!intent) return false;
    Promise.resolve(actions[intent]()).catch(handle);
    return true;
  },
  consent: (transcript) => {
    if (matchConfirmation(transcript) !== 'yes') return false;
    actions.accept().catch(handle);
    return true;
  },
  home: (transcript) => {
    const intent = matchHomeIntent(transcript);
    if (!intent) return false;
    navigate(intent).catch(handle);
    return true;
  },
  evening: (transcript) => {
    if (!transcript.trim()) return false;
    parse(transcript).catch(handle);
    return true;
  },
  field: (transcript) => acceptFieldSpeech(transcript) !== false,
  review: acceptReadbackSpeech,
  correct: (transcript) => {
    const key = matchCorrectionField(transcript);
    if (!key || !['dayFraction', 'payStatus', 'problems', 'date', 'payScope'].includes(key))
      return false;
    actions.field(key);
    return true;
  },
  diary: (transcript) => {
    const intent = matchHomeIntent(transcript);
    if (!intent) return false;
    navigate(intent).catch(handle);
    return true;
  },
  complaints: (transcript) => {
    const sent = /शिकायत भेज दी|shikayat bhej di|complaint sent/i.test(transcript);
    const draft = state.complaints?.find((c) => c.type === 'voice' && c.status === 'draft');
    if (sent && draft) {
      actions.sent(draft.id).catch(handle);
      return true;
    }
    const intent = matchHomeIntent(transcript);
    if (intent && intent !== 'complaints') navigate(intent).catch(handle);
    else {
      const input = app.querySelector('#complaintText');
      if (!input || !transcript.trim()) return false;
      input.value = [input.value.trim(), transcript.trim()].filter(Boolean).join(' ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return true;
  },
  day: (transcript) => {
    if (!/\b(edit|change|badlo|badalna)\b|बदलो|बदलें/i.test(transcript)) return false;
    actions.editEntry();
    return true;
  },
};
async function makeDraft(type, topic) {
  await api('complaints', 'POST', { type, topic, asOf: today() });
  const c = (await api('complaints')).find((c) => c.type === type && c.topic === topic);
  await complaints(c.body);
}
export function handle(e) {
  notify(L[e.message] || L.server);
  if (e.message === 'signin') {
    state.cfg.signedIn = false;
    welcome();
  }
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-act]');
  if (!b || b.disabled) return;
  b.disabled = true;
  try {
    await actions[b.dataset.act]?.(b.dataset.val);
  } catch (e) {
    handle(e);
  } finally {
    b.disabled = false;
  }
});
document.querySelector('#brand').textContent = L.brand;
document.querySelector('#latin').textContent = L.latin;
export async function boot() {
  state.cfg = await api('config');
  state.cfg.signedIn ? home() : preference ? welcome() : languageStart();
}
state.parseText = parse;
state.applyEntry = (entry, text) => {
  state.entry = entry;
  state.transcript = text;
  advance();
};
async function switchLanguage() {
  const typed = document.querySelector('#words')?.value;
  const extra = document.querySelector('#cloud')?.open;
  selectLanguage(language === 'hi' ? 'en' : 'hi');
  try {
    localStorage.setItem('haazri-language', language);
  } catch {}
  document.querySelector('#notice').textContent = '';
  const views = {
    welcome,
    languageStart,
    home,
    consent: () => consent(state.mode),
    evening: () => entryPage(),
    field: () => field(state.field),
    correct: actions.correct,
    review,
    diary,
    day: () => actions.day(state.selectedDate),
    complaints: () => complaints(),
    offline,
  };
  state.silentRefresh = true;
  try {
    await (views[state.screen] || (() => state.refreshAccount?.(state.screen)))();
  } finally {
    state.silentRefresh = false;
  }
  if (typed !== undefined && document.querySelector('#words')) {
    document.querySelector('#words').value = typed;
    document.querySelector('#cloud').open = extra;
  }
  document.querySelector('[data-act=language]')?.focus({ preventScroll: true });
}
function offline() {
  show(
    'offline',
    panel('📗', L.brand, '<p>' + L.offline + '</p>' + btn('retry', L.retry)),
    L.offline,
  );
}
actions.retry = () => boot().catch(offline);
Promise.all([import('./accounts.js'), import('./polish.js')])
  .then(boot)
  .catch(offline);
