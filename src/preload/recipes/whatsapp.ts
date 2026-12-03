import { nameKey } from '../../shared/name-key';
import type { Counts } from '../../shared/types';
import { nameMatches } from '../lib/conversation-open';
import { textWithEmoji } from './emoji-text';
import { visiblyPresent } from './ready';
import { press, walkPages } from './row-helpers';
import { unreadFromTitle } from './title';
import type { Recipe } from './types';

export interface WhatsAppChat {
  unreadCount?: number;
  archive?: boolean;
  muteExpiration?: number;
  isAutoMuted?: boolean;
}

/** Unread from the page's own chat DB, after ferdium-recipes/whatsapp — except
 *  that a muted chat is not counted at all, where ferdium made it indirect.
 *  Muted is any non-zero muteExpiration, WhatsApp's own rule
 *  (WAWebMuteGetters.getIsMuted); a timed mute writes 0 back when it ends. */
export function countWhatsAppChats(chats: WhatsAppChat[]): Counts {
  let direct = 0;
  for (const chat of chats) {
    const unread = chat.unreadCount ?? 0;
    if (unread <= 0 || chat.archive) continue;
    if ((chat.muteExpiration ?? 0) !== 0 || chat.isAutoMuted) continue;
    direct += unread;
  }
  return { direct, indirect: 0 };
}

let db: IDBDatabase | null = null;
let lastProbeAt = 0;
/** When no model-storage DB exists yet (logged out, fresh profile), the probe
 *  below would otherwise run every tick forever. A login creates the DB later
 *  in the same document, so the negative result is not cached outright — just
 *  rate-limited to a re-probe every 30s. */
const PROBE_MIN_INTERVAL_MS = 30_000;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (db) return resolve(db);
    if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') {
      return resolve(null);
    }
    const now = Date.now();
    if (now - lastProbeAt < PROBE_MIN_INTERVAL_MS) return resolve(null);
    lastProbeAt = now;
    indexedDB
      .databases()
      .then((dbs) => {
        if (!dbs.some((d) => d.name === 'model-storage')) return resolve(null);
        const req = indexedDB.open('model-storage');
        req.onsuccess = () => {
          db = req.result;
          db.onversionchange = () => {
            db?.close();
            db = null;
          };
          resolve(db);
        };
        req.onerror = () => resolve(null);
      })
      .catch(() => resolve(null));
  });
}

function readChats(database: IDBDatabase): Promise<WhatsAppChat[]> {
  return new Promise((resolve, reject) => {
    const store = database.transaction('chat', 'readonly').objectStore('chat');
    const q = store.getAll();
    q.onsuccess = () => resolve(q.result as WhatsAppChat[]);
    q.onerror = () => reject(q.error);
  });
}

/** The open chat's name, from the conversation header's chat-title span
 *  (live DOM, 2026-08-27 dump). It carries no title attribute — the
 *  span[title] beside it is the member list, which is what the first cut
 *  pinned. web.whatsapp.com has no per-thread URL and titles itself only
 *  "WhatsApp", so this is the one handle a pin can keep. Emoji in the name
 *  are `<img alt>` here but raw text in the row's title, so they are read
 *  back from the alt or the pin never matches its row. */
export function whatsAppConversation(doc: Document): string | null {
  const span =
    doc.querySelector('#main header [data-testid="conversation-info-header-chat-title"]') ??
    doc.querySelector('#main header [role="button"] span[dir="auto"]');
  const name = span ? textWithEmoji(span) : '';
  return name === '' ? null : name;
}

/** What WhatsApp's banner titler prints for an emoji it has no glyph for
 *  (WAWebEmoji.normalizeAllEmojis, read from the live bundle 2026-09-22). */
const UNKNOWN_EMOJI = '\u25A1';
/** One emoji as the row's raw title spells it: a pictograph with its skin
 *  tone or ZWJ-joined companions, a flag pair, or a keycap. */
const EMOJI =
  String.raw`(?:\p{Extended_Pictographic}(?:[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic})*` +
  String.raw`|\p{Regional_Indicator}{2}|[0-9#*]\u20E3)`;

