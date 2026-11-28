import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STALE_NOTE_AFTER_MS, StaleNotes } from '../../src/main/lib/stale-notes';

function harness(stale = () => true) {
  const notes: string[] = [];
  const s = new StaleNotes((_id, line) => void notes.push(line), stale);
  return { s, notes };
}

describe('StaleNotes', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says nothing for a stale spell shorter than the delay, recovery included', () => {
    const { s, notes } = harness();
    s.stale('whatsapp', 'whatsapp stale: count timeout');
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS - 1);
    s.recovered('whatsapp', 'whatsapp recovered');
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS);
    expect(notes).toEqual([]);
  });

  it('notes a lasting stale once, then its recovery', () => {
    const { s, notes } = harness();
    s.stale('whatsapp', 'whatsapp stale: count timeout');
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS);
    s.stale('whatsapp', 'whatsapp stale: count timeout');
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS);
    s.recovered('whatsapp', 'whatsapp recovered');
    expect(notes).toEqual(['whatsapp stale: count timeout', 'whatsapp recovered']);
  });

  it('drops the line when the view is gone or the count came back by the deadline', () => {
    const { s, notes } = harness(() => false);
    s.stale('whatsapp', 'whatsapp stale: count timeout');
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS);
    s.recovered('whatsapp', 'whatsapp recovered');
    expect(notes).toEqual([]);
  });

  it('clears its timers on dispose', () => {
    const { s, notes } = harness();
    s.stale('whatsapp', 'whatsapp stale: count timeout');
    s.dispose();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(STALE_NOTE_AFTER_MS);
    expect(notes).toEqual([]);
  });
});
