// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { floatingVideo, lendFullscreenControls } from '../../src/preload/recipes/whatsapp';

// the floating player as WhatsApp builds it (WAWebMoveResizeComponent /
// WAWebPipSharedVideoPlayer / WAWebVideoPlayerSurface, 2026-12-01 build,
// checked against a live probe): header, controls and the player are
// siblings, #player is the element WhatsApp sends fullscreen — the controls
// stay behind — and inside it a surface lies over the video. The control row
// opens with the one button that plays, pauses or replays
const PAGE = `
  <div data-testid="move_resize_component" role="application">
    <div><button aria-label="Close"></button></div>
    <div>
      <div>
        <div><button id="toggle" aria-label="Pause"></button></div>
        <div><div data-testid="progressbar"></div></div>
        <div><button aria-label="Full screen"></button></div>
      </div>
    </div>
    <div>
      <div id="player">
        <div><video id="floating"></video><div id="surface"></div></div>
        <div id="stage"></div>
      </div>
    </div>
  </div>
  <div id="viewer"><video id="viewed"></video></div>
`;

let fullscreen: Element | null;
const el = (id: string) => document.getElementById(id) as HTMLElement;

beforeEach(() => {
  document.body.innerHTML = PAGE;
  fullscreen = null;
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => fullscreen,
  });
});

describe('floatingVideo', () => {
  it("names the floating player's video in place of the wrapper WhatsApp asks for", () => {
    expect(floatingVideo(el('player'))).toBe(el('floating'));
  });

  it("leaves the media viewer's request alone: WhatsApp draws its controls there", () => {
    expect(floatingVideo(el('viewer'))).toBeNull();
  });

  it('has nothing to add when the video itself is asked for', () => {
    expect(floatingVideo(el('floating'))).toBeNull();
  });
});

describe('lendFullscreenControls', () => {
  it("gives the floating player's video the browser controls while it is fullscreen", () => {
    fullscreen = el('floating');
    lendFullscreenControls(document);
    expect(el('floating').hasAttribute('controls')).toBe(true);
    // no Download and no native picture-in-picture window in that menu
    expect(el('floating').getAttribute('controlslist')).toContain('nodownload');
    expect(el('floating').hasAttribute('disablepictureinpicture')).toBe(true);
  });

  it('takes them back when fullscreen ends', () => {
    fullscreen = el('floating');
    lendFullscreenControls(document);
    fullscreen = null;
    lendFullscreenControls(document);
    for (const a of ['controls', 'controlslist', 'disablepictureinpicture']) {
      expect(el('floating').hasAttribute(a), a).toBe(false);
    }
  });

  it('lends none under the wrapper: the surface over the video would take every click', () => {
    fullscreen = el('player');
    lendFullscreenControls(document);
    expect(el('floating').hasAttribute('controls')).toBe(false);
  });

  it("leaves the media viewer's video alone", () => {
    fullscreen = el('viewed');
    lendFullscreenControls(document);
    expect(el('viewed').hasAttribute('controls')).toBe(false);
  });

  it('never takes back controls it did not lend', () => {
    el('viewed').setAttribute('controls', '');
    lendFullscreenControls(document);
    expect(el('viewed').hasAttribute('controls')).toBe(true);
  });
});

describe("a pause from the browser's controls", () => {
  let pressed: number;
  const video = () => el('floating') as HTMLVideoElement;
  // the browser pauses the video itself: no script calls pause(), and a click
  // on its control bar never reaches the page (measured, Electron 43)
  const browserPause = () => HTMLMediaElement.prototype.pause.call(video());

  beforeEach(() => {
    pressed = 0;
    // WhatsApp's button answers with a pause() of its own
    el('toggle').addEventListener('click', () => {
      pressed++;
      video().pause();
    });
    fullscreen = el('floating');
    lendFullscreenControls(document);
    void video().play();
  });

  it("is pressed on WhatsApp's own button too, or its player starts the video again", () => {
    browserPause();
    expect(pressed).toBe(1);
  });

  it('is pressed every time, not only the first', () => {
    browserPause();
    void video().play();
    browserPause();
    expect(pressed).toBe(2);
  });

  it("leaves a pause the page's own script made: WhatsApp has its reason on record", () => {
    video().pause();
    expect(pressed).toBe(0);
    // and that one does not excuse the next
    void video().play();
    browserPause();
    expect(pressed).toBe(1);
  });

  it('leaves the pause a video makes when it ends: that button would replay it', () => {
    Object.defineProperty(video(), 'ended', { value: true });
    browserPause();
    expect(pressed).toBe(0);
  });

  it('leaves a pause that is over when it is heard: the seek bar pauses only while held', () => {
    video().dispatchEvent(new Event('pause'));
    expect(pressed).toBe(0);
  });

  it('stops with fullscreen', () => {
    fullscreen = null;
    lendFullscreenControls(document);
    expect(Object.hasOwn(video(), 'pause')).toBe(false);
    browserPause();
    expect(pressed).toBe(0);
  });
});
