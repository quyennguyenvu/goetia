# Messenger photo zoom — design

Date: 2026-12-03. Status: approved in brainstorm 2026-12-03 (user decisions, same day); not implemented. Scope: Messenger's photo viewer gets zoom — magnifier buttons in a pill under the photo, pinch / ⌘-scroll toward the cursor, drag to pan, double-click to toggle fit — so a photo can be inspected the way the other services' viewers already allow.

## Problem

Messenger's photo viewer cannot zoom, and Goetia is not hiding anything. Read from the live bundle (build cached 2026-11-25):

- `MWV2MediaViewerControls.react` renders exactly four controls: an optional `cr:9742` slot, Download, Forward, Close. No zoom.
- `MWV2MediaViewerItemImage.react` draws the photo through `BaseImage.react` at `width/height: 100%`, `objectFit: "contain"` — always fitted, no click or wheel handler.
- facebook keeps a dead "expanded" state (`isImageExpanded`, `IMAGE_EXPANSION_FACTOR` 1.75 in `MWV2MediaViewerDimensions`, applied as `scale3d` by `MWV2MediaViewerAspectRatioContainer.react`), but nothing in the viewer sets it true — only Escape sets it false (`MWChatAttachmentMediaNavigationHotkeys.react`). It cannot be borrowed.

The recipe's `[role="banner"]` rule does not touch the viewer. ⌘+ page zoom does not help: the photo stays fitted to the viewport. Electron's pinch (visual) zoom was offered and declined — the user wants the viewer itself to zoom, consistent with the other services.

## Threat model

Small. Everything lives in the service preload, which already runs in the page's world (`contextIsolation: false`).

- **No IPC, no main-side change, no permission.** The page cannot reach anything through the zoom it could not reach before.
- **The page can tamper with the pill.** It shares the world; at worst it breaks zoom, which only it is showing.
- **No markup from strings.** The pill and its SVG icons are built with `createElement` / `createElementNS` and `textContent`; no `innerHTML`.

## Design

### Hook

`Recipe.zoomableImage?(img: HTMLImageElement): Element | null` — given an image that just loaded, the element the zoom pill should live in, or null when it is not a viewer photo. Cheap and synchronous, like `onVideo`. All Messenger DOM knowledge stays in `recipes/messenger.ts`.

Messenger's answer keys on structure only (facebook's classes are hashed): the image sits inside the viewer's aspect-ratio box — `MWV2MediaViewerAspectRatioContainer.react`, an `aria-hidden` div whose inline style sets `--x-aspectRatio` — and is drawn `object-fit: contain`; one `getComputedStyle` per such image load, never a sweep. The viewer is **not** a `role="dialog"` (live probe 2026-12-03: no ancestor of the photo carries a role), which is why the first key was replaced. The blurred backdrop (`FDSBlurredBackgroundImage.react`, `object-fit: cover`, outside the aspect box) and any chat image must answer null. The host is the photo's first clipping ancestor: the media row (`overflow: hidden` on both axes, already `position: relative`, the full window width, holding the previous / next buttons); every box between it and the photo lets a zoomed photo overflow, so the zoom fills the row. The pill sits at the row's bottom centre and leaves with the viewer.

### Wiring

`service.ts`, beside `onVideo`: when the recipe declares the hook, one capture-phase `load` listener on `document` (load does not bubble) hands each `HTMLImageElement` to the hook and, on a host, calls `attachZoom(img, host)`. No tick work, no observer.

### Module

`src/preload/lib/image-zoom.ts`:

- **Pure math**, exported for tests: zoom toward a point, button stepping, pan clamping.
- **`attachZoom(img, host)`**: builds the pill once per host, binds gestures to the image, and resets to fit on every call (a new photo is a new `load`).

### Behaviour

- **Range.** Fit (100%) to 800%, the percentage relative to fit. ⊖ / ⊕ step ×1.5 around the photo's centre and disable at the ends.
- **Pinch and ⌘-scroll** zoom toward the cursor. Chromium reports a trackpad pinch as `wheel` with `ctrlKey`; ⌘-scroll is `wheel` with `metaKey`. Both are `preventDefault`ed so neither reaches Goetia's page zoom. Plain scroll is untouched.
- **Drag** pans a zoomed photo (`grab` / `grabbing` cursor). The pan is clamped so the photo always covers its fitted box: per axis `|t| ≤ size × (scale − 1) / 2`.
- **A drag swallows its click.** After a drag that moved past a few pixels, the next `click` is cancelled in the capture phase on `window` — the backdrop's `onClick` closes the viewer, and a drag released over it must not.
- **Double-click** at fit zooms to 200% at the cursor; zoomed, it returns to fit. Clicking the percentage also returns to fit.
- **Changing photo** (arrows, thumbnails) fires a new `load` and resets to fit. Escape and Close are untouched; the pill is in the viewer's subtree, so it leaves with it and no timer or window listener outlives a drag.
- **Videos** get nothing — they never fire an image `load`. An animated GIF zooms like a photo; its own pause press survives because only a drag swallows a click.

### Look

The pill borrows facebook's viewer tokens so it reads as the viewer's own: background `var(--always-dark-overlay)`, white icons, 36px round buttons — the `MWV2MediaViewerActionButton.react` look (`FDSCircleButton`, size 36). Labels: "Zoom out", "Zoom in", "Fit to screen" (`aria-label` and `title`). Layout: `⊖  150%  ⊕`.

### Failure mode

If facebook changes the viewer's structure, the hook answers null and zoom silently stops appearing. Nothing else breaks: no count, banner or navigation depends on it.

## Verification

- **Live probe before building**: a DevTools snippet, run by the user with a photo open (`View ▸ Toggle Developer Tools`), prints the photo, every ancestor's attributes, positioning and overflow, any `contain` image outside the viewer, and the scrubbed media row. The fixture and the host choice come from its output, not from the bundle alone. Run 2026-12-03 on a 1195×786 window: photo `x19kjcj4` at 533×710, no ancestor clipping it at its own size, first clipping ancestor the media row, no `contain` image outside the viewer, no `role="dialog"` anywhere above it.
- **Fixture**: `tests/fixtures/messenger-media-viewer.html`, cut from the probe's output.
- **Unit tests** (happy-dom): the math; the hook picks the photo and refuses the backdrop, a `contain` image outside the aspect box and `blank.html`; buttons, wheel with `ctrlKey` / `metaKey`, drag clamping, click swallowed after a drag, double-click toggle, reset on a second `load`.
- `corepack pnpm lint`, `typecheck`, `test`; then a live look in the built app.
- `CLAUDE.md` gains one line under the chat-only principle naming the hook and the structural keys, so the next facebook redraw is diagnosed from there.
