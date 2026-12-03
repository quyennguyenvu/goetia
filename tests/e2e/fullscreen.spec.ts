import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type ElectronApplication, _electron as electron, expect, test } from '@playwright/test';

const isShell = (p: { url(): string }) =>
  p.url().startsWith('file://') && !p.url().includes('loading.html');

const IDS = [
  'whatsapp',
  'messenger',
  'telegram',
  'discord',
  'zalo',
  'tiktok',
  'shopee',
  'instagram',
  'slack',
  'teams',
];
const ALL_BANISHED = Object.fromEntries(IDS.map((id) => [id, true]));

let app: ElectronApplication;
// a failed case must not leave a fullscreen window behind
test.afterEach(() => app?.close());

/** One service alone summoned: its logged-out page is a stable, real document
 *  on the service origin, which is the origin fullscreen is granted to */
async function launch(id = 'messenger') {
  const profile = mkdtempSync(join(tmpdir(), 'goetia-e2e-fullscreen-'));
  writeFileSync(
    join(profile, 'settings.json'),
    JSON.stringify({ lastActiveId: id, disabled: { ...ALL_BANISHED, [id]: false } }),
  );
  app = await electron.launch({
    args: ['out/main/index.js', '--goetia-e2e', `--goetia-user-data=${profile}`],
  });
  const win =
    app.windows().find(isShell) ?? (await app.waitForEvent('window', { predicate: isShell }));
  await win.waitForLoadState('domcontentloaded');
  // the logged-out redirect has landed — a navigation ends fullscreen by itself
  let last = '';
  await expect
    .poll(
      async () => {
        const url = await app.evaluate(({ webContents }) => {
          const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
          return wc && !wc.isLoading() ? wc.getURL() : '';
        });
        const settled = url !== '' && url === last;
        last = url;
        return settled;
      },
      { intervals: [1_000], timeout: 30_000 },
    )
    .toBe(true);
  return win;
}

/** What main and the page each say, in one read. */
const state = () =>
  app.evaluate(async ({ webContents, BrowserWindow }) => {
    const shell = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().startsWith('file://'),
    );
    if (!shell) throw new Error('no shell');
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
    const view = shell.contentView.children.find(
      (c) => (c as { webContents?: unknown }).webContents === wc,
    );
    const [width, height] = shell.getContentSize();
    return {
      windowFullscreen: shell.isFullScreen(),
      content: { x: 0, y: 0, width, height },
      view: wc && view ? view.getBounds() : null,
      viewVisible: wc && view ? view.getVisible() : false,
      pageFullscreen: wc ? await wc.executeJavaScript('!!document.fullscreenElement') : false,
    };
  });

const inPage = (js: string) =>
  app.evaluate(({ webContents }, code) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
    if (!wc) throw new Error('no service view');
    return wc.executeJavaScript(code, true);
  }, js);

/** The page's own fullscreen call, with the click it needs. A refused request
 *  is dropped without an answer, so the race is what makes it readable. */
const request = (target = 'document.documentElement') =>
  inPage(`Promise.race([
    ${target}.requestFullscreen().then(() => 'entered', (e) => 'rejected: ' + e.message),
    new Promise((r) => setTimeout(() => r('dropped'), 2000)),
  ])`);

async function enterFullscreen() {
  expect(await request()).toBe('entered');
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(true);
}

/** ⌘/Ctrl ⇧ G at the view's `before-input-event` — CDP keys never reach it
 *  (see shortcuts.spec.ts). */
const openHome = () =>
  app.evaluate(({ webContents }) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
    if (!wc) throw new Error('no service view');
    wc.emit(
      'before-input-event',
      { preventDefault() {} },
      {
        type: 'keyDown',
        key: 'G',
        code: 'KeyG',
        meta: process.platform === 'darwin',
        control: process.platform !== 'darwin',
        shift: true,
        alt: false,
        isAutoRepeat: false,
      },
    );
  });

/** The user's Escape: Chromium takes it before the page does. */
const pressEscape = () =>
  app.evaluate(({ webContents }) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
    wc?.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    wc?.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
  });

test('a page that asks for fullscreen gets the whole window, rail included, and Escape gives it back', async () => {
  await launch();
  const before = await state();
  expect(before.view).not.toEqual(before.content); // the rail has its strip

  await enterFullscreen();
  await expect
    .poll(async () => {
      const s = await state();
      return s.view;
    })
    .toEqual((await state()).content);

  await pressEscape();
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await state()).view, { timeout: 10_000 }).toEqual(before.view);
  await expect.poll(async () => (await state()).pageFullscreen).toBe(false);
});

test('opening Home ends a page fullscreen: a hidden page holds nothing', async () => {
  const win = await launch();
  const before = await state();
  await enterFullscreen();

  await openHome();
  await expect.poll(async () => (await state()).viewVisible).toBe(false);
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(false);
  await expect.poll(async () => (await state()).view, { timeout: 10_000 }).toEqual(before.view);

  // a hidden page hears of the exit only once it is shown again
  await win.keyboard.press('Escape'); // Welcome's Escape leaves Home
  await expect.poll(async () => (await state()).viewVisible).toBe(true);
  await expect.poll(async () => (await state()).pageFullscreen, { timeout: 10_000 }).toBe(false);
  expect((await state()).windowFullscreen).toBe(false);
});

