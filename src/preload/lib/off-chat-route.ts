/** How long after a trusted click a route off chat still counts as that
 *  click's: Instagram's post viewer is a deferred module, so its first push
 *  can land well after the click. */
export const OFF_CHAT_CLICK_WINDOW_MS = 5_000;

/** The other half of `offChatLinkUrl`: a click that leaves chat by SPA route
 *  rather than by anchor. Instagram's shared reel or post is a pressable with
 *  no href that opens its own post viewer at `/p/<code>/` (read from
 *  `IGDMessageListXMAPressableOffMsys` / `PolarisDirectMessagePostModal`,
 *  2026-12-03), so there is nothing to divert at click time and the runner's
 *  snap-back reloaded the inbox. Instead the pushed URL goes to the browser and
 *  history steps back, which closes the in-page viewer. Same guards as the link
 *  divert: chatPaths services only, only from a chat path, only right after a
 *  trusted click. Anything this misses still meets the snap-back. */
export function installOffChatRouteDivert(opts: {
  win: Window;
  chatPaths?: string[];
  open: (url: string) => void;
  now?: () => number;
}): { noteClick: () => void } {
  const { win, chatPaths, open, now = Date.now } = opts;
  let clickedAt = Number.NEGATIVE_INFINITY;
  const noteClick = (): void => {
    clickedAt = now();
  };
  if (!chatPaths || chatPaths.length === 0) return { noteClick };
  const inChat = (u: URL): boolean => chatPaths.some((p) => `${u.pathname}${u.hash}`.startsWith(p));

  // the prototype, not the instance: a router that keeps its own reference to
  // pushState still takes this one
  const proto = (win as Window & typeof globalThis).History.prototype;
  const push = proto.pushState;
  proto.pushState = function (this: History, ...args: Parameters<History['pushState']>) {
    const from = new URL(win.location.href);
    push.apply(this, args);
    if (now() - clickedAt > OFF_CHAT_CLICK_WINDOW_MS) return;
    const to = new URL(win.location.href);
    if (!inChat(from) || inChat(to)) return;
    clickedAt = Number.NEGATIVE_INFINITY; // one click, one divert
    open(to.toString());
    this.back();
  };
  return { noteClick };
}
