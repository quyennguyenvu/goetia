import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

// A first load that never gets a response neither fails nor finishes, so it
// used to leave the service blank until a manual reload (WhatsApp after a
// reboot, 2026-11-27). The wake timeout now treats it as a failed load.
test('a load with nothing committed is retried on the service URL', async () => {
  test.setTimeout(60_000);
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

  // whatsapp's view does not exist yet (it sleeps until clicked or peeked):
  // hold every page load it makes without ever answering
  await app.evaluate(({ session }) => {
    const held: string[] = [];
    (globalThis as { held?: string[] }).held = held;
    session
      .fromPartition('persist:whatsapp')
      .webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, cb) => {
        if (details.resourceType === 'mainFrame') held.push(details.url);
        else cb({});
      });
  });
  await win.locator('[data-testid="rail"] button[aria-label="WhatsApp"]').click();

  // the wake times out at 10s with nothing committed: the page comes down
  // for the Retry placeholder instead of sitting blank…
  await expect(win.getByText('WhatsApp stopped responding or failed to load.')).toBeVisible({
    timeout: 20_000,
  });
  // …and the backoff reload asks for the service URL again, since there is
  // no current URL to reload
  await expect
    .poll(() => app.evaluate(() => (globalThis as { held?: string[] }).held ?? []), {
      timeout: 10_000,
    })
    .toEqual(['https://web.whatsapp.com/', 'https://web.whatsapp.com/']);

  await win.getByTestId('settings-btn').click();
  await win.getByTestId('settings-nav-diagnostics').click();
  await expect(
    win.getByTestId('diag-row').filter({
      hasText: '[view] whatsapp load failed: nothing loaded in 10s (attempt 1/5, reload in 1s)',
    }),
  ).toHaveCount(1);

  await app.close();
});
