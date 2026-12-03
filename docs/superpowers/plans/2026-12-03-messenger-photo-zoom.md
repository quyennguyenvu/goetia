# Messenger Photo Zoom Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (one service: inline, per the user's global rules). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Messenger's photo viewer gets zoom: a magnifier pill under the photo, pinch / ⌘-scroll toward the cursor, drag to pan, double-click to toggle fit.

**Architecture:** A new optional recipe hook `zoomableImage(img)` names the viewer photo and the element the pill lives in; only Messenger declares it. A preload module `src/preload/lib/image-zoom.ts` holds the pure zoom math and `attachZoom(img, host)`, which draws the pill and handles gestures. `service.ts` wires them with one capture-phase `load` listener, beside `onVideo`.

**Tech Stack:** TypeScript, Electron service preload (page world, `contextIsolation: false`), vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-03-messenger-photo-zoom-design.md`

## Global Constraints

- Zoom range: fit (100%) to 800%; percentage relative to fit; buttons step ×1.5 around the photo's centre and disable at the ends.
- Pinch (`wheel` + `ctrlKey`) and ⌘-scroll (`wheel` + `metaKey`) zoom toward the cursor and are `preventDefault`ed; plain scroll is untouched.
- Pan clamp per axis: `|t| ≤ size × (scale − 1) / 2`.
- A drag (past `DRAG_SLOP` px) swallows its following `click` in the capture phase on `window`.
- Double-click: at fit → 200% at the cursor; zoomed → fit. Clicking the percentage → fit.
- A new `load` on the photo resets to fit. Videos get nothing.
- Pill look: background `var(--always-dark-overlay)`, white icons, 36px round buttons; labels "Zoom out", "Zoom in", "Fit to screen" as `aria-label` and `title`.
- No `innerHTML`; build nodes with `createElement` / `createElementNS` / `textContent`.
- No IPC, no main-process change, no tick work, no `MutationObserver`.
- No commits during execution: the user commits only through `/grimoire:seal` at the end.
- Heavy commands (`pnpm test`, `lint`, `typecheck`, `package:mac`) run one at a time, never in parallel.

---

### Task 1: Zoom module

**Files:**

- Create: `src/preload/lib/image-zoom.ts`
- Test: `tests/unit/image-zoom.test.ts`

**Interfaces:**

- Produces: `ZOOM_MAX`, `ZOOM_STEP`, `DRAG_SLOP`, `interface ZoomView { scale; x; y }`, `FIT`, `clampPan(v, w, h): ZoomView`, `zoomAt(v, scale, px, py, w, h): ZoomView` (`px`/`py` relative to the fitted box's centre), `stepScale(scale, dir: 1 | -1): number`, `attachZoom(img: HTMLImageElement, host: HTMLElement): void`.

- [ ] **Step 1: Write the failing test**

`tests/unit/image-zoom.test.ts`:

```ts
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachZoom,
  clampPan,
  FIT,
  stepScale,
  ZOOM_MAX,
  zoomAt,
} from '../../src/preload/lib/image-zoom';

describe('zoom math', () => {
  it('clamps the pan so the photo covers its fitted box', () => {
    expect(clampPan({ scale: 2, x: 500, y: -500 }, 400, 300)).toEqual({ scale: 2, x: 200, y: -150 });
    expect(clampPan({ scale: 2, x: 50, y: 20 }, 400, 300)).toEqual({ scale: 2, x: 50, y: 20 });
  });

  it('keeps the point under the cursor still', () => {
    const v = { scale: 2, x: 40, y: -10 };
    const next = zoomAt(v, 3, 100, 50, 400, 300);
    // image-local point under (100, 50): (p - t) / s
    expect((100 - next.x) / next.scale).toBeCloseTo((100 - v.x) / v.scale);
    expect((50 - next.y) / next.scale).toBeCloseTo((50 - v.y) / v.scale);
  });

  it('returns exactly FIT at or below fit and caps at the maximum', () => {
    expect(zoomAt({ scale: 2, x: 30, y: 30 }, 0.5, 10, 10, 400, 300)).toEqual(FIT);
    expect(zoomAt(FIT, 100, 0, 0, 400, 300).scale).toBe(ZOOM_MAX);
  });

  it('steps by 1.5 and clamps to the range', () => {
    expect(stepScale(1, 1)).toBe(1.5);
    expect(stepScale(1.5, -1)).toBe(1);
    expect(stepScale(1, -1)).toBe(1);
    expect(stepScale(7, 1)).toBe(ZOOM_MAX);
  });
});