/** Whether a chat-list row titled `title` is the chat the banner called
 *  `name`. The banner title is WhatsApp's rendering: every emoji it knows in
 *  its qualified form (nameMatches absorbs that) and every emoji it does not
 *  as "□", which here stands in for exactly one emoji in the row — never for
 *  text, so "Family □" still cannot open "Family chat". */
export function whatsAppNameMatches(title: string, name: string): boolean {
  if (nameMatches(title, name)) return true;
  if (!name.includes(UNKNOWN_EMOJI)) return false;
  const pattern = nameKey(name)
    .split(UNKNOWN_EMOJI)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join(EMOJI);
  return new RegExp(`^${pattern}$`, 'u').test(nameKey(title));
}

/** Rows in view carry the name in the span[title] of cell-frame-title; the
 *  message preview beneath is a span[title] too, so the search is scoped to
 *  the title cell. The press is replayed as mousedown → mouseup → click on
 *  the name itself: the handler may sit on any wrapper between it and the
 *  row, and a bubbling event crosses all of them. */
function clickRow(doc: Document, name: string): boolean {
  for (const row of doc.querySelectorAll('#pane-side [role="row"], #pane-side [role="listitem"]')) {
    const span =
      row.querySelector('[data-testid="cell-frame-title"] span[title]') ??
      row.querySelector('span[dir="auto"][title]');
    if (!span || !whatsAppNameMatches(span.getAttribute('title')?.trim() ?? '', name)) continue;
    press(doc, span);
    return true;
  }
  return false;
}

/** Pages of the chat list walked before a name is declared gone — ~8 rows a
 *  page, so several hundred chats; bounded so a miss costs seconds, not a hang. */
const SCROLL_MAX_PAGES = 80;

/** Click the chat-list row named `name`. The list is virtualized — only the
 *  rows in view exist in the DOM — so a name with no row is walked for: the
 *  pane is scrolled from the top a page at a time, each page given a moment
 *  to render, until the row appears or the bottom is reached. A miss puts the
 *  pane back where it was. False when no row carries the name (archived,
 *  renamed, or beyond the page cap) — the caller decides then. */
export async function openWhatsAppConversation(
  doc: Document,
  name: string,
  opts: { settle?: () => Promise<void>; maxPages?: number } = {},
): Promise<boolean> {
  if (clickRow(doc, name)) return true;
  const pane = doc.querySelector('#pane-side') as HTMLElement | null;
  if (!pane || pane.clientHeight <= 0) return false;
  const found = await walkPages(
    pane,
    () => clickRow(doc, name),
    opts.maxPages ?? SCROLL_MAX_PAGES,
    opts.settle,
  );
  return found === true;
}

const FLOATER = '[data-testid="move_resize_component"]';
const LENT = 'data-goetia-controls';

/** WhatsApp draws fullscreen controls for its media viewer only. The floating
 *  player's sit beside the wrapper it sends fullscreen, not inside it
 *  (WAWebPipSharedVideoPlayer, 2026-12-01 build), so its video filled the
 *  screen with nothing to pause it. The video goes fullscreen alone instead,
 *  as a browser sends one: the wrapper would bring along the surface that
 *  lies over the video (WAWebVideoPlayerSurface) and takes every click. */
export function floatingVideo(el: Element): Element | null {
  return el.closest(FLOATER) ? el.querySelector('video') : null;
}

/** The one button that plays, pauses or replays, first in the floating
 *  window's control row. */
const TOGGLE =
  ':scope > div:not(:has(video)) > div:has([data-testid="progressbar"]) > div:first-child :is(button, [role="button"])';
let scripted = false;

/** WhatsApp's player starts a paused video again unless the pause is on its
 *  record as the user's (the wa_web autoplay rules, 2026-12-01 build), and one
 *  made with the browser's controls reaches it with no reason at all. So a
 *  pause no script asked for is pressed on WhatsApp's own button too — the
 *  pause is the only sign: the browser keeps a click on its control bar from
 *  the page. Capture: the button pauses only until the player hears this
 *  event — after it, it plays. */
function ownPause(e: Event): void {
  const video = e.target as HTMLVideoElement;
  const own = scripted;
  scripted = false;
  // ended: the button would replay. Playing again: the seek bar's pause, over already
  if (own || video.ended || !video.paused) return;
  video.closest(FLOATER)?.querySelector<HTMLElement>(TOGGLE)?.click();
}