test('a service banished while fullscreen gives the window back', async () => {
  const win = await launch();
  await enterFullscreen();

  await win.evaluate((disabled) => {
    (window as unknown as { goetia: { send(c: string, p: unknown): void } }).goetia.send(
      'settings:update',
      { disabled },
    );
  }, ALL_BANISHED);
  await expect.poll(async () => (await state()).view).toBeNull();
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(false);
});

test('a page that is not on screen cannot take the window fullscreen', async () => {
  await launch();
  await openHome();
  await expect.poll(async () => (await state()).viewVisible).toBe(false);

  expect(await request()).toBe('dropped');
  const after = await state();
  expect(after.windowFullscreen).toBe(false);
  expect(after.pageFullscreen).toBe(false);
});

/** WhatsApp's floating player as its code nests it, built in the real
 *  logged-out document: the wrapper it sends fullscreen holds the video under
 *  a surface that takes every click. */
const FLOATER = `(() => {
  const div = (parent, css) => {
    const d = parent.appendChild(document.createElement('div'));
    d.style.cssText = css;
    return d;
  };
  const root = div(document.body, 'position:fixed;left:40px;top:40px;width:320px;height:180px');
  root.dataset.testid = 'move_resize_component';
  const player = div(root, 'position:absolute;inset:0');
  player.id = 'e2e-player';
  const wrap = div(player, 'position:relative;width:100%;height:100%');
  wrap.appendChild(document.createElement('video')).style.cssText = 'display:block;width:100%;height:100%';
  div(wrap, 'position:absolute;inset:0');
})()`;
const FLOATER_STATE = `(() => {
  const video = document.querySelector('#e2e-player video');
  return {
    fullscreen: document.fullscreenElement === video,
    controls: video.hasAttribute('controls'),
    underPointer: document.elementFromPoint(innerWidth / 2, innerHeight / 2) === video,
  };
})()`;

test("WhatsApp's floating player goes fullscreen as its video, with the browser's controls", async () => {
  await launch('whatsapp');
  await inPage(FLOATER);

  // what WhatsApp calls: fullscreen on the wrapper
  expect(await request("document.getElementById('e2e-player')")).toBe('entered');
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(true);
  await expect
    .poll(() => inPage(FLOATER_STATE), { timeout: 10_000 })
    .toEqual({ fullscreen: true, controls: true, underPointer: true });

  await pressEscape();
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(false);
  await expect
    .poll(() => inPage(FLOATER_STATE), { timeout: 10_000 })
    .toEqual({ fullscreen: false, controls: false, underPointer: false });
});

/** The floating window's control row, a stream to play, and WhatsApp's player
 *  as its autoplay rule behaves: it starts a paused video again unless its
 *  own button made the pause. */
const PLAYING = `(async () => {
  const root = document.querySelector('[data-testid="move_resize_component"]');
  const video = root.querySelector('video');
  const child = (parent, tag = 'div') => parent.appendChild(document.createElement(tag));
  const row = child(child(root));
  const toggle = child(child(row), 'button');
  child(child(row)).dataset.testid = 'progressbar';
  window.e2e = { pressed: 0, heardAfter: null };
  // WhatsApp's button answers with a pause() of its own
  toggle.addEventListener('click', () => {
    window.e2e.pressed++;
    video.pause();
  });
  video.addEventListener('pause', () => {
    window.e2e.heardAfter = window.e2e.pressed;
    setTimeout(() => window.e2e.pressed || video.play(), 0);
  });
  const canvas = document.createElement('canvas');
  const paint = () => canvas.getContext('2d').fillRect(0, 0, 1 + (Date.now() % 9), 1);
  paint();
  setInterval(paint, 50);
  video.muted = true;
  video.srcObject = canvas.captureStream();
  await video.play();
})()`;
const PAUSE_STATE = `({
  paused: document.querySelector('#e2e-player video').paused,
  pressed: window.e2e.pressed,
  heardAfter: window.e2e.heardAfter,
})`;

const PARTS = {
  'pause button': '-webkit-media-controls-play-button',
  'fullscreen button': '-webkit-media-controls-fullscreen-button',
};

/** The user's click: anywhere on the video, or on one of the browser's own
 *  buttons — inside the video's controls, where only the debugger can find
 *  it and whose click the page never sees. */