// happy-dom lays nothing out: report a 400×300 fitted box at (100, 100),
// moved and scaled by whatever transform the zoom painted
function layOut(img: HTMLImageElement): void {
  img.getBoundingClientRect = () => {
    const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(img.style.transform);
    const [x, y, s] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 1];
    const w = 400 * s;
    const h = 300 * s;
    const left = 300 - w / 2 + x;
    const top = 250 - h / 2 + y;
    return { left, top, width: w, height: h, right: left + w, bottom: top + h, x: left, y: top, toJSON() {} } as DOMRect;
  };
}

// happy-dom's WheelEvent drops ctrlKey / metaKey from its init; Chromium keeps them
function wheel(init: { deltaY: number; ctrlKey?: boolean; metaKey?: boolean }): WheelEvent {
  const e = new WheelEvent('wheel', { deltaY: init.deltaY, clientX: 300, clientY: 250, cancelable: true, bubbles: true });
  Object.defineProperty(e, 'ctrlKey', { value: init.ctrlKey ?? false });
  Object.defineProperty(e, 'metaKey', { value: init.metaKey ?? false });
  return e;
}

function scaleOf(img: HTMLImageElement): number {
  return Number(/scale\(([\d.]+)\)/.exec(img.style.transform)?.[1] ?? 1);
}