function watchPause(video: HTMLVideoElement, on: boolean): void {
  if (on) {
    scripted = false;
    video.pause = function () {
      if (!this.paused) scripted = true;
      HTMLMediaElement.prototype.pause.call(this);
    };
    video.addEventListener('pause', ownPause, true);
  } else {
    delete (video as Partial<HTMLVideoElement>).pause;
    video.removeEventListener('pause', ownPause, true);
  }
}

/** The browser's own controls for that video until fullscreen ends — without
 *  Download or its picture-in-picture window. */
export function lendFullscreenControls(doc: Document): void {
  const el = doc.fullscreenElement;
  const video = el instanceof HTMLVideoElement && el.closest(FLOATER) ? el : null;
  for (const lent of doc.querySelectorAll<HTMLVideoElement>(`video[${LENT}]`)) {
    if (lent === video) continue;
    for (const a of ['controls', 'controlslist', 'disablepictureinpicture', LENT]) {
      lent.removeAttribute(a);
    }
    watchPause(lent, false);
  }
  if (!video || video.hasAttribute('controls')) return;
  video.setAttribute('controls', '');
  video.setAttribute('controlslist', 'nodownload noremoteplayback');
  video.setAttribute('disablepictureinpicture', '');
  video.setAttribute(LENT, '');
  watchPause(video, true);
}

const whatsapp: Recipe = {
  id: 'whatsapp',
  intervalMs: 2000,
  conversation: whatsAppConversation,
  openConversation: openWhatsAppConversation,
  fullscreenTarget: floatingVideo,
  onFullscreenChange: lendFullscreenControls,
  // WhatsApp's own floating video player, repaired — not chrome, nothing is
  // hidden. It is as wide as its video (186px for a portrait one) while its
  // control row needs 236px, so Full screen hangs off the edge; and its 40px
  // Close sits in a header that shows 28px, the rest painted under the video
  // (WAWebMoveResizeComponent / WAWebPipVideoControls, 2026-12-01 build).
  // The buttons are scaled to the panel they are in, Close to the header, and
  // the seek bar — squeezed to nothing between them — gets the line above
  // (user decision, 2026-12-02). Only the test ids written out in WhatsApp's
  // markup exist live: its buttons and icons take theirs as a prop that
  // renders nothing, so Close is "the button in the first panel, which holds
  // neither video nor controls".
  css: `
    [data-testid="move_resize_component"] > div:first-child:not(:has(video, [data-testid="progressbar"])) :is(button, [role="button"]) {
      top: 0 !important;
      inset-inline-end: 3px !important;
      zoom: 0.7 !important;
    }
    [data-testid="move_resize_component"] > div:not(:has(video)):has([data-testid="progressbar"]) {
      container-type: inline-size !important;
    }
    [data-testid="move_resize_component"] > div:not(:has(video)) > div:has([data-testid="progressbar"]) {
      flex-wrap: wrap !important;
    }
    [data-testid="move_resize_component"] > div:not(:has(video)) > div:has([data-testid="progressbar"]) > div:has([data-testid="progressbar"]) {
      order: -1 !important;
      flex: 1 1 100% !important;
      min-height: 20px !important;
    }
    [data-testid="move_resize_component"] > div:not(:has(video)) > div:has([data-testid="progressbar"]) > div:not(:has([data-testid="progressbar"])) {
      zoom: min(1, calc(100cqw / 194px)) !important;
    }
    [data-testid="move_resize_component"] > div:not(:has(video)) > div:has([data-testid="progressbar"]) > div:first-child {
      margin-inline-end: auto !important;
    }
  `,
  // #pane-side (chat-list pane) mounts only after the logo+progress boot
  // screen finishes
  ready(doc) {
    return visiblyPresent(doc, doc.querySelector('#pane-side'));
  },
  async count(doc) {
    const database = await openDb();
    if (!database) return { direct: unreadFromTitle(doc.title), indirect: 0 };
    return countWhatsAppChats(await readChats(database));
  },
  // the chat-list pane backs the DB the count reads: a quiet pane means a
  // quiet store, so the runner may skip the full getAll() until a row moves.
  // Null while logged out/booting (#pane-side absent) → count every tick.
  watch(doc) {
    return doc.querySelector('#pane-side');
  },
};
export default whatsapp;
