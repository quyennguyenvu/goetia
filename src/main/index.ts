import { execFile } from 'node:child_process';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  app,
  BrowserWindow,
  dialog,
  Notification,
  nativeImage,
  nativeTheme,
  net,
  powerMonitor,
  safeStorage,
  session,
  shell,
  systemPreferences,
} from 'electron';
import { aggregateBadges, type BadgeSummary } from '../shared/badges';
import { SERVICES, serviceById } from '../shared/services';
import { resolveAccelerators } from '../shared/shortcuts';
import { revealLabel } from '../shared/toast';
import { wakeCaption } from '../shared/wake-caption';
import { applyLocked, openPin } from './activate';
import { applyBadges } from './badges';
import { BannerRegistry, BannerShelf } from './banners';
import { CallsSettingWatcher } from './calls-setting';
import { safeStorageCodec } from './codec';
import { runShellCommand } from './commands';
import { DownloadHistoryStore } from './download-history';
import { DownloadManager } from './downloads';
import { HibernationController } from './hibernation';
import { IdentityShare } from './identity-share';
import {
  type AppContext,
  applyDisabledChange,
  registerIpcHandlers,
  setServiceMuted,
} from './ipc-handlers';
import { ActivityLog } from './lib/activity-log';
import { DEAD_SWEEP_MS, isDeadBanner } from './lib/banner-clear-rules';
import { biometric, hasTouchId } from './lib/biometrics';
import { coalesce } from './lib/coalesce';
import { childGoneLine, Diagnostics, errorLine, withPage } from './lib/diagnostics';
import { viewBounds } from './lib/layout';
import { resolveIcons } from './lib/notification-icons';
import { audioMuted } from './lib/notification-rules';
import { anyOverlayOpen } from './lib/overlay-rules';
import { reminderSound } from './lib/pin-reminder-rules';
import { muteToggleResult, quietWindowFor } from './lib/quiet-hours-rules';
import { shellCrashStep } from './lib/shell-reload-rules';
import { resolveStartupSurface } from './lib/startup-surface';
import {
  MAC_MEDIA_SCRIPT,
  MEDIA_POLL_MS,
  MEDIA_READ_TIMEOUT_MS,
  type MediaAccessState,
  mediaAccessLine,
  parseMacMedia,
  trayMarks,
} from './lib/tray-marks';
import { chromeUserAgent } from './lib/ua';
import { stallDetail, wakeTimeoutOutcome } from './lib/waking-rules';
import { LoadingOverlay } from './loading-overlay';
import { LockController, LockStore } from './lock';
import { buildAppMenu } from './menu';
import { MuteTimerController } from './mute-timer';
import { ICON_DIR, NotificationRouter } from './notifications';
import { PasskeyAuthenticator } from './passkeys/authenticator';
import { electronPrompt, identitySharePrompt } from './passkeys/prompt';
import { PasskeyStore } from './passkeys/store';
import { announceReminders, PinReminderController } from './pin-reminders';
import { PinStore } from './pins';
import { QuietHoursController } from './quiet-hours';
import { RecentsStore } from './recents';
import { ResilienceManager } from './resilience';
import { SettingsStore } from './settings';
import { ShortcutRecorder } from './shortcut-recorder';
import { MainState } from './state';
import { SummonHotkey } from './summon-hotkey';
import { ToastLayer } from './toast-layer';
import { createTray } from './tray';
import { UpdateChecker } from './updates';
import { ServiceViewManager } from './views';
import { WakingTracker } from './waking';

