import test from 'node:test';
import assert from 'node:assert/strict';
import { createIdleLogout } from '../shared/idle-session.js';

test('shared phone idle logout resets on activity and fires after 60 seconds', () => {
  const timers = {
    next: 0,
    callbacks: new Map(),
    setTimeout(callback, delay) {
      assert.equal(delay, 60_000);
      const id = ++this.next;
      this.callbacks.set(id, callback);
      return id;
    },
    clearTimeout(id) { this.callbacks.delete(id); },
  };
  let logouts = 0;
  const idle = createIdleLogout(() => logouts++, 60_000, timers);
  idle.reset();
  idle.reset();
  assert.equal(timers.callbacks.size, 1);
  [...timers.callbacks.values()][0]();
  assert.equal(logouts, 1);
  idle.reset();
  idle.cancel();
  assert.equal(timers.callbacks.size, 0);
  assert.equal(logouts, 1);
});
