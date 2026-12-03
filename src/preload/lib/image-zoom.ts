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
  return {
    scale: v.scale,
    x: Math.max(-mx, Math.min(mx, v.x)),
    y: Math.max(-my, Math.min(my, v.y)),
  };
}

/** Rescale to `scale`, keeping the photo point under (`px`, `py`) — measured
 *  from the fitted box's centre — where it is. */
export function zoomAt(
  v: ZoomView,
  scale: number,
  px: number,
  py: number,
  w: number,
  h: number,
): ZoomView {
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
