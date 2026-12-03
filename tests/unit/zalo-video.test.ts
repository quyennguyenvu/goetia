// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { allowFullscreen } from '../../src/preload/recipes/zalo';

// the viewer's video as Zalo builds it (image-show__video, 2026-11-27 build)
const video = (list: string | null) => {
  const v = document.createElement('video');
  v.controls = true;
  if (list !== null) v.setAttribute('controlslist', list);
  return v;
};

describe("Zalo's viewer video", () => {
  it("gets the browser's fullscreen button back, and nothing else Zalo took off", () => {
    const v = video('nofullscreen nodownload noremoteplayback noplaybackrate');
    allowFullscreen(v);
    expect(v.getAttribute('controlslist')).toBe('nodownload noremoteplayback noplaybackrate');
  });

  it('leaves a video that never lost it', () => {
    const inline = video('nodownload');
    allowFullscreen(inline);
    expect(inline.getAttribute('controlslist')).toBe('nodownload');
    const bare = video(null);
    allowFullscreen(bare);
    expect(bare.hasAttribute('controlslist')).toBe(false);
  });
});
