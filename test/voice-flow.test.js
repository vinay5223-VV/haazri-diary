import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutoListen } from '../shared/voice-flow.js';

test('welcome screen does not start passive recognition', () => {
  assert.equal(shouldAutoListen('welcome'), false);
  assert.equal(shouldAutoListen('morning'), true);
});

test('language-only refresh never starts recognition', () => {
  assert.equal(shouldAutoListen('morning', true), false);
  assert.equal(shouldAutoListen('welcome', true), false);
});
