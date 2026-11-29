import test from 'node:test';
import assert from 'node:assert/strict';
import { transcribe, missingKey } from '../src/services/stt.js';
import { refine } from '../src/services/extract.js';

test('optional services stay local without keys', async () => {
  delete process.env.SARVAM_API_KEY;
  delete process.env.LLM_API_KEY;
  assert.deepEqual(await transcribe(), missingKey);
  assert.deepEqual(await refine('आधा दिन', '2026-11-29'), missingKey);
});
test('validated refinement fills only missing fields', async (t) => {
  process.env.LLM_API_KEY = 'test';
  process.env.LLM_MODEL = 'test-model';
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ choices: [{ message: { content: '{"dayFraction":1,"payStatus":"paid"}' } }] }),
  );
  const { entry } = await refine('आधा दिन', '2026-11-29');
  assert.equal(entry.dayFraction, 0.5);
  assert.equal(entry.payStatus, 'paid');
  assert.deepEqual(entry.missing, []);
});
test('cloud audio adapter posts in-memory Hindi multipart data', async (t) => {
  process.env.SARVAM_API_KEY = 'test';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(new URL(url).hostname, 'api.sarvam.ai');
    assert.equal(opts.body.get('language_code'), 'hi-IN');
    assert.equal(opts.body.get('file').size, 4);
    return Response.json({ transcript: 'आधा दिन' });
  });
  assert.equal((await transcribe(Buffer.alloc(4), 'audio/webm')).text, 'आधा दिन');
});

test('cloud audio adapter follows English selection', async (t) => {
  process.env.SARVAM_API_KEY = 'test';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.body.get('language_code'), 'en-IN');
    return Response.json({ transcript: 'half day' });
  });
  assert.equal((await transcribe(Buffer.alloc(4), 'audio/webm', 'en')).text, 'half day');
});