describe('attachZoom', () => {
  let host: HTMLElement;
  let img: HTMLImageElement;
  const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

  beforeEach(() => {
    document.body.innerHTML = '<div id="host"><img id="photo"></div>';
    host = document.getElementById('host')!;
    img = document.getElementById('photo') as HTMLImageElement;
    layOut(img);
    attachZoom(img, host);
  });

  it('draws one pill at fit', () => {
    expect(host.querySelectorAll('[data-goetia-zoom]')).toHaveLength(1);
    expect(button('Fit to screen').textContent).toBe('100%');
    expect(button('Zoom out').disabled).toBe(true);
    expect(button('Zoom in').disabled).toBe(false);
    expect(img.style.transform).toBe('');
  });

  it('steps with the buttons and returns to fit from the percentage', () => {
    button('Zoom in').click();
    expect(scaleOf(img)).toBe(1.5);
    expect(button('Fit to screen').textContent).toBe('150%');
    button('Fit to screen').click();
    expect(img.style.transform).toBe('');
  });

  it('zooms on pinch and ⌘-scroll, never on a plain scroll', () => {
    const plain = wheel({ deltaY: -50 });
    img.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(false);
    expect(img.style.transform).toBe('');

    const pinch = wheel({ deltaY: -50, ctrlKey: true });
    img.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    expect(scaleOf(img)).toBeGreaterThan(1);

    const before = scaleOf(img);
    img.dispatchEvent(wheel({ deltaY: -50, metaKey: true }));
    expect(scaleOf(img)).toBeGreaterThan(before);
  });

  it('pans a zoomed photo within bounds and swallows the click after a drag', async () => {
    button('Zoom in').click(); // 1.5: |x| ≤ 400 × 0.5 / 2 = 100
    img.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 300, clientY: 250, bubbles: true, cancelable: true }));
    img.dispatchEvent(new PointerEvent('pointermove', { clientX: 360, clientY: 250, bubbles: true }));
    expect(img.style.transform).toBe('translate(60px, 0px) scale(1.5)');
    img.dispatchEvent(new PointerEvent('pointermove', { clientX: 900, clientY: 250, bubbles: true }));
    expect(img.style.transform).toBe('translate(100px, 0px) scale(1.5)');
    img.dispatchEvent(new PointerEvent('pointerup', { clientX: 900, clientY: 250, bubbles: true }));

    const onClick = vi.fn();
    document.body.addEventListener('click', onClick);
    document.body.click();
    expect(onClick).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 0));
    document.body.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a press that does not move is still a click', () => {
    button('Zoom in').click();
    const onClick = vi.fn();
    document.body.addEventListener('click', onClick);
    img.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 300, clientY: 250, bubbles: true, cancelable: true }));
    img.dispatchEvent(new PointerEvent('pointerup', { clientX: 301, clientY: 250, bubbles: true }));
    document.body.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('toggles fit and 200% on double-click', () => {
    img.dispatchEvent(new MouseEvent('dblclick', { clientX: 300, clientY: 250, bubbles: true, cancelable: true }));
    expect(scaleOf(img)).toBe(2);
    img.dispatchEvent(new MouseEvent('dblclick', { clientX: 300, clientY: 250, bubbles: true, cancelable: true }));
    expect(img.style.transform).toBe('');
  });

  it('resets to fit on the next photo and keeps one pill', () => {
    button('Zoom in').click();
    const next = document.createElement('img');
    layOut(next);
    host.appendChild(next);
    attachZoom(next, host);
    expect(img.style.transform).toBe('');
    expect(button('Fit to screen').textContent).toBe('100%');
    expect(host.querySelectorAll('[data-goetia-zoom]')).toHaveLength(1);
    button('Zoom in').click();
    expect(scaleOf(next)).toBe(1.5);
    expect(img.style.transform).toBe('');
  });

  it('resets when the same image loads a new photo', () => {
    button('Zoom in').click();
    attachZoom(img, host);
    expect(img.style.transform).toBe('');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `corepack pnpm vitest run tests/unit/image-zoom.test.ts`
Expected: FAIL — cannot resolve `../../src/preload/lib/image-zoom`.

- [ ] **Step 3: Write the module**

`src/preload/lib/image-zoom.ts`:

```ts
/** Zoom for a site's photo viewer that has none (Messenger's): a magnifier
 *  pill, pinch / ⌘-scroll toward the cursor, drag to pan, double-click to
 *  toggle fit. The photo is transformed in place; the site never knows. */

export const ZOOM_MAX = 8;
export const ZOOM_STEP = 1.5;
/** Pixels a press may travel and still be a click. */
export const DRAG_SLOP = 4;
// a trackpad pinch sends small deltas, a wheel notch about 100
const WHEEL_RATE = 0.01;
const DOUBLE_CLICK_SCALE = 2;

/** `x`/`y` translate the photo from its fitted position, in CSS pixels. */
export interface ZoomView {
  scale: number;
  x: number;
  y: number;
}

export const FIT: ZoomView = { scale: 1, x: 0, y: 0 };

/** Keep a `w`×`h` fitted photo covering its fitted box at any scale. */
export function clampPan(v: ZoomView, w: number, h: number): ZoomView {
  const mx = (w * (v.scale - 1)) / 2;
  const my = (h * (v.scale - 1)) / 2;
  return { scale: v.scale, x: Math.max(-mx, Math.min(mx, v.x)), y: Math.max(-my, Math.min(my, v.y)) };
}

/** Rescale to `scale`, keeping the photo point under (`px`, `py`) — measured
 *  from the fitted box's centre — where it is. */
export function zoomAt(v: ZoomView, scale: number, px: number, py: number, w: number, h: number): ZoomView {
  const s = Math.max(1, Math.min(ZOOM_MAX, scale));
  if (s === 1) return { ...FIT };
  const k = s / v.scale;
  return clampPan({ scale: s, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
}

export function stepScale(scale: number, dir: 1 | -1): number {
  // rounded: float drift must not leave a photo at 1.0000001, "zoomed"
  return Math.max(1, Math.min(ZOOM_MAX, Math.round(scale * ZOOM_STEP ** dir * 1000) / 1000));
}

interface Zoom {
  img: HTMLImageElement;
  view: ZoomView;
  out: HTMLButtonElement;
  fit: HTMLButtonElement;
  in: HTMLButtonElement;
}

const zooms = new WeakMap<HTMLElement, Zoom>();
const bound = new WeakSet<HTMLImageElement>();

/** Zoom `img`, with the pill in `host`, from fit. Called on every load of a
 *  viewer photo: the next photo — a new element or a new src — starts fitted. */
export function attachZoom(img: HTMLImageElement, host: HTMLElement): void {
  let z = zooms.get(host);
  if (!z) {
    z = build(host, img);
    zooms.set(host, z);
  }
  if (z.img !== img) {
    paint(z.img, FIT);
    z.img = img;
  }
  if (!bound.has(img)) {
    bound.add(img);
    bindImage(z, img);
  }
  set(z, FIT);
}

function set(z: Zoom, v: ZoomView): void {
  z.view = v;
  paint(z.img, v);
  z.fit.textContent = `${Math.round(v.scale * 100)}%`;
  z.out.disabled = v.scale <= 1;
  z.fit.disabled = v.scale <= 1;
  z.in.disabled = v.scale >= ZOOM_MAX;
}

function paint(img: HTMLImageElement, v: ZoomView): void {
  const zoomed = v.scale > 1;
  img.style.transform = zoomed ? `translate(${v.x}px, ${v.y}px) scale(${v.scale})` : '';
  img.style.cursor = zoomed ? 'grab' : '';
}

/** The photo's fitted box: its centre on screen and its unscaled size. */
function fitted(z: Zoom): { cx: number; cy: number; w: number; h: number } {
  const r = z.img.getBoundingClientRect();
  return {
    cx: r.left + r.width / 2 - z.view.x,
    cy: r.top + r.height / 2 - z.view.y,
    w: r.width / z.view.scale,
    h: r.height / z.view.scale,
  };
}

function zoomTo(z: Zoom, scale: number, clientX?: number, clientY?: number): void {
  const f = fitted(z);
  const px = clientX === undefined ? 0 : clientX - f.cx;
  const py = clientY === undefined ? 0 : clientY - f.cy;
  set(z, zoomAt(z.view, scale, px, py, f.w, f.h));
}

function bindImage(z: Zoom, img: HTMLImageElement): void {
  img.addEventListener('pointerdown', (e) => {
    if (z.img !== img || z.view.scale <= 1 || e.button !== 0) return;
    e.preventDefault();
    img.setPointerCapture?.(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, view: z.view };
    let moved = false;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - start.x;
      const dy = m.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
      moved = true;
      img.style.cursor = 'grabbing';
      const f = fitted(z);
      set(z, clampPan({ ...start.view, x: start.view.x + dx, y: start.view.y + dy }, f.w, f.h));
    };
    const up = () => {
      img.removeEventListener('pointermove', move);
      img.removeEventListener('pointerup', up);
      img.removeEventListener('pointercancel', up);
      if (z.view.scale > 1) img.style.cursor = 'grab';
      if (moved) swallowNextClick();
    };
    img.addEventListener('pointermove', move);
    img.addEventListener('pointerup', up);
    img.addEventListener('pointercancel', up);
  });
  img.addEventListener('dragstart', (e) => {
    if (z.view.scale > 1) e.preventDefault();
  });
  img.addEventListener('dblclick', (e) => {
    if (z.img !== img) return;
    e.preventDefault();
    e.stopPropagation();
    if (z.view.scale > 1) set(z, FIT);
    else zoomTo(z, DOUBLE_CLICK_SCALE, e.clientX, e.clientY);
  });
}

// the viewer's backdrop closes it on click, and a drag released over it is
// not a click on it
function swallowNextClick(): void {
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  // a drag released outside the window fires no click: never eat a later one
  setTimeout(() => window.removeEventListener('click', swallow, true), 0);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function magnifier(plus: boolean): SVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
  });
  svg.append(
    svgEl('circle', { cx: '10.5', cy: '10.5', r: '6.5' }),
    svgEl('path', { d: 'M15.5 15.5 20 20' }),
    svgEl('path', { d: plus ? 'M8 10.5h5M10.5 8v5' : 'M8 10.5h5' }),
  );
  return svg;
}

const BUTTON_CSS =
  'width:36px;height:36px;border-radius:18px;border:0;padding:0;margin:0;background:transparent;' +
  'color:inherit;font:inherit;display:grid;place-items:center;cursor:pointer;';

function pillButton(label: string, onPress: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.title = label;
  b.style.cssText = BUTTON_CSS;
  b.addEventListener('click', onPress);
  return b;
}

function build(host: HTMLElement, img: HTMLImageElement): Zoom {
  const pill = document.createElement('div');
  pill.dataset.goetiaZoom = '';
  // facebook's viewer controls: dark overlay token, white icons, 36px circles
  pill.style.cssText =
    'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:2;display:flex;' +
    'align-items:center;gap:2px;padding:4px;border-radius:22px;' +
    'background:var(--always-dark-overlay, rgba(0, 0, 0, 0.4));color:#fff;' +
    'font:600 13px/1 system-ui, sans-serif;user-select:none;';
  const style = document.createElement('style');
  style.textContent =
    '[data-goetia-zoom] button:hover:not(:disabled){background:rgba(255,255,255,0.1)!important}' +
    '[data-goetia-zoom] button:disabled{opacity:0.4;cursor:default!important}';

  const z: Zoom = {
    img,
    view: FIT,
    out: pillButton('Zoom out', () => zoomTo(z, stepScale(z.view.scale, -1))),
    fit: pillButton('Fit to screen', () => set(z, FIT)),
    in: pillButton('Zoom in', () => zoomTo(z, stepScale(z.view.scale, 1))),
  };
  z.out.append(magnifier(false));
  z.in.append(magnifier(true));
  z.fit.style.width = '52px';
  pill.append(style, z.out, z.fit, z.in);
  // the pill's presses are its own, never the viewer's
  for (const type of ['click', 'dblclick']) pill.addEventListener(type, (e) => e.stopPropagation());

  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.append(pill);

  host.addEventListener(
    'wheel',
    (e) => {
      if ((!e.ctrlKey && !e.metaKey) || !z.img.isConnected) return;
      e.preventDefault();
      zoomTo(z, z.view.scale * Math.exp(-e.deltaY * WHEEL_RATE), e.clientX, e.clientY);
    },
    { passive: false },
  );
  return z;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `corepack pnpm vitest run tests/unit/image-zoom.test.ts`
Expected: PASS, all tests in both `describe` blocks.

If the drag test's first `translate(60px, 0px)` reads `translate(60px, -0px)` or similar, the clamp produced `-0`: normalise in `clampPan` with `x: … || 0` (and `y`) rather than loosening the test.

### Task 2: Messenger's hook and fixture

**Gate:** this task needs the user's probe output. Do not start it without that output. The user runs this in the packaged app with a Messenger photo open (`View ▸ Toggle Developer Tools` → Console); it strips every URL, label and text node, so no message content leaves the page:

```js
(() => {
  const d = [...document.querySelectorAll('[role="dialog"]')].find((n) => n.querySelector('img'));
  if (!d) return 'no dialog with an image';
  const box = (n) => { const r = n.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); };
  const imgs = [...d.querySelectorAll('img')].map((img) => {
    const cs = getComputedStyle(img);
    const chain = [];
    for (let n = img.parentElement; n && n !== d.parentElement; n = n.parentElement) {
      const s = getComputedStyle(n);
      chain.push(`${n.tagName.toLowerCase()}${n.getAttribute('role') ? '[role=' + n.getAttribute('role') + ']' : ''}${n.getAttribute('aria-hidden') ? '[aria-hidden]' : ''} pos=${s.position} ovf=${s.overflow} box=${box(n)}`);
    }
    return { fit: cs.objectFit, filter: cs.filter, natural: `${img.naturalWidth}x${img.naturalHeight}`, box: box(img), chain };
  });
  const c = d.cloneNode(true);
  c.querySelectorAll('*').forEach((n) => {
    for (const a of ['src', 'srcset', 'href', 'xlink:href', 'alt', 'aria-label', 'title']) if (n.hasAttribute(a)) n.setAttribute(a, 'x');
    if (n.style && /url\(/.test(n.getAttribute('style') || '')) n.setAttribute('style', 'x');
  });
  const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode()); ) if (t.nodeValue.trim()) t.nodeValue = 'x';
  return JSON.stringify({ dialog: box(d), viewport: `${innerWidth}x${innerHeight}`, imgs, html: c.outerHTML }, null, 1);
})()
```

**Files:**

- Create: `tests/fixtures/messenger-media-viewer.html`
- Modify: `src/preload/recipes/types.ts` (add the hook to `Recipe`, after `onVideo`)
- Modify: `src/preload/recipes/messenger.ts` (declare `zoomableImage`)
- Test: `tests/unit/messenger-zoom.test.ts`

**Interfaces:**

- Consumes: nothing from Task 1.
- Produces: `Recipe.zoomableImage?(img: HTMLImageElement): HTMLElement | null`, declared on the Messenger recipe.

- [ ] **Step 1: Check the probe against the design's assumptions**

From the probe's `imgs` array:

1. Exactly one image has `fit: "contain"` and the large `box`: the photo. The thumbnails and the blurred backdrop must not be `contain`. If another image is `contain`, stop and report — the key needs another structural signal.

Outcome (2026-12-03): the first probe found **no** `role="dialog"`, so two follow-up probes (in the conversation) walked from the largest image and then from the `contain` image. No ancestor carries a role; the photo `x19kjcj4` sits in the viewer's `aria-hidden` aspect-ratio box (`style="--x-aspectRatio: …"`), which replaced the dialog as the key; the first clipping ancestor is the media row, larger than the photo; no `contain` image outside the viewer.
2. Walk the photo's `chain` from the image upward. The first entry with `ovf=hidden` is the host. Its `box` must be larger than the photo's own `box` (the media row, not the photo's frame). If the first hidden ancestor has the photo's size, a zoomed photo would be clipped to its fitted box: stop and report to the user, because that is a design change (an `overflow` override on facebook's node).

- [ ] **Step 2: Write the fixture**

`tests/fixtures/messenger-media-viewer.html`: the probe's `html` (already scrubbed: URLs, labels and text are `x`), wrapped as a page. Its `<head>` holds a `<style>` defining only the atomic classes the hook reads, so happy-dom's `getComputedStyle` answers like Chromium did:

```html
<!doctype html>
<html>
  <head>
    <style>
      /* stylex atomics from facebook's bundle: BaseImage contain, overflow-x/y hidden */
      .x19kjcj4 { object-fit: contain; }
      .x6ikm8r { overflow-x: hidden; }
      .x10wlt62 { overflow-y: hidden; }
    </style>
  </head>
  <body>
    <!-- the probe's "html" value goes here, verbatim -->
  </body>
