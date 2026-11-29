export function enabled(value) {
  return !!value && !/^your_/.test(value);
}
export const missingKey = { available: false, message: 'key not set' };
export async function transcribe(bytes, mime, language = 'hi') {
  const key = process.env.SARVAM_API_KEY;
  if (!enabled(key)) return missingKey;
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw new Error('empty audio');
  const form = new FormData();
  form.append(
    'file',
    new Blob([bytes], { type: mime }),
    'speech.' + (mime.includes('ogg') ? 'ogg' : 'webm'),
  );
  form.append('language_code', language === 'en' ? 'en-IN' : 'hi-IN');
  form.append('model', 'saaras:v4');
  form.append('mode', 'transcribe');
  const response = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': key },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('speech unavailable');
  const { transcript } = await response.json();
  if (typeof transcript !== 'string' || !transcript.trim()) throw new Error('empty transcript');
  return { available: true, text: transcript.slice(0, 2000) };
}
