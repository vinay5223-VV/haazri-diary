import { L, language, languages, siteIcons, pictureIcons } from './i18n.js';
import {
  state,
  show,
  app,
  actions,
  api,
  btn,
  choice,
  panel,
  home,
  welcome,
  navigate,
  speakAndListen,
  complaints,
  notify,
  today,
  esc,
} from './app.js';
import { speak, recognize, chime } from './speech.js';
import { matchPictureSpeech, matchYesNo, pictureNames } from '/shared/picture-matcher.js';
import { matchConfirmation, matchHomeIntent, matchMorningIntent } from '/shared/voice-matcher.js';
import { createIdleLogout } from '/shared/idle-session.js';
let flow = {},
  rate = 300,
  meter;
state.accountPage = () =>
  show(
    'account',
    panel(
      '📗',
      L.account,
      choice('accountMode', [
        ['register', L.newAccount, '🌱'],
        ['login', L.login, '📖'],
      ]) + (state.sharedPhone ? btn('sharedMorning', L.sharedMorning, '☀️') : ''),
    ),
    L.chooseAccount,
  );
function showWorksitePicker(prompt = L.site) {
  show(
    'worksite',
    panel(
      '🌾',
      L.site,
      choice('site', siteIcons.map((s, i) => [i + 1, L[s], s])) + voiceButton('site'),
    ),
    prompt,
  );
}
actions.accountMode = (mode) => {
  flow = { mode };
  if (state.sharedPhone) {
    let remembered;
    try { remembered = localStorage.getItem('haazri-shared-site'); } catch {}
    if (remembered) return actions.site(remembered);
  }
  showWorksitePicker();
};
function showSymbolPicker(prompt = L.symbol) {
  const list = flow.symbolOptions || [];
  show(
    'symbol',
    panel(
      '🌼',
      L.symbol,
      list.length
        ? choice('symbol', list.map(([s]) => [s, L[s], s])) + voiceButton('symbol')
        : '<p>' + L.noSymbols + '</p>',
    ),
    prompt,
  );
}
actions.site = async (v) => {
  flow.worksite = +v;
  if (state.sharedPhone) try { localStorage.setItem('haazri-shared-site', String(v)); } catch {}
  const list = await api('symbols?worksite=' + v + '&mode=' + flow.mode);
  flow.symbolOptions = list;
  showSymbolPicker(list.length ? L.symbol : L.noSymbols);
};
actions.symbol = (v) => {
  flow.symbol = v;
  flow.pin = [];
  flow.first = null;
  pinPage(
    L[v] + L.speechBreak + L.pin +
      (flow.mode === 'login' ? L.speechBreak + L.recoveryInfo : ''),
  );
};
function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pinPage(prompt = '') {
  const title = flow.first ? L.repeat : L.pin;
  const grid = shuffle(pictureIcons)
    .map((v) => `<button data-act="pin" data-val="${v}" aria-label="${L[v]}">${v}</button>`)
    .join('');
  const dots = Array.from({ length: 3 }, (_, i) =>
    `<span class="${i < flow.pin.length ? 'filled' : ''}" aria-hidden="true"></span>`,
  ).join('');
  const recovery = flow.mode === 'login' ? `<p class="note">${L.recoveryInfo}</p>` : '';
  show(
    'pin',
    panel(
      '🔐',
      title,
      `<div class="pinProgress" aria-label="${L.pinProgress}">${dots}</div><div class="pinGrid">${grid}</div>${voiceButton('pin')}${recovery}<div class="actions">${btn('pinUndo', L.undo)}${btn('pinBack', L.back)}</div>`,
    ),
    prompt || (flow.mode === 'login' ? title + L.speechBreak + L.recoveryInfo : title),
  );
}
function voiceButton(step) {
  return `<div class="pictureVoice">${btn('pictureMic', L.voiceMic, '🎙️', 'primary', step)}<small>${L.voiceFallback}</small></div>`;
}
function namesFor(value, extra = []) {
  return [...new Set([
    ...extra,
    languages.hi[value],
    languages.en[value],
    ...pictureNames(value),
  ].filter(Boolean))];
}
function voiceCandidates(step) {
  if (step === 'site')
    return siteIcons.map((icon, i) => ({
      value: String(i + 1),
      label: L[icon],
      names: namesFor(icon),
    }));
  if (step === 'symbol')
    return (flow.symbolOptions || []).map(([value, label]) => ({
      value,
      label: L[value],
      names: namesFor(value, [label]),
    }));
  return pictureIcons.map((value) => ({ value, label: L[value], names: namesFor(value) }));
}
function renderPicker(step, prompt = '') {
  if (step === 'site') return showWorksitePicker(prompt || L.site);
  if (step === 'symbol') return showSymbolPicker(prompt || L.symbol);
  return pinPage(prompt);
}
function confirmVoice(pending) {
  const prompt = L.voiceConfirm.replace('{picture}', pending.label);
  show(
    'voiceConfirm',
    panel(
      '🗣️',
      L.voiceConfirmTitle,
      `<p class="voiceQuestion">${prompt}</p><div class="actions">${btn('voiceYes', L.yes, '✓', 'primary')}${btn('voiceNo', L.no, '↩')}${btn('voiceConfirmMic', L.voiceMic, '🎙️')}</div><p class="note">${L.voiceConfirmHint}</p>`,
    ),
    prompt,
  );
}
function requestPictureByVoice(step) {
  const mic = document.querySelector(`[data-act="pictureMic"][data-val="${step}"]`);
  mic?.classList.add('is-listening');
  recognize(
    (transcript) => {
      mic?.classList.remove('is-listening');
      if (!offerVoiceMatch(step, transcript)) {
        notify(L.voiceWeak);
        speak(L.voiceWeak);
        return;
      }
    },
    (reason) => {
      mic?.classList.remove('is-listening');
      const message = reason === 'unavailable' ? L.voiceUnavailable : L.voiceWeak;
      notify(message);
      speak(message);
    },
  );
}
function offerVoiceMatch(step, transcript) {
  const matched = matchPictureSpeech(transcript, voiceCandidates(step));
  if (matched.status !== 'match') return false;
  flow.pendingVoice = { step, value: matched.value, label: matched.label };
  confirmVoice(flow.pendingVoice);
  return true;
}
actions.pictureMic = (step) => requestPictureByVoice(step);
actions.voiceYes = async () => {
  const pending = flow.pendingVoice;
  if (!pending) return renderPicker('pin');
  flow.pendingVoice = null;
  await actions[pending.step](pending.value);
};
actions.voiceNo = () => {
  const step = flow.pendingVoice?.step || 'pin';
  flow.pendingVoice = null;
  renderPicker(step, L.voiceWeak);
};
actions.voiceConfirmMic = () =>
  recognize(
    (transcript) => {
      const answer = matchYesNo(transcript);
      if (answer === 'yes') actions.voiceYes();
      else if (answer === 'no') actions.voiceNo();
      else {
        notify(L.voiceAnswerWeak);
        speak(L.voiceAnswerWeak);
      }
    },
    () => {
      notify(L.voiceUnavailable);
      speak(L.voiceUnavailable);
    },
  );