</html>
```

If the probe shows the photo or the host carrying different classes for those properties, define those instead (find each class's property in the probe's own `chain` values). Replace the `<!-- … -->` line with the probe's `html`; the comment must not remain.

- [ ] **Step 3: Write the failing test**

`tests/unit/messenger-zoom.test.ts`:

```ts
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import messenger from '../../src/preload/recipes/messenger';

function load(name: string): Document {
  document.documentElement.innerHTML = readFileSync(join(__dirname, '../fixtures', `${name}.html`), 'utf8');
  return document;
}

describe('messenger zoomableImage', () => {
  it('names the viewer photo and its media row, and no other image', () => {
    const doc = load('messenger-media-viewer');
    const imgs = [...doc.querySelectorAll('img')];
    expect(imgs).toHaveLength(3); // backdrop, photo, decoy
    const photos = imgs.filter((img) => messenger.zoomableImage?.(img));
    expect(photos).toHaveLength(1);
    const [photo] = photos;
    expect(photo.closest('[style*="--x-aspectRatio"]')).not.toBeNull();
    const host = messenger.zoomableImage?.(photo);
    expect(host?.contains(photo)).toBe(true);
    // the media row: it holds the previous and next buttons
    expect(host?.querySelectorAll(':scope > div [role="button"]')).toHaveLength(2);
  });

  it('ignores an image on a page with no viewer', () => {
    const doc = load('blank');
    const img = doc.createElement('img');
    img.className = 'x19kjcj4';
    doc.body.append(img);
    expect(messenger.zoomableImage?.(img)).toBeNull();
  });
});
```

- [ ] **Step 4: Run it to verify it fails**

Run: `corepack pnpm vitest run tests/unit/messenger-zoom.test.ts`
Expected: FAIL — `photos` has length 0 (the hook does not exist).

- [ ] **Step 5: Add the hook to `Recipe`**

In `src/preload/recipes/types.ts`, after the `onVideo?` member:

```ts
  /** A viewer photo just loaded: the element its zoom pill lives in — the
   *  photo's clipping ancestor — or null when `img` is not one. For a site
   *  whose viewer cannot zoom. Cheap and synchronous. */
  zoomableImage?(img: HTMLImageElement): HTMLElement | null;
