export const SHELL_RELOAD_MAX = 3;
export const SHELL_RELOAD_WINDOW_MS = 60_000;

/** A dead shell renderer is reloaded — nothing else brings the rail, Home or
 *  Settings back short of a restart — unless it has already died
 *  SHELL_RELOAD_MAX times inside SHELL_RELOAD_WINDOW_MS: a renderer that
 *  crashes on load would otherwise reload forever. */
export function shellCrashStep(
  recent: number[],
  now: number,
): { recent: number[]; reload: boolean } {
  const kept = [...recent.filter((t) => now - t < SHELL_RELOAD_WINDOW_MS), now];
  return { recent: kept, reload: kept.length <= SHELL_RELOAD_MAX };
}