actions.pinUndo = () => {
  flow.pin = [];
  pinPage();
};
actions.pinBack = () => {
  flow.pin = [];
  if (flow.first) {
    flow.first = null;
    return pinPage(L.pin);
  }
  return showSymbolPicker();
};
actions.pin = async (v) => {
  flow.pin.push(v);
  const name = L[v];
  if (flow.pin.length < 3) return pinPage(name);
  if (flow.mode === 'register' && !flow.first) {
    flow.first = [...flow.pin];
    flow.pin = [];
    return pinPage(name + L.speechBreak + L.repeat);
  }
  if (flow.first && flow.first.join() !== flow.pin.join()) {
    flow.first = null;
    flow.pin = [];
    notify(L.again);
    return pinPage(L.again);
  }
  try {
    await api(flow.mode, 'POST', { worksite: flow.worksite, symbol: flow.symbol, pin: flow.pin });
  } catch (err) {
    flow.pin = [];
    if (err.message === 'taken') {
      notify(L.taken);
      return actions.site(flow.worksite);
    }
    pinPage(L[err.message] || L.invalid);
    notify(L[err.message] || L.invalid);
    return;
  }
  flow = {};
  state.cfg = await api('config');
  state.sharedAuthenticated = state.sharedPhone;
  if (state.sharedAuthenticated) resetSharedIdleTimer();
  state.sample = false;
  await navigate(state.intent);
  speakAndListen(name + L.speechBreak + state.prompt);
};
async function settings() {
  meter = await api('meter');
  rate = meter.rate;
  settingsView();
}
function settingsView() {
  show(
    'settings',
    panel(
      '⚙️',
      L.settings,
      `<h2>${L.rate}</h2><p>${meter.rateSet ? L.rateLocked : L.sampleRate + ' · ' + L.fixRate}</p><div class="line">${meter.rateSet ? '' : btn('sub', L.less, '−')}<strong>₹${rate}</strong>${meter.rateSet ? '' : btn('add', L.more, '+')}${meter.rateSet ? '' : btn('setRate', L.setRate, '✓', 'primary')}</div><hr><h2>${L.meter}</h2><progress value="${meter.used}" max="${meter.max}"></progress> <span>${meter.used} / ${meter.max} ${L.entries}</span><hr><div class="actions">${btn('fresh', L.fresh, '🌱')}${btn('logout', L.logout, '🔒')}${btn('deleteAsk', L.delete, '🗑️', 'danger')}${btn('requestAdminDelete', L.requestAdminDelete, '🙋')}</div>`,
    ),
    L.settings,
  );
}
actions.sub = () => {
  rate = Math.max(10, rate - 10);
  settingsView();
};
actions.add = () => {
  rate = Math.min(5000, rate + 10);
  settingsView();
};
actions.setRate = async () => {
  await api('rate', 'POST', { rate });
  state.cfg.rate = rate;
  await settings();
  notify(L.rateSaved);
  speakAndListen(L.rateSaved);
};
async function logout() {
  if (state.sharedAuthenticated && state.sharedLogout) return state.sharedLogout();
  await api('logout', 'POST', {});
  state.cfg = await api('config');
  state.sample = false;
  state.intent = 'home';
  welcome();
}
actions.logout = logout;
actions.fresh = async () => {
  await logout();
  actions.start();
};
actions.deleteAsk = () =>
  show(
    'delete',
    panel(
      '🗑️',
      L.delete,
      `<p>${L.deleteAsk}</p><div class="actions">${btn('erase', L.erase, '✓', 'danger')}${btn('settings', L.cancel)}</div>`,
    ),
    L.deleteAsk,
  );
