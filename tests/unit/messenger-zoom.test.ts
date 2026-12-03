// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import messenger from '../../src/preload/recipes/messenger';

function load(name: string): Document {
  document.documentElement.innerHTML = readFileSync(
    join(__dirname, '../fixtures', `${name}.html`),
    'utf8',
  );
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