const click = (spot: keyof typeof PARTS | 'centre') =>
  app.evaluate(
    async ({ webContents }, part) => {
      const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith('https://'));
      if (!wc) throw new Error('no service view');
      let [x, y] = await wc.executeJavaScript('[innerWidth, innerHeight].map((n) => n >> 1)');
      // the control bar shows only under a pointer that moved
      wc.sendInputEvent({ type: 'mouseMove', x, y });
      wc.sendInputEvent({ type: 'mouseMove', x: x + 4, y: y + 4 });
      if (part) {
        type Node = {
          nodeId: number;
          nodeName: string;
          attributes?: string[];
          children?: Node[];
          shadowRoots?: Node[];
        };
        const has = (n: Node, name: string, value?: string) => {
          const i = n.attributes?.findIndex((a, at) => at % 2 === 0 && a === name) ?? -1;
          return i >= 0 && (value === undefined || n.attributes?.[i + 1] === value);
        };
        const find = (n: Node, hit: (n: Node) => boolean): Node | undefined =>
          hit(n)
            ? n
            : [...(n.children ?? []), ...(n.shadowRoots ?? [])].reduce<Node | undefined>(
                (found, c) => found ?? find(c, hit),
                undefined,
              );
        if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
        for (let tries = 0; ; tries++) {
          const { root } = await wc.debugger.sendCommand('DOM.getDocument', {
            depth: -1,
            pierce: true,
          });
          const video = find(root, (n) => n.nodeName === 'VIDEO' && has(n, 'controls'));
          // the first in the tree: the overflow menu holds a twin of every control
          const button = video && find(video, (n) => has(n, 'pseudo', part));
          try {
            const { model } = await wc.debugger.sendCommand('DOM.getBoxModel', {
              nodeId: button?.nodeId,
            });
            [x, y] = [
              (model.content[0] + model.content[4]) >> 1,
              (model.content[1] + model.content[5]) >> 1,
            ];
            break;
          } catch (e) {
            // no box until the bar has faded in
            if (tries === 30) throw e;
            await new Promise((r) => setTimeout(r, 100));
          }
        }
        wc.debugger.detach();
        wc.sendInputEvent({ type: 'mouseMove', x, y });
      }
      wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    },
    spot === 'centre' ? null : PARTS[spot],
  );

for (const spot of ['pause button', 'centre'] as const) {
  test(`a pause in the floating player's fullscreen reaches WhatsApp's own button before its player hears of it: ${spot}`, async () => {
    await launch('whatsapp');
    await inPage(FLOATER);
    await inPage(PLAYING);
    expect(await request("document.getElementById('e2e-player')")).toBe('entered');
    await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(true);
    await expect
      .poll(() => inPage(FLOATER_STATE), { timeout: 10_000 })
      .toEqual({ fullscreen: true, controls: true, underPointer: true });
    expect(await inPage(PAUSE_STATE)).toEqual({ paused: false, pressed: 0, heardAfter: null });

    await click(spot);
    await expect
      .poll(() => inPage(PAUSE_STATE), { timeout: 5_000 })
      .toEqual({ paused: true, pressed: 1, heardAfter: 1 });
  });
}

/** A video as Zalo's viewer builds it (image-show__video, 2026-11-27 build):
 *  the browser's controls, asked for no fullscreen button. */
const ZALO_VIDEO = `(async () => {
  const div = (parent, name) => {
    const d = parent.appendChild(document.createElement('div'));
    d.className = name;
    return d;
  };
  const viewer = div(div(document.body, 'media-viewer__body__left'), 'mediaViewerMain');
  const video = viewer.appendChild(document.createElement('video'));
  video.id = 'e2e-video';
  video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;background:#000';
  video.controls = true;
  video.setAttribute('controlslist', 'nofullscreen nodownload noremoteplayback noplaybackrate');
  video.disablePictureInPicture = true;
  video.muted = true;
  const canvas = document.createElement('canvas');
  const paint = () => canvas.getContext('2d').fillRect(0, 0, 1 + (Date.now() % 9), 1);
  paint();
  setInterval(paint, 50);
  video.srcObject = canvas.captureStream();
  await video.play();
})()`;
/** And the rule its stylesheet hides that button with a second time
 *  (web-startup css, same build). */
const ZALO_RULE =
  '.media-viewer__body__left .mediaViewerMain video::-webkit-media-controls-fullscreen-button{display:none}';

test("Zalo's viewer video gets the browser's fullscreen button back, and the button works", async () => {
  await launch('zalo');
  // logged out, Zalo sends the view to id.zalo.me, another origin, where
  // fullscreen is rightly refused; nginx's 404 is a script-free document on
  // chat.zalo.me, the origin a signed-in user is on
  await app.evaluate(({ webContents }) =>
    webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith('https://'))
      ?.loadURL('https://chat.zalo.me/goetia-e2e'),
  );
  await app.evaluate(
    ({ webContents }, rule) =>
      webContents
        .getAllWebContents()
        .find((w) => w.getURL().startsWith('https://'))
        ?.insertCSS(rule),
    ZALO_RULE,
  );
  await inPage(ZALO_VIDEO);
  await expect
    .poll(() => inPage("document.getElementById('e2e-video').getAttribute('controlslist')"))
    .toBe('nodownload noremoteplayback noplaybackrate');

  await click('fullscreen button');
  await expect.poll(async () => (await state()).windowFullscreen, { timeout: 10_000 }).toBe(true);
  expect(await inPage("document.fullscreenElement === document.getElementById('e2e-video')")).toBe(
    true,
  );
});
