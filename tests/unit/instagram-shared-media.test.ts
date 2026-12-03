// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import instagram, { sharedMediaUrl } from '../../src/preload/recipes/instagram';

type Fiber = { return: Fiber | null; memoizedProps: unknown };

/** A clicked node whose fiber sits `depth` levels below `props`, as React
 *  leaves it on the DOM node (live probe, 2026-12-03: depth 13). */
function clicked(props: unknown, depth = 13): Element {
  document.body.innerHTML = '<div role="button"><div><img id="hit"></div></div>';
  let fiber: Fiber = { return: null, memoizedProps: props };
  for (let i = 0; i < depth; i++) fiber = { return: fiber, memoizedProps: { children: null } };
  const hit = document.getElementById('hit') as Element;
  (hit as unknown as Record<string, Fiber>).__reactFiber$x1y2z3 = fiber;
  return hit;
}

const reel = {
  isReel: true,
  sharedInThread: {},
  shortCode: 'DacwDcCK-4Z',
  targetId: '3935231516907138585',
  targetUrl: 'https://www.instagram.com/reel/DacwDcCK-4Z/?id=3935231516907138585_49446421928',
};

describe('instagram sharedMediaUrl', () => {
  it('is the recipe hook', () => {
    expect(instagram.offChatClickUrl).toBe(sharedMediaUrl);
  });

  // the report: a shared reel opened Instagram's viewer, which flashed
  // before the route divert could send it out
  it('names a shared reel from the pressable’s props', () => {
    expect(sharedMediaUrl(clicked(reel))).toBe('https://www.instagram.com/reel/DacwDcCK-4Z/');
  });

  it('names a shared post', () => {
    expect(sharedMediaUrl(clicked({ ...reel, isReel: false }))).toBe(
      'https://www.instagram.com/p/DacwDcCK-4Z/',
    );
  });

  it('reads the fiber from the nearest node that carries one', () => {
    const hit = clicked(reel);
    const inner = document.createElement('span');
    hit.appendChild(inner);
    expect(sharedMediaUrl(inner)).toBe('https://www.instagram.com/reel/DacwDcCK-4Z/');
  });

  it('leaves a link XMA (no shortCode) to the page', () => {
    expect(
      sharedMediaUrl(clicked({ targetUrl: 'https://example.com/', children: null })),
    ).toBeNull();
  });

  it('leaves a click with no shared media above it alone', () => {
    expect(sharedMediaUrl(clicked({ children: null }))).toBeNull();
    document.body.innerHTML = '<p id="plain">hi</p>';
    expect(sharedMediaUrl(document.getElementById('plain') as Element)).toBeNull();
  });

  it('stops looking past the depth cap', () => {
    expect(sharedMediaUrl(clicked(reel, 60))).toBeNull();
  });

  it('refuses a shortCode that is not one', () => {
    expect(sharedMediaUrl(clicked({ ...reel, shortCode: '../accounts/edit' }))).toBeNull();
  });
});
