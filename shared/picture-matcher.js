const aliases = {
  '🐘': ['हाथी', 'haathi', 'hathi', 'elephant'],
  '🐟': ['मछली', 'machhli', 'machli', 'fish'],
  '🦚': ['मोर', 'mor', 'peacock'],
  '🐄': ['गाय', 'gaay', 'gai', 'cow'],
  '🌻': ['सूरजमुखी', 'surajmukhi', 'sunflower'],
  '🌳': ['बाग़', 'बाग', 'baag', 'bagh', 'orchard', 'garden'],
  '🌙': ['चाँद', 'चांद', 'chaand', 'chand', 'moon'],
  '☀️': ['सूरज', 'suraj', 'sun'],
  '🍋': ['नींबू', 'nimbu', 'lemon'],
  '🥭': ['आम', 'aam', 'mango'],
  '🪁': ['पतंग', 'patang', 'kite'],
  '🚲': ['साइकिल', 'saikil', 'cycle', 'bicycle'],
  '🪷': ['कमल', 'kamal', 'lotus'],
  '🥁': ['ढोल', 'dhol', 'drum'],
  '🦋': ['तितली', 'titli', 'butterfly'],
  '🐢': ['कछुआ', 'kachhua', 'tortoise', 'turtle'],
  '🐅': ['शेर', 'sher', 'tiger', 'बाघ', 'baagh', 'bagh'],
  '🐇': ['खरगोश', 'khargosh', 'rabbit', 'hare'],
  '🐪': ['ऊँट', 'oont', 'camel'],
  '🐎': ['घोड़ा', 'ghoda', 'horse'],
  '🌴': ['नारियल', 'nariyal', 'coconut', 'palm'],
  '🍎': ['सेब', 'seb', 'apple'],
  '🍇': ['अंगूर', 'angoor', 'grapes'],
  '🍌': ['केला', 'kela', 'banana'],
  '🥕': ['गाजर', 'gajar', 'carrot'],
  '🌽': ['मक्का', 'makka', 'corn', 'maize'],
  '🌼': ['फूल', 'phool', 'flower'],
  '🛶': ['नाव', 'naav', 'boat'],
  '⭐': ['तारा', 'taara', 'tara', 'star'],
  '🦜': ['तोता', 'tota', 'parrot'],
  '🌊': ['तालाब', 'talab', 'pond', 'water'],
  '🛤️': ['सड़क', 'sadak', 'road'],
  '🌾': ['खेत', 'khet', 'field', 'farm'],
};

export function normalizeSpeech(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/(?<=\p{Script=Latin})\p{M}+/gu, '')
    .normalize('NFC')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function editDistance(left, right) {
  const a = [...left],
    b = [...right];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function scoreName(speech, name) {
  const normalizedName = normalizeSpeech(name);
  if (!normalizedName) return 0;
  if (speech === normalizedName || (` ${speech} `).includes(` ${normalizedName} `)) return 1;
  const joined = speech.replace(/\s/g, '');
  const joinedName = normalizedName.replace(/\s/g, '');
  const tokens = speech.split(' ');
  const samples = [speech, joined, ...tokens];
  return Math.max(
    ...samples.map((sample) => {
      if (!sample) return 0;
      const length = Math.max([...sample].length, [...joinedName].length);
      if (length < 3) return 0;
      return 1 - editDistance(sample, joinedName) / length;
    }),
  );
}

export function pictureNames(value) {
  return aliases[value] || [];
}

export function matchPictureSpeech(transcript, candidates, { threshold = 0.74, margin = 0.13 } = {}) {
  const speech = normalizeSpeech(transcript);
  if (speech.length < 2 || !Array.isArray(candidates) || !candidates.length)
    return { status: 'weak' };
  const ranked = candidates
    .map((candidate) => ({
      candidate,
      score: Math.max(...(candidate.names || []).map((name) => scoreName(speech, name)), 0),
    }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (best.score < threshold) return { status: 'weak' };
  if (second && best.score - second.score < margin) return { status: 'ambiguous' };
  return { status: 'match', value: best.candidate.value, label: best.candidate.label, score: best.score };
}

export function matchYesNo(transcript) {
  const value = normalizeSpeech(transcript);
  const yes = ['yes', 'haan', 'ha', 'हाँ', 'हां', 'जी', 'bilkul'];
  const no = ['no', 'nahi', 'nahin', 'नहीं', 'नही', 'ना'];
  const yesMatch = yes.some((word) => scoreName(value, word) >= 0.78);
  const noMatch = no.some((word) => scoreName(value, word) >= 0.78);
  if (yesMatch === noMatch) return null;
  return yesMatch ? 'yes' : 'no';
}
