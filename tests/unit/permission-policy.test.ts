import { describe, expect, it } from 'vitest';
import { permissionAllowed } from '../../src/main/lib/permission-policy';

const svc = 'https://www.facebook.com/messages/';

describe('permissionAllowed', () => {
  it('grants notifications on the service origin', () => {
    expect(
      permissionAllowed({
        permission: 'notifications',
        requestingUrl: 'https://www.facebook.com/messages/t/1',
        serviceUrl: svc,
      }),
    ).toBe(true);
  });
  it('denies a foreign origin even for a granted permission', () => {
    expect(
      permissionAllowed({
        permission: 'media',
        requestingUrl: 'https://evil.example/x',
        serviceUrl: svc,
      }),
    ).toBe(false);
  });
  it('denies permissions outside the allowlist', () => {
    expect(
      permissionAllowed({
        permission: 'geolocation',
        requestingUrl: svc,
        serviceUrl: svc,
      }),
    ).toBe(false);
  });
  it('denies malformed requesting urls', () => {
    expect(
      permissionAllowed({
        permission: 'notifications',
        requestingUrl: '',
        serviceUrl: svc,
      }),
    ).toBe(false);
  });

  it('grants media and display-capture on a declared call origin', () => {
    for (const permission of ['media', 'display-capture']) {
      expect(
        permissionAllowed({
          permission,
          requestingUrl: 'https://teams.live.com/call/x',
          serviceUrl: 'https://teams.microsoft.com/',
          callOrigins: ['https://teams.live.com'],
        }),
      ).toBe(true);
    }
  });

  it('never extends notifications to a call origin', () => {
    expect(
      permissionAllowed({
        permission: 'notifications',
        requestingUrl: 'https://teams.live.com/call/x',
        serviceUrl: 'https://teams.microsoft.com/',
        callOrigins: ['https://teams.live.com'],
      }),
    ).toBe(false);
  });

  it('denies a foreign origin even with call origins declared', () => {
    expect(
      permissionAllowed({
        permission: 'media',
        requestingUrl: 'https://evil.example/x',
        serviceUrl: svc,
        callOrigins: ['https://teams.live.com'],
      }),
    ).toBe(false);
  });

  it('grants display-capture on the service origin itself', () => {
    expect(
      permissionAllowed({ permission: 'display-capture', requestingUrl: svc, serviceUrl: svc }),
    ).toBe(true);
  });

  it('grants fullscreen to a page on screen, on the service origin', () => {
    expect(
      permissionAllowed({
        permission: 'fullscreen',
        requestingUrl: 'https://www.facebook.com/messages/t/1',
        serviceUrl: svc,
        onScreen: true,
      }),
    ).toBe(true);
  });

  it('grants fullscreen on a declared call origin: a personal Teams lives on one', () => {
    expect(
      permissionAllowed({
        permission: 'fullscreen',
        requestingUrl: 'https://teams.live.com/v2/',
        serviceUrl: 'https://teams.microsoft.com/v2/',
        callOrigins: ['https://teams.live.com'],
        onScreen: true,
      }),
    ).toBe(true);
  });

  it('refuses fullscreen to an embedded player on another origin', () => {
    expect(
      permissionAllowed({
        permission: 'fullscreen',
        requestingUrl: 'https://www.youtube.com/embed/x',
        serviceUrl: svc,
        onScreen: true,
      }),
    ).toBe(false);
  });

  it('refuses fullscreen to a page that is not on screen, even on the service origin', () => {
    expect(
      permissionAllowed({
        permission: 'fullscreen',
        requestingUrl: svc,
        serviceUrl: svc,
        onScreen: false,
      }),
    ).toBe(false);
    expect(
      permissionAllowed({ permission: 'fullscreen', requestingUrl: svc, serviceUrl: svc }),
    ).toBe(false);
  });

  it('refuses fullscreen to the hidden call guest, which main sees as about:blank', () => {
    expect(
      permissionAllowed({
        permission: 'fullscreen',
        requestingUrl: 'about:blank',
        serviceUrl: svc,
        onScreen: true,
      }),
    ).toBe(false);
  });

  it('asks nothing about the screen for the other permissions', () => {
    expect(
      permissionAllowed({ permission: 'notifications', requestingUrl: svc, serviceUrl: svc }),
    ).toBe(true);
  });
});
