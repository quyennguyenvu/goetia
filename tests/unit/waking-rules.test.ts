import { describe, expect, it } from 'vitest';
import {
  endsWake,
  stallDetail,
  type WakeEnd,
  wakeTimeoutOutcome,
} from '../../src/main/lib/waking-rules';
import type { ServiceMeta } from '../../src/shared/types';

function meta(waitForReady?: true): ServiceMeta {
  return {
    id: 'messenger',
    name: 'Messenger',
    url: 'https://example.test/',
    color: '#fff',
    waitForReady,
  };
}

describe('endsWake', () => {
  it('load-finished reveals only services without a ready() check', () => {
    expect(endsWake('load-finished', meta())).toBe(true);
    expect(endsWake('load-finished', meta(true))).toBe(false);
  });

  it('every other end event always reveals', () => {
    const events: WakeEnd[] = ['recipe-ready', 'timeout', 'crashed', 'load-failed', 'destroyed'];
    for (const e of events) {
      expect(endsWake(e, meta(true))).toBe(true);
      expect(endsWake(e, meta())).toBe(true);
    }
  });
});

describe('wakeTimeoutOutcome', () => {
  it('a load with nothing committed is stalled, a committed one is slow', () => {
    expect(wakeTimeoutOutcome(true, '')).toBe('stalled');
    expect(wakeTimeoutOutcome(true, 'https://web.whatsapp.com/')).toBe('slow');
  });

  it('a settled load or a gone view leaves nothing to do', () => {
    expect(wakeTimeoutOutcome(false, '')).toBeNull();
    expect(wakeTimeoutOutcome(false, 'https://web.whatsapp.com/')).toBeNull();
    expect(wakeTimeoutOutcome(false, null)).toBeNull();
  });
});

describe('stallDetail', () => {
  it('names where the load stopped, the service worker and the network', () => {
    expect(stallDetail({ request: 'not sent', serviceWorker: true, online: true })).toBe(
      'nothing loaded in 10s (request: not sent; service worker: running; online: yes)',
    );
    expect(
      stallDetail({ request: 'failed net::ERR_TIMED_OUT', serviceWorker: false, online: false }),
    ).toBe(
      'nothing loaded in 10s (request: failed net::ERR_TIMED_OUT; service worker: none; online: no)',
    );
  });
});
