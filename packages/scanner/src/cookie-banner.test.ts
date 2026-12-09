import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeCookieBanner } from './cookie-banner.js';

const fixtureUrl = (name: string) =>
  new URL(`../../../fixtures/scan/${name}`, import.meta.url).href;

describe('closeCookieBanner', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(() => browser.close());

  it('keeps only technically necessary cookies on the Shopware cookie bar', async () => {
    const page = await browser.newPage();
    await page.goto(fixtureUrl('shopware-cookie-bar.html'));
    const result = await closeCookieBanner(page);
    expect(result).toEqual({
      closed: true,
      description: 'closed: Shopware cookie bar (only technically necessary)',
    });
    expect(await page.evaluate(() => document.body.dataset['consent'])).toBe('necessary');
    await page.close();
  }, 30_000);
});
