export function createIdleLogout(onIdle, delay = 60_000, timers = globalThis) {
  let timer;
  return {
    reset() {
      timers.clearTimeout(timer);
      timer = timers.setTimeout(onIdle, delay);
    },
    cancel() {
      timers.clearTimeout(timer);
      timer = undefined;
    },
  };
}