actions.erase = async () => {
  await api('account', 'DELETE', { confirmed: true });
  state.cfg = await api('config');
  state.sample = false;
  welcome();
};
actions.requestAdminDelete = async () => {
  await api('account/delete-request', 'POST', {});
  notify(L.adminDeleteRequested);
};
state.other = (key) => {
  if (key === 'settings') return settings();
  if (key === 'morning')
    show(
      'morning',
      panel('🌅', L.morning, `<p>${L.ownMorning}</p><div class="actions">${btn('checkin', L.check, '☀️', 'primary')}${btn('holiday', L.holiday, '🌴')}</div>`),
      L.morningPrompt,
    );
  if (key === 'sharedMorning') return actions.sharedMorning();
};
actions.sharedMorning = async () => {
  let remembered;
  try { remembered = localStorage.getItem('haazri-shared-site'); } catch {}
  const sites = siteIcons.map((s, i) => [i + 1, L[s], s]);
  if (remembered) return actions.sharedSite(remembered);
  show('sharedSite', panel('🌾', L.site, choice('sharedSite', sites)), L.site);
};
actions.sharedSite = async (site) => {
  try { if (state.sharedPhone) localStorage.setItem('haazri-shared-site', String(site)); } catch {}
  const list = await api(`symbols?worksite=${site}&mode=login`);
  state.sharedSiteId = +site;
  show('sharedSymbol', panel('🌼', L.symbol, list.length ? choice('sharedSymbol', list.map(([s, label]) => [s, label, s])) : `<p>${L.noSymbols}</p>`), L.symbol);
};
actions.sharedSymbol = (symbol) => {
  state.sharedSymbolValue = symbol;
  show('sharedCheckin', panel('☀️', L.morning, `<p>${L.ownMorning}</p><div class="actions">${btn('sharedSubmit', L.check, '☀️', 'primary', 'checkin')}${btn('sharedSubmit', L.holiday, '🌴', '', 'holiday')}</div>`), L.morningPrompt);
};
actions.sharedSubmit = async (value) => {
  const holiday = value === 'holiday';
  await api('checkin-symbol', 'POST', { worksite: state.sharedSiteId, symbol: state.sharedSymbolValue, holiday });
  show('sharedChecked', panel('✅', holiday ? L.holidaySaved : L.savedMorning, `<p>${L.nextWorker}</p>`), L.nextWorker);
};
actions.checkin = async () => {
  await api('checkin', 'POST', { asOf: today() });
  if (state.sharedAuthenticated && state.sharedLogout) return state.sharedLogout();
  chime();
  showChecked();
};
actions.holiday = async () => {
  await api('checkin', 'POST', { asOf: today(), holiday: true });
  if (state.sharedAuthenticated && state.sharedLogout) return state.sharedLogout();
  chime();
  show('checked', panel('🌴', L.holidaySaved, `<p>${L.holidaySaved}</p>${btn('diary', L.diary, '📔', 'primary')}`), L.holidaySaved);
};
const sharedIdle = createIdleLogout(() => state.sharedLogout?.());
function resetSharedIdleTimer() {
  if (state.sharedAuthenticated) sharedIdle.reset();
  else sharedIdle.cancel();
}
for (const event of ['pointerdown', 'keydown', 'touchstart'])
  document.addEventListener(event, resetSharedIdleTimer, { passive: true });
