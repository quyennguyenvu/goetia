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
    expect(clampPan({ scale: 2, x: 500, y: -500 }, 400, 300)).toEqual({
      scale: 2,
      x: 200,
      y: -150,
    });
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
    return {
      left,
      top,
      width: w,
      height: h,
      right: left + w,
      bottom: top + h,
      x: left,
      y: top,
      toJSON() {},
    } as DOMRect;
  };
}

// happy-dom's WheelEvent drops ctrlKey / metaKey from its init; Chromium keeps them
function wheel(init: { deltaY: number; ctrlKey?: boolean; metaKey?: boolean }): WheelEvent {
  const e = new WheelEvent('wheel', {
    deltaY: init.deltaY,
    clientX: 300,
    clientY: 250,
    cancelable: true,
    bubbles: true,
  });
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
  const button = (label: string) =>
    host.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;

  beforeEach(() => {
    document.body.innerHTML = '<div id="host"><img id="photo"></div>';
    host = document.getElementById('host') as HTMLElement;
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
    img.dispatchEvent(
      new PointerEvent('pointerdown', {
        button: 0,
        clientX: 300,
        clientY: 250,
        bubbles: true,
        cancelable: true,
      }),
    );
    img.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 360, clientY: 250, bubbles: true }),
    );
    expect(img.style.transform).toBe('translate(60px, 0px) scale(1.5)');
    img.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 900, clientY: 250, bubbles: true }),
    );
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
    img.dispatchEvent(
      new PointerEvent('pointerdown', {
        button: 0,
        clientX: 300,
        clientY: 250,
        bubbles: true,
        cancelable: true,
      }),
    );
    img.dispatchEvent(new PointerEvent('pointerup', { clientX: 301, clientY: 250, bubbles: true }));
    document.body.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('toggles fit and 200% on double-click', () => {
    img.dispatchEvent(
      new MouseEvent('dblclick', { clientX: 300, clientY: 250, bubbles: true, cancelable: true }),
    );
    expect(scaleOf(img)).toBe(2);
    img.dispatchEvent(
      new MouseEvent('dblclick', { clientX: 300, clientY: 250, bubbles: true, cancelable: true }),
    );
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
