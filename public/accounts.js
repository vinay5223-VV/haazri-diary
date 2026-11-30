import { L, language, siteIcons, pictureIcons } from './i18n.js';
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
  complaints,
  notify,
  today,
  esc,
} from './app.js';
import { speak, recognize, chime } from './speech.js';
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
      ]),
    ),
    L.chooseAccount,
  );
actions.accountMode = (mode) => {
  flow = { mode };
  show(
    'worksite',
    panel(
      '🌾',
      L.site,
      choice(
        'site',
        siteIcons.map((s, i) => [i + 1, L[s], s]),
      ),
    ),
    L.site,
  );
};
actions.site = async (v) => {
  flow.worksite = +v;
  const list = await api('symbols?worksite=' + v + '&mode=' + flow.mode);
  show(
    'symbol',
    panel(
      '🌼',
      L.symbol,
      list.length
        ? choice(
            'symbol',
            list.map(([s]) => [s, L[s], s]),
          )
        : '<p>' + L.noSymbols + '</p>',
    ),
    list.length ? L.symbol : L.noSymbols,
  );
};
actions.symbol = (v) => {
  flow.symbol = v;
  flow.pin = [];
  flow.first = null;
  pinPage(L[v] + L.speechBreak + L.pin);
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
  show(
    'pin',
    panel(
      '🔐',
      title,
      `<p aria-hidden="true">${'● '.repeat(flow.pin.length)}${'○ '.repeat(3 - flow.pin.length)}</p><div class="pinGrid">${grid}</div>${btn('pinUndo', L.undo)}`,
    ),
    prompt || title,
  );
}
actions.pinUndo = () => {
  flow.pin = [];
  pinPage();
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
  state.sample = false;
  await navigate(state.intent);
  speak(name + L.speechBreak + state.prompt);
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
  speak(L.rateSaved);
};
async function logout() {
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
      panel('🌅', L.morning, `<p>${L.ownMorning}</p>${btn('checkin', L.check, '✓', 'primary')}`),
      L.ownMorning,
    );
};
actions.checkin = async () => {
  await api('checkin', 'POST', { asOf: today() });
  chime();
  showChecked();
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
  speak(L[status]);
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
    settings: settingsView,
    delete: actions.deleteAsk,
    morning: () => state.other('morning'),
    checked: showChecked,
    follow: () => actions.follow(state.followId),
  };
  return views[name]?.();
};