```

- [ ] **Step 6: Declare it on Messenger**

In `src/preload/recipes/messenger.ts`, after `css`:

```ts
// beside the other module constants:
// The photo viewer's aspect-ratio box (MWV2MediaViewerAspectRatioContainer,
// live probe 2026-12-03). The viewer is no role=dialog and its classes are
// hashed; this inline variable is the one handle that names it.
const VIEWER_PHOTO_BOX = '[aria-hidden="true"][style*="--x-aspectRatio"]';

// in the recipe, after css:
  // facebook's viewer has no zoom (MWV2MediaViewer: Download, Forward, Close).
  // The host is the media row, the photo's first clipping ancestor: every box
  // below it lets a zoomed photo overflow.
  zoomableImage(img) {
    const win = img.ownerDocument.defaultView;
    if (!win || !img.closest(VIEWER_PHOTO_BOX) || win.getComputedStyle(img).objectFit !== 'contain') return null;
    for (let n = img.parentElement; n; n = n.parentElement) {
      if (win.getComputedStyle(n).overflowX === 'hidden') return n;
    }
    return null;
  },
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `corepack pnpm vitest run tests/unit/messenger-zoom.test.ts tests/unit/recipes.test.ts`
Expected: PASS. `recipes.test.ts` must still pass untouched.

