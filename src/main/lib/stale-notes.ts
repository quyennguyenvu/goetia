import type { ServiceId } from '../../shared/types';

export const STALE_NOTE_AFTER_MS = 10_000;

/** A stale count earns a Diagnostics line only once it has lasted
 *  STALE_NOTE_AFTER_MS, and its recovery only after that line: a count that
 *  times out for one tick while a page boots is no fault (WhatsApp's
 *  `stale: count timeout` then `recovered` a second later, 2026-10/11). */
export class StaleNotes {
  private pending = new Map<ServiceId, ReturnType<typeof setTimeout>>();
  private noted = new Set<ServiceId>();

  constructor(
    private note: (id: ServiceId, line: string) => void,
    /** re-read when the delay runs out: still stale, and its view still alive */
    private stillStale: (id: ServiceId) => boolean,
  ) {}

  stale(id: ServiceId, line: string): void {
    if (this.pending.has(id) || this.noted.has(id)) return;
    this.pending.set(
      id,
      setTimeout(() => {
        this.pending.delete(id);
        if (!this.stillStale(id)) return;
        this.noted.add(id);
        this.note(id, line);
      }, STALE_NOTE_AFTER_MS),
    );
  }

  recovered(id: ServiceId, line: string): void {
    clearTimeout(this.pending.get(id));
    this.pending.delete(id);
    if (this.noted.delete(id)) this.note(id, line);
  }

  dispose(): void {
    for (const t of this.pending.values()) clearTimeout(t);
    this.pending.clear();
    this.noted.clear();
  }
}
