import type { ServiceMeta } from '../../shared/types';

export const WAKE_TIMEOUT_MS = 10_000;

/** Everything that can end a wake (reveal the service). */
export type WakeEnd =
  | 'recipe-ready'
  | 'load-finished'
  | 'timeout'
  | 'crashed'
  | 'load-failed'
  | 'destroyed';

/** load-finished only reveals services without a recipe ready() check
 *  (their chat renders after load); every other end event always
 *  reveals — the cover must never outlive its view or trap a Retry. */
export function endsWake(event: WakeEnd, meta: ServiceMeta): boolean {
  if (event === 'load-finished') return !meta.waitForReady;
  return true;
}

/** What a wake that ran out its timeout left behind. `url` is the view's
 *  committed URL: '' while no response has arrived, null with no view.
 *  A load with nothing committed never fails on its own and nothing else
 *  retries it, so it is treated as a failed load (WhatsApp at boot,
 *  2026-11-27); one that committed is only slow, and is left to finish. */
export function wakeTimeoutOutcome(
  loadingMainFrame: boolean,
  url: string | null,
): 'stalled' | 'slow' | null {
  if (!loadingMainFrame) return null;
  return url === '' ? 'stalled' : 'slow';
}

/** How far a pending main-frame load got: 'not sent' never reached the
 *  network (held before it — a service worker, or the request never left),
 *  'failed' carries Chromium's own net error name. */
export type RequestStage = 'not sent' | 'sent' | 'response' | `failed ${string}`;

/** The detail of a stall's failed-load line: where the load stopped, so the
 *  next report says which layer hung (WhatsApp at boot, 2026-11-27). */
export function stallDetail(s: {
  request: RequestStage;
  serviceWorker: boolean;
  online: boolean;
}): string {
  return `nothing loaded in 10s (request: ${s.request}; service worker: ${s.serviceWorker ? 'running' : 'none'}; online: ${s.online ? 'yes' : 'no'})`;
}
