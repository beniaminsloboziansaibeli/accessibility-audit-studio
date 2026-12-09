import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addCurrentProductToCart } from './cart.js';

const fixtureUrl = (name: string) =>
  new URL(`../../../fixtures/scan/${name}`, import.meta.url).href;

describe('addCurrentProductToCart', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(() => browser.close());

  it('chooses a variation on a WooCommerce variable product before adding it', async () => {
    const page = await browser.newPage();
    await page.goto(fixtureUrl('woo-variable-product.html'));
    expect(await addCurrentProductToCart(page)).toBe(true);
    const url = new URL(page.url());
    expect(url.searchParams.get('added')).toBe('1');
    expect(url.searchParams.get('attribute_pa_color')).toBe('blue');
    expect(url.searchParams.get('attribute_logo')).toBe('yes');
    await page.close();
  }, 30_000);
});
