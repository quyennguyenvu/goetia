// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  installOffChatRouteDivert,
  OFF_CHAT_CLICK_WINDOW_MS,
} from '../../src/preload/lib/off-chat-route';

const pushState = History.prototype.pushState;
afterEach(() => {
  History.prototype.pushState = pushState;
  vi.restoreAllMocks();
});

function setup(chatPaths: string[] | undefined, at = '/direct/t/123/') {
  window.history.replaceState(null, '', at);
  let t = 1_000;
  const open = vi.fn();
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
  const divert = installOffChatRouteDivert({ win: window, chatPaths, open, now: () => t });
  return { open, back, divert, advance: (ms: number) => (t += ms) };
}

describe('installOffChatRouteDivert', () => {
  // the report: a shared reel in an Instagram DM opens the post viewer at
  // /p/<code>/ by pushState — no anchor — and the snap-back reloaded the inbox
  it('sends a route a click took out of chat to the browser and steps back', () => {
    const { open, back, divert } = setup(['/direct']);
    divert.noteClick();
    window.history.pushState({}, '', '/p/DAbc123/');
    expect(open).toHaveBeenCalledWith(`${window.location.origin}/p/DAbc123/`);
    expect(back).toHaveBeenCalledOnce();
  });

  it('leaves routes inside chat alone', () => {
    const { open, back, divert } = setup(['/direct']);
    divert.noteClick();
    window.history.pushState({}, '', '/direct/t/456/');
    expect(open).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
  });

  it('leaves a route the site took on its own alone', () => {
    const { open, divert, advance } = setup(['/direct']);
    window.history.pushState({}, '', '/p/a/');
    divert.noteClick();
    advance(OFF_CHAT_CLICK_WINDOW_MS + 1);
    window.history.replaceState(null, '', '/direct/t/123/');
    window.history.pushState({}, '', '/p/b/');
    expect(open).not.toHaveBeenCalled();
  });

  it('never takes a page that is not in chat (login, checkpoint)', () => {
    const { open, divert } = setup(['/direct'], '/accounts/login/');
    divert.noteClick();
    window.history.pushState({}, '', '/accounts/onetap/');
    expect(open).not.toHaveBeenCalled();
  });

  it('diverts once per click', () => {
    const { open, divert } = setup(['/direct']);
    divert.noteClick();
    window.history.pushState({}, '', '/p/a/');
    window.history.replaceState(null, '', '/direct/t/123/');
    window.history.pushState({}, '', '/p/b/');
    expect(open).toHaveBeenCalledOnce();
  });

  it('does nothing for a service without chatPaths', () => {
    const { open, divert } = setup(undefined, '/channels/@me');
    divert.noteClick();
    window.history.pushState({}, '', '/store');
    expect(open).not.toHaveBeenCalled();
    expect(History.prototype.pushState).toBe(pushState);
  });
});
