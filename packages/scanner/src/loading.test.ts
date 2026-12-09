import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { revealOnScroll, waitForClientRender } from './loading.js';

const fixtureUrl = (name: string) =>
  new URL(`../../../fixtures/scan/${name}`, import.meta.url).href;

describe('waitForClientRender', () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(() => browser.close());

  it('waits until skeleton placeholders are replaced by the real controls', async () => {
    const page = await browser.newPage();
    await page.goto(fixtureUrl('late-render.html'), { waitUntil: 'load' });
    expect(await page.locator('#qty').count()).toBe(0);
    expect(await waitForClientRender(page)).toBe(true);
    expect(await page.locator('#qty').count()).toBe(1);
    await page.close();
  }, 30_000);

  it('reveals scroll-triggered sections and returns to the top (Dawn-like fade-in)', async () => {
    const page = await browser.newPage();
    await page.goto(fixtureUrl('scroll-reveal.html'), { waitUntil: 'load' });
    const opacity = () =>
      page.$eval('#footer-heading', (el) => Number(getComputedStyle(el).opacity));
    expect(await opacity()).toBeLessThan(0.1);
    const started = Date.now();
    await revealOnScroll(page);
    expect(await opacity()).toBe(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(Date.now() - started).toBeLessThan(4000); // the infinite spinner is not waited for
    await page.close();
  }, 30_000);

  it('gives up after the timeout', async () => {
    const page = await browser.newPage();
    await page.setContent('<main><div aria-busy="true">Loading…</div></main>');
    expect(await waitForClientRender(page, 500)).toBe(false);
    await page.close();
  }, 30_000);
});
