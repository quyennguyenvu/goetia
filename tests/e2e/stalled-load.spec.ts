import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type ElectronApplication, _electron as electron, expect, test } from '@playwright/test';

type Hold = 'onBeforeRequest' | 'onHeadersReceived';

// whatsapp's view does not exist yet at launch (it sleeps until clicked or
// peeked), so the hook is in place before its first load: every page load it
// makes is held at `hold` and never answered
async function launchHeld(hold: Hold) {
  const profile = mkdtempSync(join(tmpdir(), 'goetia-e2e-stall-'));
  writeFileSync(
    join(profile, 'settings.json'),
    JSON.stringify({
      lastActiveId: 'messenger',
      disabled: {
        whatsapp: false,
        messenger: false,
        instagram: true,
        telegram: true,
        discord: true,
        zalo: true,
        tiktok: true,
        shopee: true,
        slack: true,
        teams: true,
      },
    }),
  );
  const app = await electron.launch({
    args: ['out/main/index.js', `--goetia-user-data=${profile}`],
  });
  const isShell = (p: { url(): string }) =>
    p.url().startsWith('file://') && !p.url().includes('loading.html');
  const win =
    app.windows().find(isShell) ?? (await app.waitForEvent('window', { predicate: isShell }));
  await app.evaluate(({ session }, event) => {
    const held: string[] = [];
    (globalThis as { held?: string[] }).held = held;
    const hold = (d: { resourceType: string; url: string }, cb: (r: object) => void) => {
      if (d.resourceType === 'mainFrame') held.push(d.url);
      else cb({});
    };
    const web = session.fromPartition('persist:whatsapp').webRequest;
    const filter = { urls: ['*://*/*'] };
    if (event === 'onBeforeRequest') web.onBeforeRequest(filter, hold);
    else web.onHeadersReceived(filter, hold);
  }, hold);
  await win.locator('[data-testid="rail"] button[aria-label="WhatsApp"]').click();
  return { app, win };
}

const held = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { held?: string[] }).held ?? []);

// A first load that never gets a response neither fails nor finishes, so it
// used to leave the service blank until a manual reload (WhatsApp after a
// reboot, 2026-11-27). The wake timeout now treats it as a failed load.
test('a load with nothing committed is retried and says where it stopped', async () => {
  test.setTimeout(60_000);
  const { app, win } = await launchHeld('onBeforeRequest');

  // the wake times out at 10s with nothing committed: the page comes down
  // for the Retry placeholder instead of sitting blank…
  await expect(win.getByText('WhatsApp stopped responding or failed to load.')).toBeVisible({
    timeout: 20_000,
  });
  // …and the backoff reload asks for the service URL again
  await expect
    .poll(() => held(app), { timeout: 10_000 })
    .toEqual(['https://web.whatsapp.com/', 'https://web.whatsapp.com/']);

  await win.getByTestId('settings-btn').click();
  await win.getByTestId('settings-nav-diagnostics').click();
  await expect(
    win.getByTestId('diag-row').filter({
      // held before it was sent, on a scratch profile that has no service worker
      hasText:
        '[view] whatsapp load failed: nothing loaded in 10s (request: not sent; service worker: none; online: yes) (attempt 1/5, reload in 1s)',
    }),
  ).toHaveCount(1);

  await app.close();
});

// 'not sent' is also where tracking starts, so a stall after the request left
// is what proves the listeners see this view's page load
test('a stall after the request was sent says so', async () => {
  test.setTimeout(60_000);
  const { app, win } = await launchHeld('onHeadersReceived');

  await expect(win.getByText('WhatsApp stopped responding or failed to load.')).toBeVisible({
    timeout: 25_000,
  });
  await win.getByTestId('settings-btn').click();
  await win.getByTestId('settings-nav-diagnostics').click();
  await expect(
    win.getByTestId('diag-row').filter({
      hasText: 'whatsapp load failed: nothing loaded in 10s (request: sent;',
    }),
  ).toHaveCount(1);

  await app.close();
});
