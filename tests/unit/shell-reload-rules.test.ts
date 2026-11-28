import { describe, expect, it } from 'vitest';
import {
  SHELL_RELOAD_MAX,
  SHELL_RELOAD_WINDOW_MS,
  shellCrashStep,
} from '../../src/main/lib/shell-reload-rules';

describe('shellCrashStep', () => {
  it('reloads up to the cap inside the window, then stops', () => {
    let recent: number[] = [];
    const answers: boolean[] = [];
    for (let i = 0; i <= SHELL_RELOAD_MAX; i++) {
      const step = shellCrashStep(recent, 1_000 * i);
      recent = step.recent;
      answers.push(step.reload);
    }
    expect(answers).toEqual([...Array(SHELL_RELOAD_MAX).fill(true), false]);
  });

  it('forgets crashes older than the window', () => {
    const old = Array.from({ length: SHELL_RELOAD_MAX }, (_, i) => i);
    const step = shellCrashStep(old, SHELL_RELOAD_MAX + SHELL_RELOAD_WINDOW_MS);
    expect(step).toEqual({ recent: [SHELL_RELOAD_MAX + SHELL_RELOAD_WINDOW_MS], reload: true });
  });
});
