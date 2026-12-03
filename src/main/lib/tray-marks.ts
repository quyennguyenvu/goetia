/** How often main re-reads microphone and camera access. */
export const MEDIA_POLL_MS = 60_000;

/** A stuck child must not hold the next read back. */
export const MEDIA_READ_TIMEOUT_MS = 5_000;

/** JXA for `osascript`: AVCaptureDevice's status for audio (`soun`) and video
 *  (`vide`), printed as two digits. */
export const MAC_MEDIA_SCRIPT =
  "ObjC.import('AVFoundation'); const D = $.NSClassFromString('AVCaptureDevice'); " +
  "[D.authorizationStatusForMediaType('soun'), D.authorizationStatusForMediaType('vide')].join(' ')";

// AVAuthorizationStatus, in enum order
const AV_STATUS: MediaAccess[] = ['not-determined', 'restricted', 'denied', 'granted'];

/** MAC_MEDIA_SCRIPT's output, or null for anything else. */
export function parseMacMedia(out: string): MediaAccessState | null {
  const m = /^([0-3]) ([0-3])$/.exec(out.trim());
  return m ? { microphone: AV_STATUS[Number(m[1])], camera: AV_STATUS[Number(m[2])] } : null;
}

/** systemPreferences.getMediaAccessStatus's answer. */
export type MediaAccess = 'not-determined' | 'granted' | 'denied' | 'restricted' | 'unknown';

export interface MediaAccessState {
  microphone: MediaAccess;
  camera: MediaAccess;
}

/** The Diagnostics line for microphone and camera access: on every change,
 *  and at launch (`prev` null) unless both are granted — a grant is no news. */
export function mediaAccessLine(
  prev: MediaAccessState | null,
  next: MediaAccessState,
): string | null {
  if (prev && prev.microphone === next.microphone && prev.camera === next.camera) return null;
  if (!prev && next.microphone === 'granted' && next.camera === 'granted') return null;
  return `media access: microphone ${next.microphone}, camera ${next.camera}`;
}

/** The Diagnostics line for the warning sign, or null when it did not move. */
export function trayWarningLine(prev: TrayMarks, next: TrayMarks): string | null {
  const was = prev.warnings.join(', ');
  const now = next.warnings.join(', ');
  if (was === now) return null;
  return now ? `tray warning: ${now} blocked` : 'tray warning cleared';
}

/** What the OS blocks; any one raises the warning sign. */
export type Block = 'notifications' | 'microphone' | 'camera';

export interface TrayMarks {
  /** the release waiting (`UpdateState.latest`, the gear dot's rule); non-null shows the dot */
  latest: string | null;
  warnings: Block[];
}

export interface TrayMarkInput {
  latest: string | null;
  bannersBlocked: boolean;
  microphone: MediaAccess;
  camera: MediaAccess;
}

// not-determined is "never asked", which a call will ask; only a refusal is news
const blocked = (a: MediaAccess) => a === 'denied' || a === 'restricted';

export function trayMarks(i: TrayMarkInput): TrayMarks {
  const warnings: Block[] = [];
  if (i.bannersBlocked) warnings.push('notifications');
  if (blocked(i.microphone)) warnings.push('microphone');
  if (blocked(i.camera)) warnings.push('camera');
  return { latest: i.latest, warnings };
}

export function sameMarks(a: TrayMarks, b: TrayMarks): boolean {
  return a.latest === b.latest && a.warnings.join('\n') === b.warnings.join('\n');
}

/** Files from `scripts/build-tray-icons.mjs`; macOS names must end in
 *  `Template` for Electron to tint them with the menu bar. */
export function trayIconFile(m: TrayMarks, platform: NodeJS.Platform): string {
  const dot = m.latest !== null;
  const warn = m.warnings.length > 0;
  if (platform === 'darwin') return `tray${dot ? 'Dot' : ''}${warn ? 'Warn' : ''}Template.png`;
  return `tray-win${dot ? '-dot' : ''}${warn ? '-warn' : ''}.png`;
}

const NAMES: Record<Block, string> = {
  notifications: 'Notification',
  microphone: 'Microphone',
  camera: 'Camera',
};

/** The tray menu item for a block, as Agares' `Open Accessibility Settings…`. */
export function blockItemLabel(b: Block): string {
  return `Open ${NAMES[b]} Settings…`;
}

// fixed per block and never built from input, which is why these OS links may
// skip isSafeExternalUrl's web-only rule (see CLAUDE.md, External links)
const SETTINGS_URLS: Partial<Record<NodeJS.Platform, Record<Block, string>>> = {
  darwin: {
    notifications: 'x-apple.systempreferences:com.apple.preference.notifications',
    microphone: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
    camera: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
  },
  win32: {
    notifications: 'ms-settings:notifications',
    microphone: 'ms-settings:privacy-microphone',
    camera: 'ms-settings:privacy-webcam',
  },
};

/** The OS settings pane that lifts a block; null where the OS has none. */
export function blockSettingsUrl(b: Block, platform: NodeJS.Platform): string | null {
  return SETTINGS_URLS[platform]?.[b] ?? null;
}
