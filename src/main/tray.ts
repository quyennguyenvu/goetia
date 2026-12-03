import { join } from 'node:path';
import { app, Menu, shell, Tray } from 'electron';
import { openReleasePage } from './commands';
import { globalMuteMenuTemplate } from './global-mute-menu';
import type { AppContext } from './ipc-handlers';
import {
  blockItemLabel,
  blockSettingsUrl,
  sameMarks,
  type TrayMarks,
  trayIconFile,
  trayWarningLine,
} from './lib/tray-marks';

// out/main -> project root (dev/e2e) or asar root (packaged)
const RESOURCES = join(__dirname, '../../resources');

let quitting = false;

export function createTray(ctx: AppContext): {
  update(total: number, marks: TrayMarks): void;
  refresh(): void;
} {
  let total = 0;
  let marks: TrayMarks = { latest: null, warnings: [] };
  const tray = new Tray(join(RESOURCES, 'tray', trayIconFile(marks, process.platform)));
  tray.setToolTip('Goetia');

  const toggle = () => {
    if (ctx.win.isVisible()) ctx.win.hide();
    else {
      ctx.win.show();
      ctx.win.focus();
    }
    rebuild();
  };

  const rebuild = () => {
    const s = ctx.settings.get();
    // like Agares and Vassago: what needs the user goes first, each block as
    // the button to the OS settings pane that lifts it
    const notices: Electron.MenuItemConstructorOptions[] = [
      ...marks.warnings.flatMap((b) => {
        const url = blockSettingsUrl(b, process.platform);
        return url ? [{ label: blockItemLabel(b), click: () => void shell.openExternal(url) }] : [];
      }),
      ...(marks.warnings.length ? [{ type: 'separator' as const }] : []),
      ...(marks.latest
        ? [
            { label: `Version ${marks.latest} Available…`, click: () => openReleasePage(ctx) },
            { type: 'separator' as const },
          ]
        : []),
    ];
    tray.setContextMenu(
      Menu.buildFromTemplate([
        ...notices,
        { label: ctx.win.isVisible() ? 'Hide Goetia' : 'Show Goetia', click: toggle },
        // no accelerator here: the app menu owns the binding, and declaring
        // it twice risks the toggle firing twice for one keypress
        globalMuteMenuTemplate(ctx, {
          toggle: () => ctx.setGlobalMuted(!(ctx.settings.get().globalMuted || ctx.quietNow())),
          guarded: false,
        }),
        {
          label: 'Lock Goetia',
          enabled: s.appLock.enabled && ctx.lock.configured() && !ctx.lock.locked,
          // no accelerator here: the app menu owns the binding, and declaring
          // it twice risks the lock firing twice for one keypress
          click: () => {
            ctx.lock.lock();
            ctx.syncLocked();
          },
        },
        { type: 'separator' },
        {
          label: 'Quit Goetia',
          click: () => {
            quitting = true;
            app.quit();
          },
        },
      ]),
    );
  };

  tray.on('click', () => {
    if (process.platform === 'win32') toggle();
  });
  rebuild();

  ctx.win.on('close', (e) => {
    if (quitting) return; // real quit in progress; let it close
    if (ctx.settings.get().closeToTray) {
      e.preventDefault();
      ctx.win.hide();
      rebuild();
    } else {
      // close-to-tray off: the X button means quit, not hide — never leave a
      // destroyed-window process running with live timers/tray behind it
      quitting = true;
      app.quit();
    }
  });
  ctx.win.on('show', rebuild);
  ctx.win.on('hide', rebuild);
  app.on('before-quit', () => {
    quitting = true;
  });

  return {
    /** report-on-change: called on every broadcast, touches the OS only on a move */
    update(nextTotal: number, nextMarks: TrayMarks) {
      const moved = !sameMarks(marks, nextMarks);
      if (!moved && nextTotal === total) return;
      total = nextTotal;
      if (moved) {
        const line = trayWarningLine(marks, nextMarks);
        if (line) ctx.diag.note('app', line);
        marks = nextMarks;
        tray.setImage(join(RESOURCES, 'tray', trayIconFile(marks, process.platform)));
        rebuild();
      }
      tray.setToolTip(total > 0 ? `Goetia — ${total} unread` : 'Goetia');
    },
    /** the mute checkmark is baked in at build time — re-stamp it when mute
     *  moves from the bell, the app menu or the accelerator */
    refresh: rebuild,
  };
}
