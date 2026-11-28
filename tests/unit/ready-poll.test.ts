import { describe, expect, it, vi } from 'vitest';
import {
  READY_POLL_MAX_ATTEMPTS,
  startReadyPoll,
  visiblyPresent,
} from '../../src/preload/recipes/ready';
import type { Recipe } from '../../src/preload/recipes/types';

function fakeTimers() {
  const ticks: (() => void)[] = [];
  const setIntervalFn = ((fn: () => void) => {
    ticks.push(fn);
    return ticks.length as unknown as ReturnType<typeof setInterval>;
  }) as typeof setInterval;
  const cleared: unknown[] = [];
  const clearIntervalFn = ((id: unknown) => {
    cleared.push(id);
  }) as typeof clearInterval;
  return { ticks, cleared, setIntervalFn, clearIntervalFn };
}

const base: Recipe = {
  id: 'messenger',
  intervalMs: 2000,
  count: () => ({ direct: 0, indirect: 0 }),
};

const doc = {} as Document;

describe('startReadyPoll', () => {
  it('reports once when ready flips true, then stops polling', () => {
    let ready = false;
    const recipe: Recipe = { ...base, ready: () => ready };
    const t = fakeTimers();
    const report = vi.fn();
    startReadyPoll(recipe, doc, report, t.setIntervalFn, t.clearIntervalFn);
    t.ticks[0]();
    expect(report).not.toHaveBeenCalled();
    ready = true;
    t.ticks[0]();
    expect(report).toHaveBeenCalledTimes(1);
    expect(t.cleared).toHaveLength(1);
  });

  it('treats a throwing ready() as not ready', () => {
    const recipe: Recipe = {
      ...base,
      ready: () => {
        throw new Error('boom');
      },
    };
    const t = fakeTimers();
    const report = vi.fn();
    startReadyPoll(recipe, doc, report, t.setIntervalFn, t.clearIntervalFn);
    t.ticks[0]();
    expect(report).not.toHaveBeenCalled();
    expect(t.cleared).toHaveLength(0);
  });

  it('reports once when it gives up, and never after a success', () => {
    const t = fakeTimers();
    const gaveUp = vi.fn();
    startReadyPoll(
      { ...base, ready: () => false },
      doc,
      vi.fn(),
      t.setIntervalFn,
      t.clearIntervalFn,
      gaveUp,
    );
    for (let i = 0; i < READY_POLL_MAX_ATTEMPTS + 10; i++) t.ticks[0]();
    expect(gaveUp).toHaveBeenCalledTimes(1);
    expect(t.cleared).toHaveLength(1);

    const ok = fakeTimers();
    const gaveUpOk = vi.fn();
    startReadyPoll(
      { ...base, ready: () => true },
      doc,
      vi.fn(),
      ok.setIntervalFn,
      ok.clearIntervalFn,
      gaveUpOk,
    );
    for (let i = 0; i < READY_POLL_MAX_ATTEMPTS + 10; i++) ok.ticks[0]();
    expect(gaveUpOk).not.toHaveBeenCalled();
  });

  it('does nothing for recipes without ready()', () => {
    const t = fakeTimers();
    startReadyPoll(base, doc, vi.fn(), t.setIntervalFn, t.clearIntervalFn);
    expect(t.ticks).toHaveLength(0);
  });

  it('stops polling after the attempt cap when never ready', () => {
    const recipe: Recipe = { ...base, ready: () => false };
    const t = fakeTimers();
    const report = vi.fn();
    startReadyPoll(recipe, doc, report, t.setIntervalFn, t.clearIntervalFn);
    for (let i = 0; i < READY_POLL_MAX_ATTEMPTS - 1; i++) t.ticks[0]();
    expect(t.cleared).toHaveLength(0);
    t.ticks[0]();
    expect(report).not.toHaveBeenCalled();
    expect(t.cleared).toHaveLength(1); // gave up and cleared the interval
  });

  // Zalo mounts its UI after the 10s cover on a cold launch: a poll that gave
  // up there never sent service:ready, so its banners never cleared on a zero
  it('still reports a ready() that matches after the cover, checking once a second', () => {
    let calls = 0;
    let ready = false;
    const recipe: Recipe = {
      ...base,
      ready: () => {
        calls++;
        return ready;
      },
    };
    const t = fakeTimers();
    const report = vi.fn();
    startReadyPoll(recipe, doc, report, t.setIntervalFn, t.clearIntervalFn);
    for (let i = 0; i < 80; i++) t.ticks[0](); // 20s
    const atTwenty = calls;
    for (let i = 0; i < 40; i++) t.ticks[0](); // 10s more
    expect(calls - atTwenty).toBe(10);
    ready = true;
    for (let i = 0; i < 4; i++) t.ticks[0]();
    expect(report).toHaveBeenCalledTimes(1);
    expect(t.cleared).toHaveLength(1);
  });
});

describe('visiblyPresent', () => {
  const rect = { x: 10, y: 10, width: 100, height: 20 };
  function el(containsHit: boolean): Element {
    return {
      getBoundingClientRect: () => rect,
      contains: () => containsHit,
    } as unknown as Element;
  }
  function docWithHit(hit: unknown): Document {
    return { elementFromPoint: () => hit } as unknown as Document;
  }
  const foreign = { contains: () => false } as unknown as Element;

  it('rejects a missing element', () => {
    expect(visiblyPresent(docWithHit(null), null)).toBe(false);
  });

  it('rejects an element covered by something else (boot splash)', () => {
    expect(visiblyPresent(docWithHit(foreign), el(false))).toBe(false);
  });

  it('accepts an element whose descendant is the topmost hit', () => {
    expect(visiblyPresent(docWithHit(foreign), el(true))).toBe(true);
  });

  it('trusts presence when hit-testing yields nothing (no layout engine)', () => {
    expect(visiblyPresent(docWithHit(null), el(false))).toBe(true);
  });

  it('trusts presence when hit-testing is unavailable', () => {
    const doc = {} as unknown as Document;
    expect(visiblyPresent(doc, el(false))).toBe(true);
  });
});