app.setName('Goetia');
// e2e runs in an isolated throwaway profile, never the user's real sessions
const userDataArg = process.argv.find((a) => a.startsWith('--goetia-user-data='));
if (userDataArg) app.setPath('userData', userDataArg.slice('--goetia-user-data='.length));
const e2eUpdate = process.argv.includes('--goetia-e2e-update');
const e2eCallsOff = process.argv.includes('--goetia-e2e-calls-off');
// focus cannot be driven under Playwright; never consulted outside e2e
const e2eInFront = process.argv.includes('--goetia-e2e') && process.env.GOETIA_E2E_IN_FRONT === '1';
// one Goetia per profile: a second instance (the dev build beside the packaged
// app, a double launch) opens the same partition databases, which Chromium
// locks per process, and both break (2026-10-04). The refusal cannot wait for
// ready — Electron never emits it in an instance that lost the lock, even if
// a retry wins it (probed 2026-10-04) — so it quits here, once the line is
// out. A holder that is itself quitting answers the probe with SHUTDOWN and
// Chromium hands the lock over, which is what keeps a dev hot-restart alive.
if (!app.requestSingleInstanceLock()) {
  process.stderr.write('[app] another Goetia is already running on this profile; quitting\n', () =>
    app.quit(),
  );
}
// Calls diagnosis (GOETIA_DEBUG_CALLS, like debugCalls in views.ts): every
// window and webContents this process creates and what it loads. The blank
// "Goetia" window of 2026-10-04 came through none of the handlers that log,
// so this is what names the next one.
if (process.env.GOETIA_DEBUG_CALLS) {
  const say = (line: string): void => console.error(`[calls-debug] ${line}`);
  app.on('web-contents-created', (_e, wc) => {
    const tag = `webContents ${wc.id} (${wc.getType()})`;
    say(`${tag} created url="${wc.getURL()}"`);
    wc.on('did-start-navigation', ({ url, isMainFrame }) => {
      if (isMainFrame) say(`${tag} navigating "${url}"`);
    });
    wc.on('did-fail-load', (_ev, code, desc, url, isMainFrame) => {
      if (isMainFrame) say(`${tag} FAILED ${code} ${desc} "${url}"`);
    });
    wc.on('page-title-updated', (_ev, title) => say(`${tag} title "${title}"`));
    wc.on('devtools-opened', () => say(`${tag} devtools opened`));
    wc.on('destroyed', () => say(`${tag} destroyed`));
  });
  app.on('browser-window-created', (_e, win) => {
    const b = win.getBounds();
    say(
      `window ${win.id} created wc=${win.webContents.id} title="${win.getTitle()}" ${b.width}x${b.height}@${b.x},${b.y} visible=${win.isVisible()} parent=${win.getParentWindow()?.id ?? 'none'}`,
    );
    win.on('show', () => say(`window ${win.id} shown`));
    win.on('closed', () => say(`window ${win.id} closed`));
  });
}
// Windows toasts are dropped without an explicit AppUserModelID matching the installer's appId
if (process.platform === 'win32') app.setAppUserModelId('com.quyennguyenvu.goetia');
app.userAgentFallback = chromeUserAgent(app.userAgentFallback);
// uncapped, Chromium sizes every partition's HTTP cache from free disk: over 1 GB each, ten times
app.commandLine.appendSwitch('disk-cache-size', String(200 * 1024 * 1024));

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    // wide enough for Home's nine summoned tiles in one row beside the hero
    // column, with a side rail: 246 + 48 + 34 + 9×76 + 8×8 + 56 = 1132
    minWidth: 1140,
    minHeight: 600,
    title: 'Goetia',
    backgroundColor: '#0F1115',
    webPreferences: {
      preload: join(__dirname, '../preload/shell.cjs'),
      contextIsolation: true,
      sandbox: true,
    },
  });
  // the shell renderer never navigates and never opens windows: a drag-dropped
  // file or URL would otherwise replace the document while keeping the shell's
  // webContents id, and with it the reach of every SHELL_ONLY channel
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return win;
}

