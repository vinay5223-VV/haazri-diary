import { languages, selectLanguage } from './i18n.js';

let language = 'en';
try {
  const saved = localStorage.getItem('haazri-language');
  language = saved === 'hi' ? 'hi' : 'en';
} catch {}
selectLanguage(language);
let L = languages[language];
const app = document.querySelector('#adminApp');
const tools = document.querySelector('#adminTools');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const button = (label, action, id = '') => `<button type="button" data-admin-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
async function call(path, method = 'GET', data) {
  const response = await fetch('/api/admin/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'server');
  return result;
}
function login(error = '') {
  tools.innerHTML = `<button type="button" data-language="toggle">${language === 'hi' ? 'हिं | EN' : 'हिं | EN'}</button>`;
  app.innerHTML = `<section class="panel"><span class="face" aria-hidden="true">🔐</span><h1>${esc(L.adminTitle)}</h1><p>${esc(L.adminDescription)}</p><form id="adminLogin"><label for="passphrase">${esc(L.adminPassphrase)}</label><input id="passphrase" name="passphrase" type="password" required autocomplete="current-password" /><button class="primary" type="submit">${esc(L.adminLogin)}</button><p class="note" role="status">${esc(error)}</p></form></section>`;
  app.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const passphrase = new FormData(event.currentTarget).get('passphrase');
    try {
      await call('login', 'POST', { passphrase });
      await load();
    } catch (err) {
      login(err.message === 'adminRate' ? L.adminRate : L.adminWrong);
    }
  });
}
async function load() {
  try {
    const data = await call('summary');
    render(data);
  } catch {
    login(L.adminSignin);
  }
}
function render({ worksites, accounts }) {
  tools.innerHTML = `<button type="button" data-language="toggle">${L.toggle}</button>${button(L.adminLogout, 'logout')}`;
  app.innerHTML = `<h1>${esc(L.adminTitle)}</h1><p>${esc(L.adminPrivacy)}</p><label for="adminSearch">${esc(L.adminSearch)}</label><input id="adminSearch" type="search" autocomplete="off" /><div class="adminSites">${worksites.map((site) => {
    const rows = accounts.filter((account) => account.worksite_id === site.id);
    return `<section class="panel adminSite"><h2>${esc(site.icon)} ${esc(L[site.icon] || site.label)} · ${esc(site.accountCount)} ${esc(L.adminAccounts)}</h2>${rows.length ? `<div class="adminRows">${rows.map((account) => `<article class="card"><h3>${esc(L[account.symbol] || account.symbol)}</h3><p>${esc(account.locked ? L.adminLocked : L.adminUnlocked)}</p><p>${esc(L.adminLastActive)}: ${esc(account.last_active_day || L.adminNever)}</p><p>${esc(L.adminEntries)}: <strong>${esc(account.entriesCount)} / 500</strong></p>${account.deleteRequested ? `<p>${esc(L.adminDeletePending)}</p>` : ''}<div class="actions">${account.locked ? button(L.adminUnlock, 'unlock', account.id) : ''}${button(L.adminResetPictures, 'reset', account.id)}${account.deleteRequested ? button(L.adminDelete, 'delete', account.id) : ''}</div></article>`).join('')}</div>` : `<p>${esc(L.adminEmpty)}</p>`}</section>`;
  }).join('')}</div>`;
}
app.addEventListener('input', (event) => {
  if (event.target.id !== 'adminSearch') return;
  const query = event.target.value.trim().toLocaleLowerCase();
  app.querySelectorAll('.adminRows .card').forEach((card) => {
    card.hidden = query && !card.querySelector('h3')?.textContent.toLocaleLowerCase().includes(query);
  });
});
document.addEventListener('click', async (event) => {
  const languageButton = event.target.closest('[data-language]');
  if (languageButton) {
    language = language === 'hi' ? 'en' : 'hi';
    try { localStorage.setItem('haazri-language', language); } catch {}
    selectLanguage(language);
    L = languages[language];
    document.documentElement.lang = language;
    if (await call('summary').then(() => true).catch(() => false)) await load();
    else login();
    return;
  }
  const actionButton = event.target.closest('[data-admin-action]');
  if (!actionButton) return;
  const action = actionButton.dataset.adminAction;
  const id = encodeURIComponent(actionButton.dataset.id);
  try {
    if (action === 'logout') {
      await call('logout', 'POST', {});
      login();
    } else {
      const confirmText = action === 'unlock' ? L.adminConfirmUnlock : action === 'reset' ? L.adminConfirmReset : L.adminConfirmDelete;
      if (!window.confirm(confirmText)) return;
      const method = action === 'delete' ? 'DELETE' : 'POST';
      const path = action === 'unlock' ? `accounts/${id}/unlock` : action === 'reset' ? `accounts/${id}/reset-pictures` : `accounts/${id}`;
      await call(path, method, {});
      await load();
    }
  } catch {
    await load();
  }
});
document.documentElement.lang = language;
load();
