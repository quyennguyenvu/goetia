import { join } from 'node:path';
import {
  app,
  BrowserWindow,
  type ContextMenuParams,
  clipboard,
  desktopCapturer,
  dialog,
  Menu,
  type MenuItemConstructorOptions,
  MessageChannelMain,
  safeStorage,
  session,
  shell,
  type WebContents,
  WebContentsView,
} from 'electron';
import type { OpenLane, OpenRequest } from '../shared/ipc';
import { PIN_CAP } from '../shared/pins';
import { serviceById } from '../shared/services';
import type { Accelerators } from '../shared/shortcuts';
import type { DiagTag, LoadKind, RailPosition, ServiceId } from '../shared/types';
import type { CallsHook } from './calls-setting';
import type { DownloadManager } from './downloads';
import type { IdentityShare } from './identity-share';
import { CALL_ORIGINS, isBlankCallPopup, isCallPopup } from './lib/call-policy';
import {
  CALL_RETRY_DELAY_MS,
  callLoadFailureAction,
  callLoadFailureLine,
} from './lib/call-window-rules';
import { resolveClickPoint } from './lib/click-point';
import { clientHintHeaders } from './lib/client-hints';
import { buildContextMenuTemplate, type ContextMenuItem } from './lib/context-menu';
import { redactUrl, withPage } from './lib/diagnostics';
import { isSafeExternalUrl } from './lib/external-url';
import { identityUrlPatterns, isIdentityHost, isIdentityPopup } from './lib/identity-policy';
import { sameBounds, type ViewBounds, viewBounds } from './lib/layout';
import { MainLoads } from './lib/main-loads';
import { NavigationAudit } from './lib/navigation-audit';
import { isNavigationAllowed, shouldContainNavigation } from './lib/navigation-policy';
import { learnedUrl, OPEN_REPLY_TIMEOUT_MS, parseOpenReply } from './lib/open-reply';
import { permissionAllowed } from './lib/permission-policy';
import { reloadAllowed } from './lib/reload-guard';
import { type ShellCommand, shellCommandFor } from './lib/shortcuts';
import type { RequestStage } from './lib/waking-rules';