app
  .whenReady()
  .then(() => {
    // nothing below may run without the lock: every store here writes into the profile
    if (!app.hasSingleInstanceLock()) return;

    // dev runs the stock Electron binary — hand the dock our real icon
    // (the packaged app gets icon + name from its bundle)
    if (!app.isPackaged && process.platform === 'darwin') {
      app.dock?.setIcon(nativeImage.createFromPath(join(__dirname, '../../resources/icon.png')));
    }

    const settings = new SettingsStore(app.getPath('userData'));
    // the evidence ring behind Settings → Diagnostics; mirrored to the
    // console so a dev run reads as it always did
    const diagFile = join(app.getPath('userData'), 'diagnostics.json');
    const diag = new Diagnostics({
      now: Date.now,
      mirror: (line) => console.warn(line),
      // the previous session's ring, so a report after a restart still holds
      // the evidence from before it; restoreEntries treats the file as data
      load: () => (existsSync(diagFile) ? JSON.parse(readFileSync(diagFile, 'utf8')) : undefined),
      save: (entries) => writeFileSync(diagFile, JSON.stringify(entries)),
    });
    const startedAt = Date.now();
    // present from launch to a clean quit: found at boot, the last run
    // crashed, was force-quit or lost power, and its last lines are the ones
    // saved before that
    const runMarker = join(app.getPath('userData'), 'diagnostics.running');
    if (existsSync(runMarker)) diag.note('app', 'previous run did not quit cleanly');
    try {
      writeFileSync(runMarker, '');
    } catch {
      // without the marker the next boot just cannot tell; never a failed launch
    }
    diag.note('app', `started ${app.getVersion()}`);
    app.on('child-process-gone', (_e, d) => {
      const line = childGoneLine(d);
      if (line) diag.note('app', line);
    });
    // each distinct error once a run: one thrown from a timer would otherwise
    // rotate the whole ring. Listening changes nothing — Electron only warns
    // on a rejection, and the monitor leaves the exception's handling alone
    const errorsNoted = new Set<string>();
    const noteError = (kind: string, err: unknown): void => {
      const line = errorLine(kind, err);
      if (errorsNoted.has(line)) return;
      errorsNoted.add(line);
      diag.note('app', line);
    };
    process.on('unhandledRejection', (reason) => noteError('unhandled rejection', reason));
    process.on('uncaughtExceptionMonitor', (err) => {
      noteError('uncaught exception', err);
      diag.flush(); // the process may not live to the delayed save
    });
    // pins rest under the same keychain-backed key as the cookies and the
    // passkeys; with no keychain the store keeps today's plaintext and says so
    const pinCodec = safeStorage.isEncryptionAvailable() ? safeStorageCodec() : null;
    const pins = new PinStore(app.getPath('userData'), pinCodec);
    if (pins.isUnreadable()) {
      diag.note(
        'app',
        'pins.json is sealed but could not be decrypted; pins are read-only until a launch where the keychain opens (remove the file to start over)',
      );
    } else if (!pinCodec) {
      diag.note('app', 'pins stored unencrypted: the OS keychain is unavailable');
    }
    // the download history rests under the same key as the pins; a file this
    // launch cannot open is kept, and the pane's band says so
    const downloadHistory = new DownloadHistoryStore(app.getPath('userData'), pinCodec);
    if (downloadHistory.storage() === 'unreadable') {
      diag.note('downloads', 'history unreadable: sealed file, keychain would not open it');
    } else if (downloadHistory.storage() === 'plain') {
      diag.note('downloads', 'history stored unencrypted: the OS keychain is unavailable');
    }
    // ⌘K's Recent rests under the same key; an unreadable file is kept and
    // records nothing this launch, plaintext says so
    const recents = new RecentsStore(app.getPath('userData'), pinCodec);
    if (recents.storage() === 'unreadable') {
      diag.note(
        'recents',
        'unreadable: sealed file, keychain would not open it; nothing recorded this launch',
      );
    } else if (recents.storage() === 'plain') {
      diag.note('recents', 'stored unencrypted: the OS keychain is unavailable');
    }
    const passkeyStore = new PasskeyStore(app.getPath('userData'), safeStorageCodec());
    const lock = new LockController(new LockStore(app.getPath('userData'), safeStorageCodec()), {
      enabled: () => settings.get().appLock.enabled,
      touchIdEnabled: () => settings.get().appLock.touchId,
      hasTouchId,
      biometric,
      persist: (patch) => {
        const current = settings.get().appLock;
        // a partial guard merges into the record; spread over it, one group's
        // switch would drop the other three
        settings.update({
          appLock: { ...current, ...patch, guard: { ...current.guard, ...patch.guard } },
        });
      },
      now: Date.now,
      // the ring is evidence: who tried what at the lock, as methods and counts
      note: (line) => diag.note('lock', line),
    });
    const state = new MainState();
    const win = createWindow();
    // the reloaded shell redraws every surface from the broadcast its
    // did-finish-load sends, so Settings, Home and the lock come back as they were
    let shellCrashes: number[] = [];
    win.webContents.on('render-process-gone', (_e, d) => {
      const line = childGoneLine({ ...d, type: 'shell renderer' });
      if (!line) return;
      diag.note('app', line);
      const step = shellCrashStep(shellCrashes, Date.now());
      shellCrashes = step.recent;
      if (step.reload) win.webContents.reload();
      else
        diag.note(
          'app',
          `shell renderer gone ${step.recent.length} times in a minute; not reloading`,
        );
    });
    win.webContents.on('unresponsive', () => diag.note('app', 'shell unresponsive'));
    win.webContents.on('responsive', () => diag.note('app', 'shell responsive again'));
    // the Dock click: reopen the shell when it is away, never steal focus from
    // a visible one — and only ever the shell. getAllWindows() lists the newest
    // window first, and after a call that is the hidden inert guest: showing
    // [0] put a blank white "Goetia" window on screen (2026-10-03/04)
    app.on('activate', () => {
      if (!win.isDestroyed() && !win.isVisible()) win.show();
    });
    // the refused launch's whole effect: bring this window back
    app.on('second-instance', () => {
      if (win.isDestroyed()) return;
      if (win.isMinimized()) win.restore();
      if (!win.isVisible()) win.show();
      win.focus();
    });

    const sharePrompt = identitySharePrompt(win);
    const identityShare = new IdentityShare(
      app.getPath('userData'),
      (id) => session.fromPartition(`persist:${id}`).cookies,
      () => settings.get().shareFacebookLogin,
      (id) => sharePrompt(serviceById(id).name),
      (line, target) => diag.note('identity', line, target),
    );
    // a crash that killed the app with a sign-in popup open leaves the shared
    // session parked in a service jar; the marker file is how we notice
    void identityShare.sweepStale();

    const effectiveTheme = (): 'light' | 'dark' => {
      const pref = settings.get().theme;
      if (pref === 'system') return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
      return pref;
    };

    const overlay = new LoadingOverlay(win, effectiveTheme());
    const toastLayer = new ToastLayer({
      win,
      theme: effectiveTheme,
      color: (id) => serviceById(id).color,
      contentBounds: () => {
        const [w, h] = win.getContentSize();
        return viewBounds(w, h, settings.get().railPosition);
      },
      // views is assembled below; a toast cannot be clicked before it exists
      restoreFocus: () => {
        if (win.isDestroyed()) return;
        if (anyOverlayOpen(state)) win.webContents.focus();
        else views.focusActive();
      },
      note: (line) => diag.note('downloads', line),
    });
    // views and resilience are assembled below; a wake cannot time out before
    // they exist. A load still pending when the cover gives up leaves no other
    // trace: no failure, no ready poll (WhatsApp, 2026-11-13)
    const waking = new WakingTracker(state, undefined, (id) => {
      const url = views.pageUrl(id);
      const outcome = wakeTimeoutOutcome(views.loadingMainFrame(id), url);
      if (outcome === 'stalled') {
        const detail = stallDetail({ ...views.stallEvidence(id), online: net.isOnline() });
        resilience?.onLoadFailed(id, detail);
      } else if (outcome === 'slow') {
        diag.note('view', withPage(`${id} still loading after 10s`, url), id);
      }
    });
    // banners a previous run left behind have no handler in this process, so
    // a click on one could only bring the window forward
    if (process.platform === 'darwin') Notification.removeAll();
    const banners = new BannerRegistry();
    const downloadBanners = new BannerShelf();
    // a banner lives only as long as its entry: no entry, nothing to open
    const activity = new ActivityLog((ids) => banners.closeEntries(ids));
    let resilience: ResilienceManager | null = null;
    const serviceIcons = resolveIcons(
      ICON_DIR,
      SERVICES.map((s) => s.id),
      process.platform,
      existsSync,
    );
    // the shell window right now; all false once it is destroyed
    const inFront = () => {
      if (win.isDestroyed()) return { visible: false, minimized: false, focused: false };
      if (e2eInFront) return { visible: true, minimized: false, focused: true };
      return { visible: win.isVisible(), minimized: win.isMinimized(), focused: win.isFocused() };
    };
    const downloads = new DownloadManager({
      settings: () => settings.get().downloads,
      defaultDir: () => app.getPath('downloads'),
      locked: () => lock.locked,
      serviceName: (id) => serviceById(id).name,
      icons: serviceIcons,
      exists: existsSync,
      notify: ({ title, body, icon, onClick }) => {
        // silent always: a download is not a message, and the user asked for it
        const n = new Notification({ title, body, silent: true, ...(icon ? { icon } : {}) });
        n.on('click', () => {
          downloadBanners.release(n);
          onClick();
        });
        n.on('failed', (_e, err) => {
          downloadBanners.release(n);
          diag.note('downloads', `banner: ${err}`);
        });
        // held: an unreferenced Notification can be collected, and then its
        // click reveals nothing
        downloadBanners.hold(n);
        n.show();
      },
      inFront,
      toast: (t, unavailable) =>
        toastLayer.show(
          { serviceId: t.serviceId, small: t.small, main: t.main, action: t.action },
          {
            // the row id never leaves main: the page can only say "reveal"
            action: () => {
              if (t.rowId !== null) downloads.toastAction(t.rowId);
            },
            unavailable,
          },
        ),
      revealLabel: revealLabel(process.platform),
      reveal: (path) => shell.showItemInFolder(path),
      dockFinished: (path) => app.dock?.downloadFinished(path),
      setProgress: (fraction) => {
        if (!win.isDestroyed()) win.setProgressBar(fraction);
      },
      showWindow: () => {
        if (!win.isDestroyed()) win.show();
      },
      // ctx is assembled below; a banner cannot be clicked before it exists
      openDownloads: () => runShellCommand(ctx, { kind: 'downloads' }),
      history: downloadHistory,
      isDirectory: (p) => {
        try {
          return statSync(p).isDirectory();
        } catch {
          return false;
        }
      },
      // the one openPath in the app, and only ever on the directory above
      openFolder: (p) => void shell.openPath(p),
      now: Date.now,
    });
    const accelerators = () => resolveAccelerators(settings.get().shortcuts);
    const recorder = new ShortcutRecorder({ resolved: accelerators, platform: process.platform });
    // settings are deep-frozen and replaced on write, so the shortcuts object's
    // identity says whether the interceptor's resolved table is still current
    let resolvedFrom = settings.get().shortcuts;
    let resolvedTable = Object.freeze(resolveAccelerators(resolvedFrom));
    const interceptorAccelerators = () => {
      const from = settings.get().shortcuts;
      if (from !== resolvedFrom) {
        resolvedFrom = from;
        resolvedTable = Object.freeze(resolveAccelerators(from));
      }
      return resolvedTable;
    };
    // asks the Messenger page for facebook's calls-off switch; views is
    // assigned below, and nothing asks before a page reports ready
    const callsSetting = new CallsSettingWatcher({
      exec: (id, hook) => views.runPageHook(id, hook),
      publish: (id, callsOffUntil) => state.setRuntime(id, { callsOffUntil }),
      note: (id, line) => diag.note('recipe', line, id),
      now: Date.now,
    });
    const views = new ServiceViewManager(
      win,
      {
        onLoadFinished: (id) => {
          waking.end(id, 'load-finished');
          resilience?.noteRecovered(id);
        },
        onNavigate: (id, kind) => {
          // the page's JS context is being replaced, taking the notification
          // shim's registry with it — its ids restart at 1 in the new document
          activity.forgetReplay(id);
          // and the new document's first count is a zero that means nothing
          banners.noteZero(id, { kind: 'navigated' });
          resilience?.noteNavigated(id);
          if (kind) waking.begin(id, kind);
        },
        onCrashed: (id, detail) => {
          waking.end(id, 'crashed');
          resilience?.onCrashed(id, detail);
        },
        onLoadFailed: (id, detail) => {
          waking.end(id, 'load-failed');
          resilience?.onLoadFailed(id, detail);
        },
        onDestroyed: (id) => {
          callsSetting.stop(id);
          banners.noteZero(id, { kind: 'destroyed' });
        },
        onPinMessage: (id, text, href, title, conversation) => {
          if (pins.pin({ serviceId: id, text, href, title, conversation, at: Date.now() })) {
            broadcast();
          }
        },
        pinsFull: () => pins.isFull(),
        // ctx is assembled below; a key event cannot arrive before it exists
        onShellCommand: (command) => runShellCommand(ctx, command),
        note: (tag, line, id) => diag.note(tag, line, id),
        accelerators: interceptorAccelerators,
      },
      () => settings.get().railPosition,
      (id) => {
        const s = settings.get();
        return audioMuted({
          serviceMuted: s.muted[id],
          globalMuted: s.globalMuted,
          quietNow: quiet.quietNow(),
        });
      },
      (id) => state.runtime(id).waking,
      (id) => settings.get().zoom[id],
      identityShare,
      downloads,
      () => state.switcherOpen || state.settingsOpen || state.homeOpen,
      // the toast layer rides the cover's two seams: it re-centres when the
      // content rect moves and goes back on top when a view is re-stacked
      {
        setBounds: (b) => {
          overlay.setBounds(b);
          toastLayer.layout();
        },
        raise: () => {
          overlay.raise();
          toastLayer.raise();
        },
      },
    );

    const updates = new UpdateChecker({
      version: app.getVersion(),
      state,
      autoEnabled: () => settings.get().checkForUpdates,
      lastNotified: () => settings.get().lastNotifiedVersion,
      setLastNotified: (v) => {
        settings.update({ lastNotifiedVersion: v });
      },
      isVisible: () => !win.isDestroyed() && win.isVisible(),
      // opening the Updates pane re-checks, so e2e needs an answer that is
      // neither the network nor whatever this repo's real latest release is
      fetchFn: e2eUpdate
        ? async () =>
            ({
              ok: true,
              status: 200,
              json: async () => ({ tag_name: 'v99.0.0' }),
            }) as unknown as Response
        : undefined,
    });

    const quiet = new QuietHoursController({
      schedule: () => settings.get().quietHours,
      override: () => settings.get().quietOverrideWindowStart,
      // lazy: defined below with broadcast; boundaries only fire after startup
      onBoundary: () => quietSideEffects(),
    });

    // ctx is assembled below; the timer first fires from start(), after it
    const muteTimer = new MuteTimerController({
      muted: () => settings.get().muted,
      mutedUntil: () => settings.get().mutedUntil,
      onExpire: (ids) => {
        for (const id of ids) setServiceMuted(ctx, id, false);
      },
      globalMuted: () => settings.get().globalMuted,
      globalMutedUntil: () => settings.get().globalMutedUntil,
      // not setGlobalMuted(false): that is the hand unmute, which dismisses an
      // open quiet-hours window — an hour of silence asked for nothing of the sort
      onGlobalExpire: () => {
        settings.update({ globalMuted: false, globalMutedUntil: 0 });
        quietSideEffects();
      },
    });
    const reminderBanners = new BannerShelf();
    // ctx is assembled below; the timer first fires from start(), after it
    const reminders = new PinReminderController({
      pins: () => pins.all(),
      note: (line) => diag.note('notifications', line),
      announce: (due) =>
        announceReminders(
          {
            markReminded: (ids) => pins.markReminded(ids),
            broadcast,
            endExpiredMutes: () => muteTimer.expireDue(),
            serviceName: (id) => serviceById(id).name,
            locked: () => lock.locked,
            inFront,
            sound: (id) => {
              const s = settings.get();
              return reminderSound({
                enabled: s.notificationSound,
                serviceMuted: id ? s.muted[id] : false,
                globalMuted: s.globalMuted,
                quietNow: quiet.quietNow(),
              });
            },
            icon: (id) => serviceIcons.get(id),
            notify: (b) => {
              const { onClick, ...opts } = b;
              const n = new Notification(opts);
              n.on('click', () => {
                reminderBanners.release(n);
                onClick();
              });
              n.on('failed', (_e, err) => {
                reminderBanners.release(n);
                diag.note('notifications', `reminder banner: ${err}`);
              });
              // held: an unreferenced Notification can be collected, and then its
              // click opens nothing
              reminderBanners.hold(n);
              n.show();
            },
            toast: (card, on) => toastLayer.show(card, on),
            showWindow: () => {
              if (!win.isDestroyed()) win.show();
            },
            // a click can outlive the window it would open into
            openPin: (id) => {
              if (!win.isDestroyed()) openPin(ctx, id);
            },
            openHome: () => {
              if (!win.isDestroyed()) runShellCommand(ctx, { kind: 'home' });
            },
          },
          due,
        ),
    });
    // a timer armed before sleep can fire late: re-read the wall clock on wake
    const rearmReminders = () => reminders.rearm();
    powerMonitor.on('resume', rearmReminders);

    const summon = new SummonHotkey(() => {
      if (win.isDestroyed()) return;
      if (win.isFocused()) {
        // hiding a fullscreen window strands an empty desktop space
        if (!win.isFullScreen()) win.hide();
        return;
      }
      win.show();
      win.focus();
    });
    const applySummon = () => {
      state.summonHotkeyOk = summon.apply(settings.get().summonHotkey);
    };

    const syncOverlay = () => {
      const rt = state.runtime(state.activeId);
      // the cover is a third view above the shell renderer, so it obeys the
      // same predicate the service views do — locked included, or it paints
      // over the lock screen while the restored service wakes behind it
      const show = rt.waking && !rt.crashed && !anyOverlayOpen(state);
      if (!show) {
        overlay.hide();
        return;
      }
      overlay.update({
        theme: effectiveTheme(),
        caption: wakeCaption(rt.wakeKind, serviceById(state.activeId).name),
      });
      overlay.show();
      toastLayer.raise(); // the cover just re-added itself on top
    };

    let tray: ReturnType<typeof createTray> | null = null;
    let appliedBadges: BadgeSummary | null = null;
    const flushBroadcast = () => {
      if (win.isDestroyed()) return;
      const s = settings.get();
      win.webContents.send(
        'shell:state',
        state.snapshot(
          s,
          effectiveTheme(),
          app.getVersion(),
          quiet.quietNow(),
          pins.views(),
          lock.configured(),
          pins.isUnreadable(),
        ),
      );
      const summary = aggregateBadges(s.order.map((id) => state.runtime(id).unread));
      // setBadgeCount and setToolTip are platform calls; only make them when
      // the number actually moved, not on every unrelated state change
      if (
        !appliedBadges ||
        appliedBadges.total !== summary.total ||
        appliedBadges.indirectOnly !== summary.indirectOnly
      ) {
        appliedBadges = summary;
        applyBadges(win, summary);
      }
      tray?.update(
        summary.total,
        trayMarks({ latest: state.update.latest, bannersBlocked: state.bannersBlocked, ...media }),
      );
      syncOverlay();
    };
    // one pass per burst: a handler that touches several services in a loop
    // used to pay the whole fan-out per iteration
    const broadcast = coalesce(flushBroadcast);

    // the boundary fire and the mute toggle share one tail so they can't drift
    const quietSideEffects = () => {
      views.applyAudioMuteAll();
      // both menus capture the checkmark when they are built
      buildAppMenu(ctx);
      tray?.refresh();
      broadcast();
    };

    const sampleTouchId = () => {
      const available = hasTouchId();
      if (state.touchIdAvailable === available) return;
      state.touchIdAvailable = available;
      state.touch();
    };
    sampleTouchId();

    // no OS event reports a privacy toggle, so it is read on focus and once a
    // minute; Linux has no such setting
    let media: MediaAccessState = { microphone: 'granted', camera: 'granted' };
    let mediaSampled = false;
    let mediaReading = false;
    let macReadFailed = false;
    const ownMedia = (): MediaAccessState => ({
      microphone: systemPreferences.getMediaAccessStatus('microphone'),
      camera: systemPreferences.getMediaAccessStatus('camera'),
    });
    // macOS keeps the answer a process got first, so main's own read misses a
    // refusal made in a call until a relaunch (measured 2026-12-03); a child
    // process is attributed to Goetia and reads the current answer
    const readMedia = (): Promise<MediaAccessState> =>
      new Promise((resolve) => {
        if (process.platform !== 'darwin') return resolve(ownMedia());
        execFile(
          '/usr/bin/osascript',
          ['-l', 'JavaScript', '-e', MAC_MEDIA_SCRIPT],
          { timeout: MEDIA_READ_TIMEOUT_MS },
          (err, stdout) => {
            const read = err ? null : parseMacMedia(stdout);
            if (!read && !macReadFailed) {
              macReadFailed = true;
              diag.note(
                'app',
                `media access: live read failed (${err ? err.message : 'unparsed'})`,
              );
            }
            resolve(read ?? ownMedia());
          },
        );
      });
    const sampleMedia = () => {
      if (process.platform !== 'darwin' && process.platform !== 'win32') return;
      if (mediaReading) return;
      mediaReading = true;
      void readMedia().then((next) => {
        mediaReading = false;
        applyMedia(next);
      });
    };
    const applyMedia = (next: MediaAccessState) => {
      const line = mediaAccessLine(mediaSampled ? media : null, next);
      mediaSampled = true;
      if (line) diag.note('app', line);
      if (next.microphone === media.microphone && next.camera === media.camera) return;
      media = next;
      broadcast();
    };
    sampleMedia();
    const mediaPoll = setInterval(sampleMedia, MEDIA_POLL_MS);

    state.onChange(broadcast);
    nativeTheme.on('updated', broadcast);
    win.webContents.on('did-finish-load', broadcast);
    win.webContents.on('before-input-event', (e, input) => {
      // Settings → Shortcuts is listening: the key is the recording's, and
      // neither the menu accelerator nor the renderer may see it
      if (recorder.recording()) {
        recorder.onInput(e, input);
        return;
      }
      // F5 reload while focus is on the shell (menu covers Cmd/Ctrl+R). This
      // path never reaches runShellCommand, so it carries its own lock guard.
      if (state.locked) return;
      if (input.type === 'keyDown' && input.key === 'F5') views.refresh(state.activeId);
    });

    // Returning from another app (alt-tab, password-manager auto-type, …):
    // keyboard focus must land in the service page, not the shell rail —
    // otherwise auto-typed "user → Tab → password → Enter" walks the rail.
    win.on('focus', () => {
      sampleTouchId();
      sampleMedia();
      if (!anyOverlayOpen(state)) views.focusActive();
    });

    // a check can land while the app sits in the tray; the toast waits
    win.on('show', () => updates.flushAnnounce());
    // a toast nobody can see is the banner's job (hide hands an unshown one back)
    win.on('hide', () => toastLayer.hide());
    win.on('minimize', () => toastLayer.hide());

    let hibernation: HibernationController;
    const ctx: AppContext = {
      win,
      views,
      state,
      settings,
      waking,
      updates,
      activity,
      banners,
      recents,
      pins,
      downloads,
      recorder,
      // a 5s cool-down after a declined ceremony refuses the next one silently,
      // so a scripted loop cannot chain endless modal prompts
      passkeys: new PasskeyAuthenticator(passkeyStore, electronPrompt(win), { cooldownMs: 5_000 }),
      passkeyStore,
      lock,
      identityShare,
      diag,
      startedAt,
      muteTimer,
      reminders,
      callsSetting,
      broadcast,
      noteActivated: (id: Parameters<HibernationController['noteActivated']>[0]) =>
        hibernation.noteActivated(id),
      noteUnreadReport: (id: Parameters<HibernationController['noteUnreadReport']>[0]) =>
        hibernation.noteUnreadReport(id),
      noteDestroyed: (id: Parameters<HibernationController['noteDestroyed']>[0]) =>
        hibernation.noteDestroyed(id),
      noteBannerFired: (id: Parameters<HibernationController['noteBannerFired']>[0]) =>
        hibernation.noteBannerFired(id),
      banishServices: (ids) => {
        const before = settings.get();
        const disabled = { ...before.disabled };
        for (const id of ids) disabled[id] = true;
        settings.update({ disabled });
        applyDisabledChange(ctx, before);
        broadcast();
      },
      setGlobalMuted: (muted, until = 0) => {
        settings.update({
          ...muteToggleResult({
            wantSilence: muted,
            engagedWindowStart:
              quietWindowFor(new Date(), settings.get().quietHours)?.start.getTime() ?? null,
          }),
          globalMutedUntil: muted ? until : 0,
        });
        quietSideEffects();
        muteTimer.rearm();
      },
      quietNow: () => quiet.quietNow(),
      onBattery: () => powerMonitor.onBatteryPower,
      online: () => net.isOnline(),
      quietScheduleChanged: () => {
        quiet.rearm();
        quietSideEffects();
      },
      summonHotkeyChanged: () => {
        applySummon();
        broadcast();
      },
      syncLocked: () => {
        if (!applyLocked(ctx, lock.locked)) return;
        // a filename must never sit over the lock screen
        if (lock.locked) toastLayer.hide();
        // both menus bake their disabled state in at build time
        buildAppMenu(ctx);
        tray?.refresh();
      },
    };
    hibernation = new HibernationController(ctx);
    resilience = new ResilienceManager(ctx);
    const ipc = registerIpcHandlers(ctx, new NotificationRouter(ctx));
    hibernation.start();
    // a banner that can no longer open its chat is not kept past an hour
    const deadBanners = setInterval(() => {
      const now = Date.now();
      for (const meta of SERVICES) {
        const hasView = views.has(meta.id);
        banners.closeEntries(activity.ids(meta.id, (e) => isDeadBanner(e, meta, hasView, now)));
      }
    }, DEAD_SWEEP_MS);
    quiet.start();
    muteTimer.start();
    applySummon();
    tray = createTray(ctx);
    // the tray missed every broadcast before it existed
    broadcast();
    buildAppMenu(ctx);

    // dev and e2e runs must not touch the network; a manual check still works
    if (app.isPackaged) updates.start();
    app.on('before-quit', () => {
      ipc.dispose();
      updates.dispose();
      quiet.dispose();
      muteTimer.dispose();
      reminders.dispose();
      powerMonitor.off('resume', rearmReminders);
      callsSetting.dispose();
      summon.dispose();
      hibernation.dispose();
      resilience?.dispose();
      identityShare.dispose();
      downloads.dispose();
      toastLayer.dispose();
      // nothing left in Notification Center can open a chat once we are gone
      clearInterval(deadBanners);
      clearInterval(mediaPoll);
      banners.closeAll();
      banners.dispose();
      downloadBanners.closeAll();
      reminderBanners.closeAll();
      recents.flush();
      diag.close();
      rmSync(runMarker, { force: true });
      // last: commits any deferred write (zoom) before the process goes
      settings.dispose();
    });

    // Locked at launch is the whole point: the app restores the service you
    // left, so without this the lock would be a screen behind a live chat.
    // The surface still resolves normally below — locked simply keeps
    // presentSurface from showing it, so the view is warm at unlock.
    lock.lock();
    applyLocked(ctx, lock.locked);
    // after the launch lock: start() announces what came due while closed,
    // and that announcement must already see the app locked
    reminders.start();

    const s0 = settings.get();
    const surface = resolveStartupSurface({
      order: s0.order,
      disabled: s0.disabled,
      lastActiveId: s0.lastActiveId,
      lastHomeOpen: s0.lastHomeOpen,
    });
    // all-disabled (fresh install): show the welcome screen, create no
    // view — activating order[0] would give a disabled service network
    state.activeId = surface.activeId ?? s0.order[0];
    // a boot trim must be seen: land on Home, where the board reads 9/9 and
    // the toast names what was banished (a covered shell toast is invisible)
    state.homeOpen = surface.homeOpen || settings.bootTrimmed.length > 0;
    state.capTrimmed = settings.bootTrimmed;
    if (surface.activeId) {
      ctx.noteActivated(surface.activeId);
      // Home covers the view: resolve now, present when Home closes
      views.activate(surface.activeId, { show: !anyOverlayOpen(state) });
    }
    // never-hibernate services load hidden from the start, so their unread
    // counts and notifications work before ever being clicked
    for (const id of s0.order) {
      if (!s0.disabled[id] && s0.neverHibernate[id]) views.ensure(id);
    }

    if (process.argv.includes('--goetia-e2e')) {
      // must be an enabled service to reach the rail; its recipe reports {0,0}
      // once on the logged-out page and then never changes, so this survives
      setTimeout(() => {
        state.setRuntime('zalo', { unread: { direct: 3, indirect: 0 } });
        // and one evidence line, so the Diagnostics pane has a row to show
        diag.note('recipe', 'zalo stale', 'zalo');
        // and one Recent row, so ⌘⇧] has a conversation to land on
        recents.upsert({
          serviceId: 'zalo',
          label: 'Minh Anh',
          conversation: 'Minh Anh',
          url: 'https://chat.zalo.me/',
          at: Date.now(),
        });
      }, 1500);
    }

    // separate flag: an update toast must not perturb the other e2e specs
    if (e2eUpdate) {
      setTimeout(() => {
        state.setUpdate({ status: 'available', latest: '99.0.0', announce: '99.0.0' });
      }, 800);
    }
    // separate flag, like the update toast: a calls-off mark must not
    // perturb the other e2e specs
    if (e2eCallsOff) {
      setTimeout(() => state.setRuntime('messenger', { callsOffUntil: -1 }), 800);
    }
  })
  .catch((err) => {
    console.error('startup failed:', err);
    // a packaged app has no console: without this the icon bounces and is gone.
    // Never reset the file instead — default settings would start unlocked.
    dialog.showErrorBox(
      'Goetia could not start',
      `${err instanceof Error ? err.message : String(err)}\n\nIf a settings file was edited by hand, check settings.json and lock.json in:\n${app.getPath('userData')}`,
    );
    app.quit();
  });

// Tray app: closing the window hides it; quit only via tray menu / Cmd+Q.
app.on('window-all-closed', () => {});
