export function shouldAutoListen(screen, silentRefresh = false) {
  return !silentRefresh && screen !== 'welcome';
}
