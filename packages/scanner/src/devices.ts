import { devices } from 'playwright';
import type { BrowserContextOptions } from 'playwright';
import type { Device } from '@bfsg/core';

export const DEVICES: readonly Device[] = ['desktop', 'mobile'];

/** Desktop 1366×768 and Playwright's "Pixel 7" profile (docs/05). */
export function contextOptions(device: Device, userAgentSuffix: string): BrowserContextOptions {
  const base: BrowserContextOptions =
    device === 'desktop'
      ? { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }
      : { ...devices['Pixel 7'] };
  const userAgent = base.userAgent ?? devices['Desktop Chrome'].userAgent;
  return {
    ...base,
    userAgent: `${userAgent} ${userAgentSuffix}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    // Fresh context, no stored state: we never log in and never keep cookies between runs.
    reducedMotion: 'no-preference',
  };
}

export function parseDevices(value: string): Device[] {
  const list = value
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);
  const invalid = list.filter((d) => !(DEVICES as readonly string[]).includes(d));
  if (list.length === 0 || invalid.length > 0) {
    throw new Error(`Unknown device(s): ${invalid.join(', ') || '(none)'}. Use desktop, mobile.`);
  }
  return [...new Set(list)] as Device[];
}