const EDIT_LABELS = { cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select All' } as const;

/** Calls diagnosis (2026-08-16), off unless GOETIA_DEBUG_CALLS is set. Two of
 *  these sat on hot paths: the permission handler fires per request, and the
 *  call window's console-message listener forwards every line the page logs —
 *  a cost paid on registration, so the diagnostic-only listeners below are not
 *  attached at all when the flag is off. */
const DEBUG_CALLS = Boolean(process.env.GOETIA_DEBUG_CALLS);

/** Navigation containment is enforced unless explicitly switched off, which
 *  exists only so a suspected false block can be confirmed as one — and, like
 *  the passkey AUTO_ACCEPT, the escape hatch is dev-only: a packaged build
 *  always enforces. */
const NAV_ENFORCED = app.isPackaged || process.env.GOETIA_NAV_ENFORCE !== 'off';

/** `keepRendered` does two separable things: the preload spoof pins the page's
 *  visibility, and setBackgroundThrottling(false) exempts its timers from
 *  Chromium throttling. Only the first is what Zalo's unmount-when-hidden
 *  behaviour needs; the second is what costs battery 24/7. `throttled` keeps
 *  the spoof and drops the exemption, so the two can be told apart against a
 *  live session before the default changes. */
const KEEP_RENDERED_THROTTLED = process.env.GOETIA_KEEP_RENDERED === 'throttled';

/** The shim advertises an authenticator only when main can actually keep a
 *  key: no OS keyring means an honest "no WebAuthn", never a half-working
 *  one. `off` also exists to confirm a suspected shim bug against the old
 *  block behaviour. */
const webAuthnEnabled = (): boolean =>
  process.env.GOETIA_WEBAUTHN !== 'off' &&
  safeStorage.isEncryptionAvailable() &&
  // Linux's basic_text backend "encrypts" with a hardcoded key — a private key
  // under it is effectively plaintext, so advertise no authenticator there
  (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
function debugCalls(message: string): void {
  if (DEBUG_CALLS) console.error(`[calls-debug] ${message}`);
}

export interface ViewHooks {
  /** did-finish-load: the main frame's document is up */
  onLoadFinished(id: ServiceId): void;
  /** Main-frame, cross-document navigation started (initial load, reload,
   *  redirect) — never same-document SPA routing or subframe loads, which
   *  also spin the tab spinner (did-start-loading) but must not re-cover
   *  the service with the waking overlay. `kind` names the load main itself
   *  requested (MainLoads) and is null for a navigation the page made on its
   *  own, which runs over a live document and must not look like a cold start. */
  onNavigate(id: ServiceId, kind: LoadKind | null): void;
  /** `detail` is Electron's own account — `reason=… exit=…`, or the load's
   *  error code and name — for the Diagnostics line */
  onCrashed(id: ServiceId, detail: string): void;
  onLoadFailed(id: ServiceId, detail: string): void;
  /** destroy() ran — hibernation, banish, purge or quit took the view */
  onDestroyed(id: ServiceId): void;
  /** "Pin Message" from the page's context menu or the Pin Selection
   *  shortcut — captured here in main, so the service preload needs no
   *  channel for it. `title` is document.title, the conversation's best
   *  generic hint. */
  onPinMessage(
    id: ServiceId,
    text: string,
    href: string,
    title: string,
    conversation: string | null,
  ): void;
  /** the pinboard is at capacity, so the item renders disabled */
  pinsFull(): boolean;
  /** a Goetia chord pressed inside the page (lib/shortcuts.ts) — the page
   *  never sees it, and neither does the menu accelerator */
  onShellCommand(command: ShellCommand): void;
  /** an evidence line for Settings → Diagnostics; URLs arrive redacted */
  note(tag: DiagTag, line: string, serviceId?: ServiceId): void;
  /** the chord table as the user has it (shared/shortcuts resolveAccelerators) */
  accelerators(): Accelerators;
}

/** Detached always: docked devtools would shrink the host's web contents
 *  while the views keep laying out to the window, and overlap it. */
export function toggleDetachedDevTools(wc: WebContents): void {
  if (wc.isDestroyed()) return;
  if (wc.isDevToolsOpened()) wc.closeDevTools();
  else wc.openDevTools({ mode: 'detach' });
}

export class ServiceViewManager {
  activeId: ServiceId | null = null;
  private views = new Map<ServiceId, WebContentsView>();
  /** how far each view's pending main-frame load got, for a stall's line */
  private requestStage = new Map<ServiceId, RequestStage>();
  private layoutScheduled = false;
  private clickHideTimers = new Map<ServiceId, ReturnType<typeof setTimeout>>();
  private lastRefreshAt = new Map<ServiceId, number>();
  /** last OS-browser open per service — throttles a scripted popup loop */
  private lastExternalAt = new Map<ServiceId, number>();
  /** last rect actually applied; every view and the overlay share it */
  private lastBounds: ViewBounds | null = null;
  /** the view whose page is in HTML fullscreen, laid out over the rail */
  private fullscreenId: ServiceId | null = null;
  /** when a conversation open was last asked of each view — a full load right
   *  after one is that request's fallback, not a wake */
  private mainLoads = new MainLoads();
  /** which unlisted origins each service reached — see lib/navigation-audit.ts */
  private navAudit = new NavigationAudit();
  /** the one contained window per service holding a refused navigation */
  private containedWindows = new Map<ServiceId, BrowserWindow>();
  private callWindows = new Map<ServiceId, Set<BrowserWindow>>();
  /** sign-in popups a service page opened — see lib/identity-policy.ts */
  private identityWindows = new Map<ServiceId, Set<BrowserWindow>>();

  constructor(
    private win: BrowserWindow,
    private hooks: ViewHooks,
    private railPosition: () => RailPosition,
    private audioMuted: (id: ServiceId) => boolean,
    private waking: (id: ServiceId) => boolean,
    private zoomLevel: (id: ServiceId) => number,
    private identityShare: IdentityShare,
    /** saves and announces what a page downloads; one listener per partition */
    private downloads: DownloadManager,
    /** any shell surface (Home, Settings, switcher) covering the views — a
     *  hidden keep-alive flash must never raise a service over it */
    private overlayOpen: () => boolean,
    private overlay?: {
      setBounds(b: { x: number; y: number; width: number; height: number }): void;
      raise(): void;
    },
  ) {
    win.on('resize', () => this.scheduleLayout());
    win.on('leave-full-screen', () => this.resyncActive());
  }

  /** Tell the page on screen that fullscreen is over. An exit asked for while
   *  the window is still animating in is queued, Electron reports the page as
   *  fullscreen for the whole of that queued transition and syncs nothing when
   *  it ends (v43.3.0, `IsFullscreenForTabOrPending`) — the page stays laid
   *  out fullscreen inside its normal rect. A resize is the only sync main can
   *  ask for; a hidden page gets one when it is shown. */
  private resyncActive(): void {
    const view = this.activeId ? this.views.get(this.activeId) : undefined;
    if (!view || view.webContents.isDestroyed()) return;
    const b = view.getBounds();
    view.setBounds({ ...b, height: b.height - 1 });
    view.setBounds(b);
  }

  /** Coalesce a burst of resize events into a single layout pass. */
  private scheduleLayout(): void {
    if (this.layoutScheduled) return;
    this.layoutScheduled = true;
    setTimeout(() => {
      this.layoutScheduled = false;
      this.layout();
    }, 16);
  }

  has(id: ServiceId): boolean {
    return this.views.has(id);
  }

  /** The live view's current URL, or null while the service has no view.
   *  For Diagnostics lines: callers redact it (withPage). */
  pageUrl(id: ServiceId): string | null {
    const wc = this.views.get(id)?.webContents;
    return wc && !wc.isDestroyed() ? wc.getURL() : null;
  }

  /** A call window is open or a download is running: destroy() would end
   *  the one and cancel the other, so the sleep sweep leaves the view alone. */
  busy(id: ServiceId): boolean {
    return (this.callWindows.get(id)?.size ?? 0) > 0 || this.downloads.hasInflight(id);
  }

  /** Where a stalled load stopped, for its Diagnostics line. */
  stallEvidence(id: ServiceId): { request: RequestStage; serviceWorker: boolean } {
    const ses = session.fromPartition(`persist:${id}`);
    return {
      request: this.requestStage.get(id) ?? 'not sent',
      serviceWorker: Object.keys(ses.serviceWorkers.getAllRunning()).length > 0,
    };
  }

  /** Armed only while a main-frame load is pending: even a non-blocking
   *  listener is a JS hop for every request in the partition. One listener
   *  slot per event per session, so the partition's popups and call windows
   *  are told apart by webContents id. */
  private watchMainRequest(id: ServiceId, wc: WebContents): void {
    const wcId = wc.id;
    const mine = (d: { webContentsId?: number; resourceType: string }) =>
      d.webContentsId === wcId && d.resourceType === 'mainFrame';
    const web = wc.session.webRequest;
    this.requestStage.set(id, 'not sent');
    web.onSendHeaders((d) => {
      if (mine(d)) this.requestStage.set(id, 'sent');
    });
    web.onResponseStarted((d) => {
      if (mine(d)) this.requestStage.set(id, 'response');
    });
    web.onErrorOccurred((d) => {
      // the load a reload replaced aborts after the new one has started
      if (mine(d) && d.error !== 'net::ERR_ABORTED') this.requestStage.set(id, `failed ${d.error}`);
    });
  }

  private unwatchMainRequest(id: ServiceId): void {
    if (!this.requestStage.delete(id)) return;
    const web = session.fromPartition(`persist:${id}`).webRequest;
    web.onSendHeaders(null);
    web.onResponseStarted(null);
    web.onErrorOccurred(null);
  }

  /** True while the view's main frame has neither finished nor failed a load. */
  loadingMainFrame(id: ServiceId): boolean {
    const wc = this.views.get(id)?.webContents;
    return !!wc && !wc.isDestroyed() && wc.isLoadingMainFrame();
  }

  /** The service whose view owns this webContents id, or null. */
  serviceIdForWebContentsId(wcId: number): ServiceId | null {
    for (const [id, view] of this.views) {
      if (view.webContents.id === wcId) return id;
    }
    return null;
  }

  /** Is this page in front of the user? The active view while it is shown, or
   *  a window of its own that is. A keep-alive flash is neither: its click
   *  hands a hidden page the gesture a fullscreen request needs. */
  private onScreen(wc: WebContents | null): boolean {
    if (!wc || wc.isDestroyed()) return false;
    const inFront = (w: BrowserWindow | null) => !!w && w.isVisible() && !w.isMinimized();
    const id = this.serviceIdForWebContentsId(wc.id);
    if (!id) return inFront(BrowserWindow.fromWebContents(wc));
    return id === this.activeId && !!this.views.get(id)?.getVisible() && inFront(this.win);
  }

  /** A page in HTML fullscreen owns the whole content rect, rail included. */
  private setFullscreen(id: ServiceId, on: boolean): void {
    if (on) this.fullscreenId = id;
    else if (this.fullscreenId === id) this.fullscreenId = null;
    else return;
    this.lastBounds = null; // same window size, another rect for this view
    this.layout();
  }

  /** Take a page out of fullscreen before it is hidden or closed: left in it,
   *  a hidden page keeps the window fullscreen and a closed one strands it
   *  there. Escape, because Chromium takes it before the page can, and it
   *  leaves a window the user had made fullscreen themselves as it was. */
  private endFullscreen(id: ServiceId | null): void {
    if (!id || this.fullscreenId !== id) return;
    const wc = this.views.get(id)?.webContents;
    if (wc && !wc.isDestroyed()) {
      wc.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
      wc.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    }
    // a page that could not be asked (its renderer is gone) still gives the rail back
    this.setFullscreen(id, false);
  }

  private configureSession(id: ServiceId) {
    const ses = session.fromPartition(`persist:${id}`);
    const serviceUrl = serviceById(id).url;
    const wanted = ['en-US', 'vi'];
    ses.setSpellCheckerLanguages(
      wanted.filter((l) => ses.availableSpellCheckerLanguages.includes(l)),
    );
    // attach() is idempotent: a hibernated service re-creates its view and
    // reaches here again on the same persistent session
    this.downloads.attach(id, ses);
    ses.setPermissionRequestHandler((wc, permission, cb, details) => {
      const ok = permissionAllowed({
        permission,
        requestingUrl: details.requestingUrl ?? '',
        serviceUrl,
        callOrigins: CALL_ORIGINS[id],
        onScreen: permission === 'fullscreen' && this.onScreen(wc),
      });
      debugCalls(
        `permission "${permission}" from "${details.requestingUrl ?? ''}" on ${id}: ${ok ? 'grant' : 'DENY'}`,
      );
      cb(ok);
    });
    ses.setPermissionCheckHandler((wc, permission, requestingOrigin) =>
      permissionAllowed({
        permission,
        requestingUrl: requestingOrigin,
        serviceUrl,
        callOrigins: CALL_ORIGINS[id],
        onScreen: permission === 'fullscreen' && this.onScreen(wc),
      }),
    );
    ses.setDisplayMediaRequestHandler(
      (_request, callback) => {
        // fallback when the native picker is unavailable (Windows/Linux, older
        // macOS): never hand the screen over silently — getDisplayMedia() from
        // a compromised page must cost a visible confirm naming the service
        void (async () => {
          const { response } = await dialog.showMessageBox(this.win, {
            type: 'question',
            message: `Share your screen with ${serviceById(id).name}?`,
            detail:
              'The page asked to capture your screen (usually for a call). Your entire primary screen will be visible to it.',
            buttons: ['Share Screen', 'Cancel'],
            defaultId: 1,
            cancelId: 1,
          });
          if (response !== 0) return callback({});
          const sources = await desktopCapturer.getSources({ types: ['screen'] });
          callback(sources[0] ? { video: sources[0] } : {});
        })().catch(() => callback({}));
      },
      { useSystemPicker: true },
    );
    // Chrome sends UA client hints on every secure request; Electron sends
    // none, and that absence alone reads as an embedded browser to Google's
    // OAuth check. Restore them for identity-provider requests (the sign-in
    // popup runs in this same partition) so a Continue-with-Google dialog
    // clears the "this browser may not be secure" wall.
    const hints = clientHintHeaders(app.userAgentFallback, process.platform);
    // the URL filter is the load-bearing part: without it Chromium suspends
    // every request in this partition for a JS round-trip. isIdentityHost then
    // runs on a handful of requests, not all of them (defence in depth).
    ses.webRequest.onBeforeSendHeaders({ urls: identityUrlPatterns() }, (details, cb) => {
      if (isIdentityHost(details.url)) Object.assign(details.requestHeaders, hints);
      cb({ requestHeaders: details.requestHeaders });
    });
    return ses;
  }

  private create(id: ServiceId, kind: LoadKind = 'wake'): WebContentsView {
    const svc = serviceById(id);
    this.configureSession(id);
    const view = new WebContentsView({
      webPreferences: {
        partition: `persist:${id}`,
        preload: join(__dirname, '../preload/service.cjs'),
        contextIsolation: false,
        sandbox: false,
        nodeIntegration: false,
        spellcheck: true,
        // NOTE: backgroundThrottling stays ON by default — disabling it also
        // disables the Page Visibility API, so hidden services think they're
        // visible and stop firing notifications. Their websockets exempt them
        // from Chromium's intensive timer throttling, so recipe polling stays
        // fast enough (measured: 2s cadence while hidden). keepRendered
        // services opt out — they suspend their whole UI when "hidden".
        additionalArguments: [
          `--goetia-service=${id}`,
          `--goetia-webauthn=${webAuthnEnabled() ? 'on' : 'off'}`,
        ],
      },
    });
    const wc = view.webContents;
    wc.setAudioMuted(this.audioMuted(id)); // a fresh view starts unmuted
    wc.setZoomLevel(this.zoomLevel(id));
    if (svc.keepRendered && !KEEP_RENDERED_THROTTLED) wc.setBackgroundThrottling(false);
    wc.setWindowOpenHandler(({ url, disposition }) => {
      const call = isCallPopup(id, url) || isBlankCallPopup(id, url);
      const identity = !call && isIdentityPopup(url);
      debugCalls(
        `window.open from ${id}: "${url}" -> ${
          call ? 'ALLOW call' : identity ? 'ALLOW identity' : 'deny'
        }`,
      );
      // a call is chat: a call-declaring service may open its popup, but the
      // guest window is inert scaffolding — hidden, and never allowed to
      // commit a navigation. It exists so the page keeps a live same-process
      // handle it can script (Chrome parity; Messenger writes into the
      // about:blank popup it just opened, then navigates it). The real call
      // surface opens via adoption in did-create-window below. Guest
      // webPreferences are NOT overridden: about:blank popups ignore the
      // override entirely, and a same-process guest committing a navigation
      // crashes the shared renderer with the opener's Node env pending work
      // (electron#36858 class — reproduced 2026-08-16, SIGSEGV exit 11).
      if (call) {
        return { action: 'allow', overrideBrowserWindowOptions: { show: false } };
      }
      // a sign-in dialog is the other window a chat page may open. It opens
      // on a real https URL, so unlike the blank guest its webPreferences
      // override applies: isolated + sandboxed is a separate process, out of
      // reach of the crash above, and window.opener survives for the
      // callback page's postMessage. Guarded in did-create-window below.
      if (identity) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            backgroundColor: '#0F1115',
            webPreferences: {
              partition: `persist:${id}`,
              contextIsolation: true,
              sandbox: true,
              nodeIntegration: false,
            },
          },
        };
      }
      // only a scripted window.open (features string → new-window) is
      // evidence for the provider table; a target=_blank link click arrives
      // as foreground-tab and is just a link
      if (disposition === 'new-window') {
        const record = this.navAudit.note(`${id}:popup`, url);
        if (record) this.hooks.note('nav', `popup denied: ${record} (${redactUrl(url)})`, id);
      }
      // external links open in the OS browser, never inside Goetia; only
      // web schemes — a hostile page must not reach file:/smb:/custom. Rate
      // limited: Electron ships no popup blocker, so a scripted loop could
      // otherwise spray the OS browser with tabs.
      if (isSafeExternalUrl(url)) this.openExternalThrottled(id, url);
      return { action: 'deny' };
    });
    wc.on('did-create-window', (child, { url }) => {
      child.excludedFromShownWindowsMenu = true;
      child.webContents.setWindowOpenHandler(({ url: popupUrl }) => {
        if (isSafeExternalUrl(popupUrl)) this.openExternalThrottled(id, popupUrl);
        return { action: 'deny' };
      });
      if (isIdentityPopup(url)) {
        this.guardIdentityWindow(id, child);
        void this.seedIdentityPopup(id, child, url, wc);
        return;
      }
      // the call guest never navigates and never spawns: its first call-URL
      // navigation is adopted into a standalone call window, anything else
      // closes it. Closing an idle guest is safe — only an in-process
      // navigation commit races the opener's Node env (see above). will-redirect
      // too: a 302 off the initial URL would otherwise commit in a window that
      // still carries contextIsolation:false and the inherited service preload.
      const guardGuestNav = (e: { preventDefault(): void }, navUrl: string): void => {
        debugCalls(`guest nav on ${id}: "${navUrl}"`);
        e.preventDefault();
        if (isCallPopup(id, navUrl)) {
          this.openCallWindow(id, navUrl);
          return;
        }
        if (isSafeExternalUrl(navUrl)) this.openExternalThrottled(id, navUrl);
        if (!child.isDestroyed()) child.close();
      };
      child.webContents.on('will-navigate', (e, navUrl) => guardGuestNav(e, navUrl));
      child.webContents.on('will-redirect', (e, navUrl) => guardGuestNav(e, navUrl));
      if (DEBUG_CALLS) child.on('closed', () => debugCalls(`guest closed (${id})`));
    });
    wc.on('context-menu', (_e, params) => {
      const items = buildContextMenuTemplate({
        misspelledWord: params.misspelledWord,
        dictionarySuggestions: params.dictionarySuggestions,
        isEditable: params.isEditable,
        editFlags: {
          canCut: params.editFlags.canCut,
          canCopy: params.editFlags.canCopy,
          canPaste: params.editFlags.canPaste,
          canSelectAll: params.editFlags.canSelectAll,
        },
        selectionText: params.selectionText,
        linkURL: params.linkURL,
        imageURL: params.mediaType === 'image' ? params.srcURL : '',
        pageTitle: wc.getTitle(),
        serviceOrigin: new URL(serviceById(id).url).origin,
        pinsFull: this.hooks.pinsFull(),
      });
      if (items.length === 0) return;
      const template = items.map((item) => this.menuItemFor(id, item, wc, params));
      Menu.buildFromTemplate(template).popup({ window: this.win });
    });
    wc.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown') return; // the matcher ignores the rest anyway
      // Goetia's chords win over the page. The page gets a key before the
      // menu and may swallow it (Discord bound the old ⌘⇧H), so a shell chord is
      // taken here — preventDefault also drops the menu accelerator, so the
      // hook runs the command. Repeats: zoom and reload (the reload guard
      // rate-limits a held F5) may repeat; a held ⌘⇧G opens Home once.
      const command = shellCommandFor(input, process.platform, this.hooks.accelerators());
      if (!command) return;
      e.preventDefault();
      if (input.isAutoRepeat && command.kind !== 'zoom' && command.kind !== 'reload') return;
      this.hooks.onShellCommand(command);
    });
    // Navigation containment, enforced. A service view must never carry an
    // unlisted origin, because this view runs unsandboxed with the recipe
    // preload. The refused URL is not dropped, though: ALLOWED_HOSTS cannot
    // enumerate tenant SSO or ADFS hosts, so killing it outright would strand
    // real logins. It goes to a hardened contained window instead, which hands
    // back to this view the moment it reaches an allowed host. The audit still
    // records every refusal so the list can be completed from evidence.
    // Top-level frame only: will-navigate is main-frame by contract, but
    // will-redirect also reports a subframe's 302 — and a login page's
    // third-party iframes are not the view's origin (see shouldContainNavigation).
    const containNavigation = (
      e: { preventDefault(): void },
      url: string,
      isMainFrame: boolean,
    ): void => {
      if (!shouldContainNavigation(id, url, isMainFrame)) return;
      const record = this.navAudit.note(id, url);
      if (record) this.hooks.note('nav', `contained: ${record} (${redactUrl(url)})`, id);
      if (!NAV_ENFORCED) return;
      e.preventDefault();
      // only a web URL earns a contained window; file:/smb:/custom schemes are
      // dropped, and nothing legitimate reaches them from a chat page
      if (isSafeExternalUrl(url)) this.openContainedWindow(id, url);
    };
    wc.on('will-navigate', (e, url, _inPlace, isMainFrame) =>
      containNavigation(e, url, isMainFrame),
    );
    wc.on('will-redirect', (e, url, _inPlace, isMainFrame) =>
      containNavigation(e, url, isMainFrame),
    );
    wc.on('did-finish-load', () => {
      this.unwatchMainRequest(id);
      // re-assert: restarts, hibernation wakes, reloads and purges all
      // land here, and the persisted level must survive every one of them
      wc.setZoomLevel(this.zoomLevel(id));
      this.hooks.onLoadFinished(id);
    });
    wc.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
      if (!isMainFrame || isSameDocument) return;
      this.watchMainRequest(id, wc);
      this.hooks.onNavigate(id, this.mainLoads.claim(id));
    });
    wc.on('render-process-gone', (_e, d) => {
      debugCalls(`service ${id} GONE reason=${d.reason} exit=${d.exitCode}`);
      this.hooks.onCrashed(id, `reason=${d.reason} exit=${d.exitCode}`);
    });
    // a hung page neither crashes nor fails a load, so nothing else says so
    wc.on('unresponsive', () =>
      this.hooks.note('view', withPage(`${id} page unresponsive`, wc.getURL()), id),
    );
    wc.on('responsive', () => this.hooks.note('view', `${id} page responsive again`, id));
    wc.on('enter-html-full-screen', () => this.setFullscreen(id, true));
    wc.on('leave-html-full-screen', () => this.setFullscreen(id, false));
    wc.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
      if (isMainFrame) this.unwatchMainRequest(id);
      if (isMainFrame && code !== -3) {
        this.hooks.onLoadFailed(id, withPage(`${code} ${desc}`, url));
      }
    });
    this.load(id, wc, kind, svc.url);
    this.views.set(id, view);
    // real bounds even while hidden: pages get desktop-class layout and
    // keep-alive click coordinates from getBoundingClientRect stay valid
    const [w, h] = this.win.getContentSize();
    view.setBounds(viewBounds(w, h, this.railPosition()));
    return view;
  }

  /** Open a URL in the OS browser, at most once per second per service, so a
   *  page that scripts a window.open loop cannot spray the browser with tabs —
   *  the view's own popups and those of every window it spawned (sign-in,
   *  call, contained) alike. */
  private openExternalThrottled(id: ServiceId, url: string): void {
    const now = Date.now();
    if (now - (this.lastExternalAt.get(id) ?? 0) < 1_000) return;
    this.lastExternalAt.set(id, now);
    shell.openExternal(url);
  }

  /** A hardened window in the service's partition: isolated, sandboxed, no
   *  preload and no opener, so the signed-in session and the session-level
   *  permission and display-media handlers still apply while the page gets
   *  none of the recipe preload's reach. Both the adopted call surface and a
   *  contained navigation are built on this. */
  private hardenedWindow(id: ServiceId): BrowserWindow {
    return new BrowserWindow({
      width: 1080,
      height: 720,
      backgroundColor: '#0F1115',
      webPreferences: {
        partition: `persist:${id}`,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    });
  }

  /** Somewhere the service view is not allowed to go — most often an SSO host
   *  no static list could name. It opens here instead: same session, none of
   *  the preload. As soon as it lands back on a host the policy allows, the
   *  service view takes the URL over and this window closes, so a login that
   *  detours through an unlisted provider still finishes in the right place.
   *  One per service: a page that spams navigations replaces, never stacks. */
  private openContainedWindow(id: ServiceId, url: string): void {
    const existing = this.containedWindows.get(id);
    if (existing && !existing.isDestroyed()) {
      existing.loadURL(url);
      existing.focus();
      return;
    }
    const win = this.hardenedWindow(id);
    // name the window and pin the title: attacker HTML landing here must not be
    // able to pass itself off as a first-party Goetia surface
    win.setTitle(`Sign-in for ${serviceById(id).name} — Goetia`);
    win.webContents.on('page-title-updated', (e) => e.preventDefault());
    this.containedWindows.set(id, win);
    win.on('closed', () => {
      if (this.containedWindows.get(id) === win) this.containedWindows.delete(id);
    });
    win.webContents.setWindowOpenHandler(({ url: popupUrl }) => {
      if (isSafeExternalUrl(popupUrl)) this.openExternalThrottled(id, popupUrl);
      return { action: 'deny' };
    });
    // did-navigate, not will-navigate: the redirect chain must be allowed to
    // run its course, and only where it actually lands matters
    const handBack = (_e: unknown, landedUrl: string): void => {
      if (!isNavigationAllowed(id, landedUrl)) return;
      const wc = this.views.get(id)?.webContents;
      if (wc && !wc.isDestroyed()) this.load(id, wc, 'hand-back', landedUrl);
      if (!win.isDestroyed()) win.close();
    };
    win.webContents.on('did-navigate', handBack);
    win.webContents.on('did-navigate-in-page', handBack);
    // A redirect hop back onto an allowed host is handed over BEFORE it
    // commits: the callback then runs once, in the view, whose sessionStorage
    // still holds the state/PKCE the login page stashed. Redirects only — a
    // will-navigate may be a POST (Apple's form_post callback, SAML), and a
    // prevented POST re-issued as loadURL would arrive as an empty GET, so
    // plain navigations keep the post-commit hand-back above.
    win.webContents.on('will-redirect', (e, url, _inPlace, isMainFrame) => {
      if (!isMainFrame || !isNavigationAllowed(id, url)) return;
      e.preventDefault();
      handBack(e, url);
    });
    win.loadURL(url);
  }

  /** The adopted call surface: a standalone hardened window (isolated,
   *  sandboxed, no preload, no opener) in the service's own partition, so the
   *  signed-in session and the session-level permission and display-media
   *  handlers apply. Unlike the guest it replaces, it has no Node env to race
   *  and no scripting contract with the opener page. Closed on service
   *  destroy; switching services leaves a call running. */
  private openCallWindow(id: ServiceId, url: string): void {
    debugCalls(`adopting call for ${id}: "${url}"`);
    const call = this.hardenedWindow(id);
    let open = this.callWindows.get(id);
    if (!open) {
      open = new Set();
      this.callWindows.set(id, open);
    }
    open.add(call);
    // a failed load would leave Electron's blank error document on screen,
    // so it is retried once and then the window closes; the ring gets the
    // code either way (lib/call-window-rules.ts)
    let attempts = 0;
    let retry: ReturnType<typeof setTimeout> | null = null;
    const load = (): void => {
      attempts++;
      // did-fail-load below is the handler; the promise only mirrors it
      call.loadURL(url).catch(() => {});
    };
    call.on('closed', () => {
      debugCalls(`call window closed (${id})`);
      if (retry) clearTimeout(retry);
      this.callWindows.get(id)?.delete(call);
    });
    call.webContents.on('did-fail-load', (_e, code, desc, failedUrl, isMainFrame) => {
      const action = callLoadFailureAction({ isMainFrame, code, attempt: attempts });
      if (action === 'ignore') return;
      this.hooks.note('view', withPage(callLoadFailureLine(id, code, desc, action), failedUrl), id);
      if (action === 'close') {
        if (!call.isDestroyed()) call.close();
        return;
      }
      retry = setTimeout(() => {
        retry = null;
        if (!call.isDestroyed()) load();
      }, CALL_RETRY_DELAY_MS);
    });
    // a call window is not a browser: no further popups, and every
    // navigation must stay a call URL or at least on the service's own hosts
    call.webContents.setWindowOpenHandler(({ url: popupUrl }) => {
      if (isSafeExternalUrl(popupUrl)) this.openExternalThrottled(id, popupUrl);
      return { action: 'deny' };
    });
    call.webContents.on('will-navigate', (e, navUrl) => {
      debugCalls(`call window nav on ${id}: "${navUrl}"`);
      if (isCallPopup(id, navUrl) || isNavigationAllowed(id, navUrl)) return;
      e.preventDefault();
      if (isSafeExternalUrl(navUrl)) this.openExternalThrottled(id, navUrl);
      if (!call.isDestroyed()) call.close();
    });
    // Diagnostic-only: never attached unless the flag is on. console-message
    // in particular means every line the call page logs crosses the boundary.
    if (DEBUG_CALLS) {
      call.webContents.on('did-finish-load', () =>
        debugCalls(`call window loaded: ${call.webContents.getURL()}`),
      );
      call.webContents.on('did-navigate', (_e, navUrl, code) =>
        debugCalls(`call window did-navigate ${code}: "${navUrl}"`),
      );
      call.webContents.on('page-title-updated', (_e, title) =>
        debugCalls(`call window title: "${title}"`),
      );
      call.webContents.on('did-fail-load', (_e, code, desc, failedUrl) =>
        debugCalls(`call window FAILED load ${code} "${desc}" ${failedUrl}`),
      );
      call.webContents.on('console-message', (event) =>
        debugCalls(`call js[${event.level}]: ${event.message.slice(0, 300)}`),
      );
      call.webContents.on('render-process-gone', (_e, d) =>
        debugCalls(`call window GONE reason=${d.reason} exit=${d.exitCode}`),
      );
    }
    load();
  }

  /** Map a template descriptor to a native item. Only `open-link` reaches the
   *  outside world, and the builder emits it solely for isSafeExternalUrl
   *  URLs — the same gate as the window-open handler above. */
  private menuItemFor(
    id: ServiceId,
    item: ContextMenuItem,
    wc: WebContents,
    params: ContextMenuParams,
  ): MenuItemConstructorOptions {
    switch (item.kind) {
      case 'suggestion':
        return { label: item.word, click: () => wc.replaceMisspelling(item.word) };
      case 'no-guesses':
        return { label: 'No Guesses Found', enabled: false };
      case 'add-to-dictionary':
        return {
          label: 'Add to Dictionary',
          click: () => wc.session.addWordToSpellCheckerDictionary(item.word),
        };
      case 'edit':
        return {
          label: EDIT_LABELS[item.action],
          enabled: item.enabled,
          click: () => wc[item.action](),
        };
      case 'copy-link':
        return { label: 'Copy Link Address', click: () => clipboard.writeText(item.url) };
      case 'open-link':
        return { label: 'Open Link in Browser', click: () => shell.openExternal(item.url) };
      case 'copy-image':
        return { label: 'Copy Image', click: () => wc.copyImageAt(params.x, params.y) };
      case 'save-image':
        return {
          label: 'Save Image As…',
          click: () => {
            // the label promises a dialog whatever the Downloads setting says
            this.downloads.expectAsk(item.url);
            wc.downloadURL(item.url);
          },
        };
      case 'pin-message':
        return {
          label: item.enabled ? 'Pin Message' : `Pin Message — ${PIN_CAP} max`,
          enabled: item.enabled,
          // pageURL is the document at right-click time — the conversation
          // the selection was read in
          click: () => void this.capturePin(id, wc, item.text, item.href ?? params.pageURL),
        };
      case 'separator':
        return { type: 'separator' };
    }
  }

  /** The Pin Selection shortcut: pin whatever is selected in the service
   *  page. Exists because some sites own right-click (Discord draws its own
   *  menu on messages and swallows ours), so the context menu cannot be the
   *  only way in. The selection is read with executeJavaScript rather than a
   *  preload channel: no new service-side IPC, and the text is treated as
   *  page content downstream either way. */
  /** A window.__goetia hook's answer from the live page — main asks, the
   *  page never pushes. Null with no live view; rejects while the page is
   *  mid-navigation. `hook` is a fixed name, never page data. */
  runPageHook(id: ServiceId, hook: CallsHook): Promise<unknown> | null {
    const wc = this.views.get(id)?.webContents;
    if (!wc || wc.isDestroyed()) return null;
    return wc.executeJavaScript(`globalThis.__goetia?.${hook}?.() ?? null`, true);
  }

  async pinSelection(id: ServiceId): Promise<void> {
    const wc = this.views.get(id)?.webContents;
    if (!wc || wc.isDestroyed() || this.hooks.pinsFull()) return;
    let text: unknown;
    try {
      text = await wc.executeJavaScript('String(document.getSelection() ?? "")', true);
    } catch {
      return; // page is mid-navigation; nothing to pin
    }
    if (typeof text !== 'string' || text.trim() === '' || wc.isDestroyed()) return;
    await this.capturePin(id, wc, text, wc.getURL());
  }

  /** Both capture doors end here: the title is the generic conversation
   *  hint, and the recipe's own handles are fetched from the page — the name
   *  (WhatsApp), the one thing that can later open a thread whose URL is
   *  shared by all, and the canonical thread URL (Slack), for a thread the
   *  document URL never names. */
  private async capturePin(
    id: ServiceId,
    wc: WebContents,
    text: string,
    href: string,
  ): Promise<void> {
    const title = wc.getTitle();
    let conversation: unknown = null;
    let threadHref: unknown = null;
    try {
      [conversation, threadHref] = (await wc.executeJavaScript(
        '[globalThis.__goetia?.conversation?.() ?? null, globalThis.__goetia?.conversationUrl?.() ?? null]',
        true,
      )) as unknown[];
    } catch {
      // page mid-navigation: the title alone will have to do
    }
    if (wc.isDestroyed()) return;
    // a recipe that names the thread by URL (Slack) beats the document URL,
    // which on such a site is the channel; validated at open time like any href
    const pinHref = typeof threadHref === 'string' && threadHref !== '' ? threadHref : href;
    this.hooks.onPinMessage(
      id,
      text,
      pinHref,
      title,
      typeof conversation === 'string' && conversation.trim() !== '' ? conversation : null,
    );
  }

  /** Trusted synthetic click; page-JS clicks are untrusted and e.g. Zalo's
   *  session-activation button ignores them. Input only reaches visible
   *  widgets, so a hidden view is flashed visible underneath the active one
   *  (attached at the bottom of the z-order) for the click. */
  toggleDevTools(id: ServiceId): void {
    const view = this.views.get(id);
    if (view) toggleDetachedDevTools(view.webContents);
  }

  closeDevTools(): void {
    for (const view of this.views.values()) {
      if (!view.webContents.isDestroyed()) view.webContents.closeDevTools();
    }
  }

  trustedClick(id: ServiceId, x: unknown, y: unknown): void {
    const view = this.views.get(id);
    if (!view) return;
    const wc = view.webContents;
    const b = view.getBounds();
    const pt = resolveClickPoint(x, y, wc.getZoomFactor(), { width: b.width, height: b.height });
    if (!pt) return; // non-finite or out-of-view: never fabricate a click
    const hidden = id !== this.activeId;
    // a keep-alive flash must never cover an open shell surface (Home,
    // Settings, switcher): drop it — the next one comes in 30s
    if (hidden && this.overlayOpen()) return;
    if (hidden) {
      if (!this.win.contentView.children.includes(view)) {
        this.win.contentView.addChildView(view, 0);
      }
      view.setVisible(true);
    }
    wc.sendInputEvent({ type: 'mouseDown', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
    if (hidden) {
      const prev = this.clickHideTimers.get(id);
      if (prev !== undefined) clearTimeout(prev);
      this.clickHideTimers.set(
        id,
        setTimeout(() => {
          this.clickHideTimers.delete(id);
          if (view.webContents.isDestroyed()) return;
          view.setVisible(false);
          // symmetric teardown: a flashed hidden view is detached again, so the
          // compositor's child list does not accumulate every service that has
          // ever run a keep-alive click
          if (id !== this.activeId) this.win.contentView.removeChildView(view);
        }, 300),
      );
    }
  }

  /** Muting silences the page as well: the site's own ding is the sound the
   *  mute is really about, and suppressing banners alone left it ringing. The
   *  view's other audio goes with it (calls, voice notes) — setAudioMuted is
   *  per-WebContents, and silence is the whole point of a mute. */
  applyAudioMute(id: ServiceId): void {
    const wc = this.views.get(id)?.webContents;
    if (wc && !wc.isDestroyed()) wc.setAudioMuted(this.audioMuted(id));
  }

  /** Global mute moved: every live view, not just the one that changed. */
  applyAudioMuteAll(): void {
    for (const id of this.views.keys()) this.applyAudioMute(id);
  }

  /** Re-apply the persisted zoom after a View-menu change. */
  applyZoom(id: ServiceId): void {
    const wc = this.views.get(id)?.webContents;
    if (wc && !wc.isDestroyed()) wc.setZoomLevel(this.zoomLevel(id));
  }

  /** Create the view (starts loading, recipes, notifications) without showing
   *  it. `kind` names the first load for the cover, when it is not a wake. */
  ensure(id: ServiceId, kind?: LoadKind): void {
    if (!this.views.has(id)) this.create(id, kind);
  }

  /** `show: false` resolves activation without presenting: the view is
   *  created and z-ordered but stays hidden and unfocused, so a shell
   *  surface (settings, switcher, home) is never buried by it. */
  activate(id: ServiceId, { show = true, kind }: { show?: boolean; kind?: LoadKind } = {}): void {
    const view = this.views.get(id) ?? this.create(id, kind);
    if (this.fullscreenId !== id || !show) this.endFullscreen(this.fullscreenId);
    for (const [otherId, v] of this.views) {
      if (otherId !== id) v.setVisible(false);
    }
    // always re-add: moves the active view to the top of the z-order, so a
    // flashed keep-alive view (attached at index 0) stays covered
    this.win.contentView.addChildView(view);
    view.setVisible(show);
    // a covering loading overlay must outrank the view we just re-added
    this.overlay?.raise();
    this.activeId = id;
    this.layout();
    // keyboard (incl. Tab) goes into the service, not the shell rail
    if (show) view.webContents.focus();
  }

  hideActive(): void {
    if (!this.activeId) return;
    this.endFullscreen(this.activeId);
    this.views.get(this.activeId)?.setVisible(false);
  }

  showActive(): void {
    if (!this.activeId) return;
    const view = this.views.get(this.activeId);
    view?.setVisible(true);
    view?.webContents.focus();
  }

  /** Hand keyboard focus to the active service (restores its inner DOM focus). */
  focusActive(): void {
    if (!this.activeId) return;
    this.views.get(this.activeId)?.webContents.focus();
  }

  destroy(id: ServiceId): void {
    const view = this.views.get(id);
    if (!view) return;
    const t = this.clickHideTimers.get(id);
    if (t !== undefined) {
      clearTimeout(t);
      this.clickHideTimers.delete(id);
    }
    this.endFullscreen(id);
    this.win.contentView.removeChildView(view);
    this.lastRefreshAt.delete(id);
    this.mainLoads.forget(id);
    this.unwatchMainRequest(id);
    this.closeCallWindows(id);
    this.closeIdentityWindows(id);
    this.closeContainedWindow(id);
    this.downloads.detach(id);
    view.webContents.close();
    this.views.delete(id);
    if (this.activeId === id) this.activeId = null;
    this.hooks.onDestroyed(id);
  }

  /** End every call this service has open. A call outlives a service switch —
   *  but not the service being destroyed, and not a login purge: leaving a
   *  call running on credentials the user just wiped is the surprising state
   *  the purge dialog already promised not to leave them in. */
  closeCallWindows(id: ServiceId): void {
    for (const call of this.callWindows.get(id) ?? []) {
      if (!call.isDestroyed()) call.close();
    }
    this.callWindows.delete(id);
  }

  /** Lend the popup the Facebook session Messenger is already signed into, so
   *  a "Continue with Facebook" costs a consent click instead of a password
   *  and a 2FA code.
   *
   *  Timing is the whole problem: setWindowOpenHandler is synchronous and the
   *  child is already fetching the dialog, but every cookie API is async, so
   *  there is no window in which to seed before the first request leaves. The
   *  load is therefore stopped, seeded, and replayed. Re-navigating the same
   *  WebContents keeps window.opener — opener is a property of the browsing
   *  context, not the document — which is the completion path the whole flow
   *  hangs on (2026-08-31 live pass).
   *
   *  The sync gate is load-bearing: once stop() has run the popup is blank
   *  until something re-navigates it, so the decision to interrupt is made
   *  before the first await and the loadURL after it is unconditional. A
   *  popup that fails the gate is never touched. */
  private async seedIdentityPopup(
    id: ServiceId,
    popup: BrowserWindow,
    url: string,
    opener: WebContents,
  ): Promise<void> {
    if (!this.identityShare.maySeed(id, url)) return;
    // read before the await: the opener may navigate while we are seeding
    const httpReferrer = opener.getURL();
    popup.webContents.stop();
    const seeded = await this.identityShare.seed(id, () => !popup.isDestroyed());
    if (popup.isDestroyed()) return;
    debugCalls(`identity popup replay on ${id} (seeded=${seeded}): "${url}"`);
    popup.webContents.loadURL(url, { httpReferrer });
  }

  /** A sign-in popup keeps its opener — the callback page finishes through
   *  postMessage — and is otherwise a contained window: it may roam the
   *  provider's hosts and land on the service's own, and anything else
   *  closes it. Main frame only: an IdP page's subframes are not its origin. */
  private guardIdentityWindow(id: ServiceId, popup: BrowserWindow): void {
    let open = this.identityWindows.get(id);
    if (!open) {
      open = new Set();
      this.identityWindows.set(id, open);
    }
    open.add(popup);
    popup.on('closed', () => {
      debugCalls(`identity popup closed (${id})`);
      this.identityWindows.get(id)?.delete(popup);
      // the opener may still be finishing its arbiter round-trip, so the
      // session goes back after a grace, not on this tick
      this.identityShare.unseedSoon(id);
    });
    const guard = (e: { preventDefault(): void }, url: string, isMainFrame: boolean): void => {
      debugCalls(`identity nav on ${id}: "${url}" (main=${isMainFrame})`);
      if (!isMainFrame || isIdentityHost(url) || isNavigationAllowed(id, url)) return;
      e.preventDefault();
      const record = this.navAudit.note(`${id}:popup`, url);
      if (record) this.hooks.note('nav', `popup contained: ${record} (${redactUrl(url)})`, id);
      if (!popup.isDestroyed()) popup.close();
    };
    popup.webContents.on('will-navigate', (e, url, _inPlace, isMainFrame) =>
      guard(e, url, isMainFrame),
    );
    popup.webContents.on('will-redirect', (e, url, _inPlace, isMainFrame) =>
      guard(e, url, isMainFrame),
    );
    // diagnostic-only, never attached unless the flag is on (see DEBUG_CALLS)
    if (DEBUG_CALLS) {
      popup.webContents.on('did-finish-load', () =>
        debugCalls(`identity popup loaded: ${popup.webContents.getURL()}`),
      );
    }
  }

  /** A sign-in popup belongs to the view that opened it: it survives a
   *  service switch and dies with the service — and with a purge, since it
   *  runs in the partition being wiped. */
  closeIdentityWindows(id: ServiceId): void {
    for (const popup of this.identityWindows.get(id) ?? []) {
      if (!popup.isDestroyed()) popup.close();
    }
    this.identityWindows.delete(id);
  }

  /** A contained navigation belongs to the view that triggered it. Public so
   *  purge can close it: an SSO/login page lives here, in the partition being
   *  wiped, and leaving it open would let it re-establish the erased session. */
  closeContainedWindow(id: ServiceId): void {
    const win = this.containedWindows.get(id);
    if (win && !win.isDestroyed()) win.close();
    this.containedWindows.delete(id);
  }

  /** Every load main asks for goes through here, so the waking cover knows
   *  the navigation it is about to see is one of ours, and which one. */
  private load(id: ServiceId, wc: WebContents, kind: LoadKind, url?: string): void {
    this.mainLoads.mark(id, kind);
    if (url === undefined) wc.reload();
    else wc.loadURL(url);
  }

  reload(id: ServiceId): void {
    const wc = this.views.get(id)?.webContents;
    if (wc && !wc.isDestroyed()) this.load(id, wc, 'restart');
  }

  /** User-initiated reload: return a live service to its chat URL — Goetia
   *  is chat-only, and reload is the way back when a site's own links have
   *  wandered off chat. Re-shows the active view if a failed load hid it.
   *  Dropped while the service is waking, or inside RELOAD_MIN_INTERVAL_MS,
   *  so a spammed ⌘R cannot keep restarting the load it is waiting on.
   *  (Crash auto-reload stays on the current URL — see ResilienceManager.) */
  refresh(id: ServiceId): void {
    const view = this.views.get(id);
    if (!view) return; // hibernated/never-created: nothing to reload
    const now = Date.now();
    if (
      !reloadAllowed({ waking: this.waking(id), lastReloadAt: this.lastRefreshAt.get(id), now })
    ) {
      return;
    }
    this.lastRefreshAt.set(id, now);
    if (this.activeId === id) this.activate(id);
    this.load(id, view.webContents, 'reload', serviceById(id).url);
  }

  /** Banner click, lane B: land the (possibly just-woken) view on the
   *  conversation URL itself. The URL was validated by resolveBannerClick. */
  openConversation(id: ServiceId, url: string): void {
    this.ensure(id);
    const wc = this.views.get(id)?.webContents;
    if (wc && !wc.isDestroyed()) this.load(id, wc, 'wake', url);
  }

  /** Banner, recents or pin click on a live view: route in-page — a loadURL
   *  here would reboot the SPA and raise the waking cover for a thread
   *  switch. The request rides with a MessagePort the preload answers on once
   *  its lane chain settles, so the caller learns whether the open landed.
   *  `url` is set when the document moved and the page reports the same URL
   *  main sees, or when the page reports a recipe-minted URL that validates
   *  like a click-time href (Slack's thread: the document never moves) — the
   *  lesson a shim-only row keeps. Null when the view is gone or never
   *  answered. */
  async openInPage(
    id: ServiceId,
    req: OpenRequest,
  ): Promise<{ lane: OpenLane; url?: string } | null> {
    const wc = this.views.get(id)?.webContents;
    if (!wc || wc.isDestroyed()) return null;
    const before = wc.getURL();
    const { port1, port2 } = new MessageChannelMain();
    const reply = new Promise<ReturnType<typeof parseOpenReply>>((resolve) => {
      const done = (r: ReturnType<typeof parseOpenReply>) => {
        clearTimeout(timer);
        port1.close();
        resolve(r);
      };
      const timer = setTimeout(() => done(null), OPEN_REPLY_TIMEOUT_MS);
      port1.on('message', (e) => done(parseOpenReply(e.data)));
      port1.start();
    });
    wc.postMessage('notification:openConversation', req, [port2]);
    const r = await reply;
    if (!r) return null;
    const after = wc.isDestroyed() ? before : wc.getURL();
    const meta = serviceById(id);
    const learned = learnedUrl({
      before,
      after,
      reported: r.url,
      serviceUrl: meta.url,
      chatPaths: meta.chatPaths,
    });
    return learned ? { lane: r.lane, url: learned } : { lane: r.lane };
  }

  /** Chat only: a link the page tried to follow out of its chat surface in
   *  place. Same validation and per-service throttle as a scripted popup. */
  openExternalFromPage(id: ServiceId, url: string): void {
    if (isSafeExternalUrl(url)) this.openExternalThrottled(id, url);
  }

  layout(): void {
    const [w, h] = this.win.getContentSize();
    const bounds = viewBounds(w, h, this.railPosition());
    // a resize drag schedules a pass every ~16ms, and most recompute the rect
    // every view already holds; create() sets a new view's bounds directly, so
    // skipping here can never leave one unsized
    if (sameBounds(this.lastBounds, bounds)) return;
    this.lastBounds = bounds;
    for (const [id, view] of this.views) {
      view.setBounds(id === this.fullscreenId ? { x: 0, y: 0, width: w, height: h } : bounds);
    }
    this.overlay?.setBounds(bounds);
  }
}
