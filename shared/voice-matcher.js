import { normalizeSpeech } from './picture-matcher.js';

const hasPhrase = (text, phrase) => (` ${text} `).includes(` ${normalizeSpeech(phrase)} `);
const yesPhrases = ['haan', 'ha', 'हाँ', 'हां', 'likh lo', 'likh le', 'sahi hai', 'theek hai', 'yes'];
const noPhrases = ['nahi', 'nahin', 'नहीं', 'नही', 'galat', 'badlo', 'badal do', 'no'];

export function matchConfirmation(transcript) {
  const text = normalizeSpeech(transcript);
  if (!text) return 'empty';
  const yes = yesPhrases.some((phrase) => hasPhrase(text, phrase));
  const no = noPhrases.some((phrase) => hasPhrase(text, phrase));
  if (yes && no) return 'ambiguous';
  if (yes) return 'yes';
  if (no) return 'no';
  return 'ambiguous';
}

export function matchMorningIntent(transcript) {
  const text = normalizeSpeech(transcript);
  if (!text) return 'empty';
  const checkin = ['main aa gaya', 'main aa gayi', 'haazri', 'hazri', 'aa gaya', 'aa gayi', 'check in']
    .some((phrase) => hasPhrase(text, phrase));
  const holiday = ['chhutti', 'chutti', 'holiday', 'aaj kaam nahi', 'aaj kaam nahin', 'leave']
    .some((phrase) => hasPhrase(text, phrase));
  if (checkin && holiday) return 'ambiguous';
  if (checkin) return 'checkin';
  if (holiday) return 'holiday';
  return 'ambiguous';
}

export function matchHomeIntent(transcript) {
  const text = normalizeSpeech(transcript);
  const intents = [
    ['morning', ['haazri', 'hazri', 'morning', 'सुबह']],
    ['evening', ['aaj ka kaam', 'aaj kaam', 'kaam', 'work', 'evening']],
    ['diary', ['diary', 'meri diary', 'my diary']],
    ['complaints', ['shikayat', 'शिकायत', 'complaint']],
  ].filter(([, phrases]) => phrases.some((phrase) => hasPhrase(text, phrase)));
  return intents.length === 1 ? intents[0][0] : null;
}