state.sharedLogout = async () => {
  sharedIdle.cancel();
  await api('logout', 'POST', {});
  state.sharedAuthenticated = false;
  state.cfg = await api('config');
  state.sample = false;
  state.intent = 'home';
  welcome();
  speakAndListen(L.nextWorker);
};
state.voiceRoutes = {
  ...state.voiceRoutes,
  account: (transcript) => {
    const text = transcript.toLocaleLowerCase();
    if (state.sharedPhone && /haazri|check.?in|हाज़िरी|हाजिरी/i.test(text)) {
      actions.sharedMorning().catch((error) => notify(L[error.message] || L.server));
      return true;
    }
    if (text.includes(L.newAccount.toLocaleLowerCase()) || /\b(register|create account|naya khata)\b/i.test(text))
      actions.accountMode('register');
    else if (text.includes(L.login.toLocaleLowerCase()) || /\b(login|sign in)\b/i.test(text))
      actions.accountMode('login');
    else return false;
    return true;
  },
  worksite: (transcript) => offerVoiceMatch('site', transcript),
  symbol: (transcript) => offerVoiceMatch('symbol', transcript),
  pin: (transcript) => offerVoiceMatch('pin', transcript),
  voiceConfirm: (transcript) => {
    const answer = matchConfirmation(transcript);
    if (answer === 'yes') actions.voiceYes();
    else if (answer === 'no') actions.voiceNo();
    else return false;
    return true;
  },
  morning: (transcript) => {
    const intent = matchMorningIntent(transcript);
    if (intent === 'checkin') actions.checkin().catch((error) => notify(L[error.message] || L.server));
    else if (intent === 'holiday') actions.holiday().catch((error) => notify(L[error.message] || L.server));
    else return false;
    return true;
  },
  checked: (transcript) => {
    if (matchHomeIntent(transcript) !== 'diary') return false;
    navigate('diary');
    return true;
  },
  sharedCheckin: (transcript) => {
    const intent = matchMorningIntent(transcript);
    if (!intent) return false;
    actions.sharedSubmit(intent === 'holiday' ? 'holiday' : 'checkin').catch((error) => notify(L[error.message] || L.server));
    return true;
  },
};
function showChecked() {
  show(
    'checked',
    panel('✅', L.savedMorning, `<p>${L.ownMorning}</p>${btn('diary', L.diary, '🗓️', 'primary')}`),
    L.savedMorning,
  );
}
state.complaintButtons = (c) => {
  const follow =
    c.status === 'shared' && (Date.parse(today()) - Date.parse(c.shared_at)) / 86400000 >= 15;
  return (
    (c.status === 'draft' ? btn('sent', L.sent, '📤', '', c.id) : '') +
    (c.status !== 'resolved'
      ? btn('resolve', c.type === 'pay' ? L.gotPay : L.fixed, '✅', '', c.id) +
        btn('voiceStatus', L.voiceAction, '🎙️', '', c.id)
      : '') +
    (follow ? btn('follow', L.follow, '📨', '', c.id) : '') +
    (state.shareButtons?.(c) || '')
  );
};
const change = async (id, status) => {
  await api('complaints/' + id, 'PATCH', { status, asOf: today() });
  await complaints();
  notify(L[status]);
  speakAndListen(L[status]);
};
actions.sent = (id) => change(id, 'shared');
actions.resolve = (id) => change(id, 'resolved');
actions.voiceStatus = (id) => {
  notify(L.listening);
  recognize(
    (t) => {
      const fn = /payment received|issue resolved|पैसा आ गया|paisa aa gaya|दिक्कत दूर हुई/i.test(t)
        ? actions.resolve
        : /complaint sent|शिकायत भेज दी|shikayat bhej di/i.test(t)
          ? actions.sent
          : null;
      if (fn) fn(id).catch(() => notify(L.server));
      else {
        notify(L.empty);
        speak(L.empty);
      }
    },
    () => {
      notify(L.noMic);
      speak(L.noMic);
    },
  );
};
actions.follow = (id) => {
  const c = state.complaints.find((c) => c.id === +id);
  state.followId = id;
  state.followBody = L.followText + '\n' + (c.translations?.[language] || c.body);
  show(
    'follow',
    panel(
      '📨',
      L.follow,
      `<p class="bodyText">${esc(state.followBody)}</p>${btn('followRead', L.listen, '🔊')}${state.shareButtons?.(c) || ''}`,
    ),
    L.followText,
  );
};
actions.followRead = () => speak(state.followBody.split('\n\n')[0]);

state.refreshAccount = (name) => {
  const views = {
    account: state.accountPage,
    worksite: () => actions.accountMode(flow.mode),
    symbol: () => actions.site(flow.worksite),
    pin: () => pinPage(),
    voiceConfirm: () => flow.pendingVoice ? confirmVoice(flow.pendingVoice) : pinPage(),
    settings: settingsView,
    delete: actions.deleteAsk,
    morning: () => state.other('morning'),
    checked: showChecked,
    follow: () => actions.follow(state.followId),
  };
  return views[name]?.();
};
const originalBack = actions.back;
actions.back = () => {
  if (state.screen === 'voiceConfirm') return actions.voiceNo();
  if (state.screen === 'pin') return actions.pinBack();
  if (state.screen === 'symbol') return showWorksitePicker();
  if (state.screen === 'worksite') return state.accountPage();
  return originalBack();
};
