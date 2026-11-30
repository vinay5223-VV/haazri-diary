import { L, language } from './i18n.js';
import { actions, state, btn, app, api, notify, today, complaints } from './app.js';
import { recognize } from './speech.js';
let recording = null;
function halt() {
  if (recording?.state === 'recording') recording.stop();
}
window.addEventListener('pagehide', halt);
state.leavingScreen = () => {
  if (recording) {
    recording.discard = true;
    halt();
  }
};
state.shareButtons = (c) =>
  btn('share', L.share, '📤', '', c.id) + btn('print', L.print, '🖨️', '', c.id);
let draftTimer;
async function saveComplaintDraft(refresh = false) {
  const text = app.querySelector('#complaintText')?.value.trim();
  if (!text) return;
  await api('complaints/draft', 'POST', { text });
  const status = app.querySelector('#draftStatus');
  if (status) status.textContent = L.draftSaved;
  if (refresh) await complaints();
}
app.addEventListener('input', (event) => {
  if (event.target.id !== 'complaintText') return;
  clearTimeout(draftTimer);
  const status = app.querySelector('#draftStatus');
  if (status) status.textContent = L.savingDraft;
  draftTimer = setTimeout(() => saveComplaintDraft().catch(() => notify(L.server)), 500);
});
actions.saveComplaintDraft = () => saveComplaintDraft(true).catch(() => notify(L.server));
actions.clearComplaintDraft = async () => {
  const input = app.querySelector('#complaintText');
  if (input) input.value = '';
  clearTimeout(draftTimer);
  await api('complaints/draft', 'DELETE');
  await complaints();
};
actions.complaintMic = () => {
  const input = app.querySelector('#complaintText');
  if (!input) return;
  recognize((text) => {
    input.value = [input.value.trim(), text.trim()].filter(Boolean).join(' ');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, () => notify(L.noMic));
};
const bodyFor = (id) =>
  state.screen === 'follow' ? state.followBody : state.complaints.find((c) => c.id === +id).body;
actions.share = async (id) => {
  const text = bodyFor(id);
  if (navigator.share) {
    try {
      await navigator.share({ title: L.brand, text });
      notify(L.shareAsk);
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
  notify(L.shareAsk);
};
actions.print = (id) => {
  const area = document.createElement('article');
  area.id = 'printArea';
  area.hidden = true;
  area.textContent = L.brand + '\n\n' + bodyFor(id) + '\n\n' + L.rule;
  document.querySelector('#printArea')?.remove();
  document.body.append(area);
  window.print();
  area.remove();
};
state.addCloud = async () => {
  const anchor = app.querySelector('#cloud');
  if (!anchor) return;
  const status = await api('services');
  if (!anchor.isConnected) return;
  anchor.innerHTML =
    '<summary>' +
    L.extra +
    '</summary><p class="small">' +
    L.cloudNotice +
    '</p><div class="actions">' +
    (status.stt
      ? btn('cloudMic', L.cloudMic, '🎙️')
      : '<span class="small">' + L.sttOff + '</span>') +
    (status.llm
      ? btn('cloudText', L.cloudText, '✎')
      : '<span class="small">' + L.llmOff + '</span>') +
    '</div>';
};
actions.cloudText = async () => {
  const text = app.querySelector('#words').value.trim();
  if (!text) {
    app.querySelector('#words').focus();
    notify(L.typed);
    return;
  }
  const result = await api('extract', 'POST', { text, asOf: today() });
  if (!result.available) {
    notify(L.fallback);
    return state.parseText(text);
  }
  state.applyEntry(result.entry, text);
};
actions.cloudMic = async () => {
  if (recording) {
    halt();
    return;
  }
  const screen = app.querySelector('#cloud');
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    notify(L.noMic);
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!screen.isConnected) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const mime = ['audio/webm', 'audio/ogg'].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mime) throw new Error('format');
    const rec = new MediaRecorder(stream, { mimeType: mime }),
      chunks = [];
    recording = rec;
    const control = app.querySelector('[data-act="cloudMic"]');
    control.textContent = L.stop;
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const timer = setTimeout(() => {
      if (rec.state === 'recording') rec.stop();
    }, 18000);
    rec.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      recording = null;
      control.textContent = L.cloudMic;
      if (rec.discard || !screen.isConnected) return;
      try {
        const resp = await fetch('/api/stt', {
          method: 'POST',
          headers: { 'Content-Type': mime, 'X-Diary-Language': language },
          body: new Blob(chunks, { type: mime }),
        });
        const result = await resp.json();
        if (!screen.isConnected) return;
        if (result.available) await state.parseText(result.text);
        else {
          actions.picture();
          notify(L.fallback);
        }
      } catch {
        if (screen.isConnected) {
          actions.picture();
          notify(L.fallback);
        }
      }
    };
    rec.start();
    notify(L.listening);
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    recording = null;
    notify(L.noMic);
  }
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
