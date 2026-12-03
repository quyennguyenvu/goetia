import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  type Block,
  blockItemLabel,
  blockSettingsUrl,
  type MediaAccess,
  mediaAccessLine,
  parseMacMedia,
  sameMarks,
  type TrayMarks,
  trayIconFile,
  trayMarks,
  trayWarningLine,
} from '../../src/main/lib/tray-marks';

const TRAY_DIR = fileURLToPath(new URL('../../resources/tray', import.meta.url));
const base = {
  latest: null,
  bannersBlocked: false,
  microphone: 'granted',
  camera: 'granted',
} as const;

describe('trayMarks', () => {
  it('is clean by default', () => {
    expect(trayMarks(base)).toEqual({ latest: null, warnings: [] });
  });

  it('carries the pending release', () => {
    expect(trayMarks({ ...base, latest: '1.2.3' }).latest).toBe('1.2.3');
  });

  it.each<[MediaAccess, number]>([
    ['not-determined', 0],
    ['unknown', 0],
    ['granted', 0],
    ['denied', 1],
    ['restricted', 1],
  ])('microphone %s gives %i warnings', (microphone, n) => {
    expect(trayMarks({ ...base, microphone }).warnings).toHaveLength(n);
  });

  it('names every block', () => {
    const m = trayMarks({ ...base, bannersBlocked: true, microphone: 'denied', camera: 'denied' });
    expect(m.warnings).toEqual(['notifications', 'microphone', 'camera']);
  });
});

describe('trayIconFile', () => {
  const marks: TrayMarks[] = [
    { latest: null, warnings: [] },
    { latest: '1.0.0', warnings: [] },
    { latest: null, warnings: ['camera'] },
    { latest: '1.0.0', warnings: ['camera'] },
  ];

  it.each(marks)('has a built file for %o on both platforms', (m) => {
    for (const platform of ['darwin', 'win32'] as const) {
      expect(existsSync(join(TRAY_DIR, trayIconFile(m, platform)))).toBe(true);
    }
    expect(existsSync(join(TRAY_DIR, trayIconFile(m, 'darwin').replace('.png', '@2x.png')))).toBe(
      true,
    );
  });

  it('keeps the template suffix on macOS', () => {
    expect(trayIconFile(marks[3], 'darwin')).toBe('trayDotWarnTemplate.png');
    expect(trayIconFile(marks[0], 'win32')).toBe('tray-win.png');
  });
});

describe('block settings item', () => {
  const blocks: Block[] = ['notifications', 'microphone', 'camera'];

  it('is labelled like Agares', () => {
    expect(blockItemLabel('microphone')).toBe('Open Microphone Settings…');
  });

  it.each(blocks)('%s opens a fixed OS settings link, never a web or file one', (b) => {
    expect(blockSettingsUrl(b, 'darwin')).toMatch(/^x-apple\.systempreferences:com\.apple\./);
    expect(blockSettingsUrl(b, 'win32')).toMatch(/^ms-settings:[a-z-]+$/);
    expect(blockSettingsUrl(b, 'linux')).toBeNull();
  });
});

describe('sameMarks', () => {
  it('compares by value', () => {
    expect(sameMarks(trayMarks(base), trayMarks(base))).toBe(true);
    expect(sameMarks(trayMarks(base), trayMarks({ ...base, camera: 'denied' }))).toBe(false);
    // a newer release replacing the pending one must relabel the menu
    expect(
      sameMarks(trayMarks({ ...base, latest: '1.0.0' }), trayMarks({ ...base, latest: '1.1.0' })),
    ).toBe(false);
  });
});

describe('mediaAccessLine', () => {
  const granted = { microphone: 'granted', camera: 'granted' } as const;

  it('stays quiet at launch when both are granted', () => {
    expect(mediaAccessLine(null, granted)).toBeNull();
  });

  it('notes a launch that is not fully granted, never-asked included', () => {
    expect(mediaAccessLine(null, { ...granted, camera: 'not-determined' })).toBe(
      'media access: microphone granted, camera not-determined',
    );
  });

  it('notes every change after launch, a grant included', () => {
    expect(mediaAccessLine(granted, granted)).toBeNull();
    expect(mediaAccessLine({ ...granted, microphone: 'denied' }, granted)).toBe(
      'media access: microphone granted, camera granted',
    );
  });
});

describe('trayWarningLine', () => {
  const clean = trayMarks(base);
  const blocked = trayMarks({ ...base, microphone: 'denied' });

  it('notes the sign going on and off, and nothing else', () => {
    expect(trayWarningLine(clean, blocked)).toBe('tray warning: microphone blocked');
    expect(trayWarningLine(blocked, clean)).toBe('tray warning cleared');
    expect(trayWarningLine(clean, trayMarks({ ...base, latest: '1.0.0' }))).toBeNull();
  });
});

describe('parseMacMedia', () => {
  it('maps AVAuthorizationStatus digits', () => {
    expect(parseMacMedia('2 0\n')).toEqual({ microphone: 'denied', camera: 'not-determined' });
    expect(parseMacMedia('3 1')).toEqual({ microphone: 'granted', camera: 'restricted' });
  });

  it('refuses anything else', () => {
    for (const out of ['', '3', '4 0', '3 3 3', 'execution error']) {
      expect(parseMacMedia(out)).toBeNull();
    }
  });
});