### Task 3: Wire it, document it, verify

**Files:**

- Modify: `src/preload/service.ts` (the `DOMContentLoaded` block, after the `onVideo` listener)
- Modify: `CLAUDE.md` (one bullet in "Product principle: chat ONLY", after the off-chat-link bullet)

**Interfaces:**

- Consumes: `attachZoom(img, host)` from Task 1; `Recipe.zoomableImage` from Task 2.

- [ ] **Step 1: Wire the listener**

In `src/preload/service.ts`, add `import { attachZoom } from './lib/image-zoom';` beside the other `./lib/` imports, then after the `onVideo` block:

```ts
    if (recipe.zoomableImage) {
      // load does not bubble: capture
      document.addEventListener(
        'load',
        (e) => {
          if (!(e.target instanceof HTMLImageElement)) return;
          const host = recipe.zoomableImage?.(e.target);
          if (host) attachZoom(e.target, host);
        },
        true,
      );
    }
```

- [ ] **Step 2: Document the invariant**

In `CLAUDE.md`, after the bullet that starts `- **An off-chat link opens in the OS browser, not in the view**`, add:

```markdown
- **Messenger's photo viewer zooms through Goetia** (2026-12-03, user decision; spec `docs/superpowers/specs/2026-12-03-messenger-photo-zoom-design.md`). facebook's `MWV2MediaViewer` has no zoom — Download, Forward and Close only; its `isImageExpanded` 1.75× state is dead code nothing sets — so the recipe's `zoomableImage(img)` names the viewer photo (the `object-fit: contain` image inside the viewer's aspect-ratio box, the `aria-hidden` div whose inline style sets `--x-aspectRatio`) and its first clipping ancestor, the media row, and `lib/image-zoom.ts` hangs the magnifier pill there and handles pinch / ⌘-scroll, drag and double-click. The viewer is **not** a `role=dialog` (live probe), so never key it on one. The preload finds the photo from one capture-phase `load` listener: no tick work. The keys are structural because facebook's classes are hashed, so a redraw makes the pill silently stop appearing — re-run the spec's probe. `tests/fixtures/messenger-media-viewer.html` is the oracle.
```

- [ ] **Step 3: Run the definition of done, one command at a time**

Run: `corepack pnpm lint` — expected: no errors.
Run: `corepack pnpm typecheck` — expected: no errors.
Run: `corepack pnpm test` — expected: all suites pass.
Run: `npx markdownlint-cli2 CLAUDE.md docs/superpowers/specs/2026-12-03-messenger-photo-zoom-design.md docs/superpowers/plans/2026-12-03-messenger-photo-zoom.md` — expected: 0 issues.

No e2e: nothing in main, IPC or renderer wiring changes.

- [ ] **Step 4: Live look**

A dev run cannot show this: the dev binary has `enableCookieEncryption` off and cannot read the packaged app's Messenger login. Build with `corepack pnpm package:mac`, quit the running Goetia, open the built app from `dist/`, and with the user check in a Messenger chat:

1. Open a photo: the pill shows `⊖ 100% ⊕` under it, ⊖ dimmed.
2. ⊕ steps to 150%, 225%; ⊖ steps back; the percentage returns to fit.
3. Trackpad pinch and ⌘-scroll zoom toward the cursor; a plain two-finger scroll does not zoom.
4. Drag a zoomed photo: it pans and stops at its edges; releasing over the dark backdrop does not close the viewer.
5. Double-click toggles 200% at the cursor and fit.
6. → / ← and a thumbnail open the next photo at fit; Escape and Close still close.
7. A video in the viewer shows no pill.

- [ ] **Step 5: Hand off**

Stop and ask the user to run `/grimoire:seal` to commit the spec, plan and change.
